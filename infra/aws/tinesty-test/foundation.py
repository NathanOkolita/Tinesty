#!/usr/bin/env python3
"""Read-only validation and preview for the approved Tinesty AWS test foundation.

This checkpoint intentionally exposes no apply, create, update, or delete
operation. A later, separately approved gate may add mutation tooling.
"""

from __future__ import annotations

import argparse
import ipaddress
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError


MANAGED_BY = "tinesty-boto3"
ENVIRONMENT = "test"
APPROVED_REGION = "us-east-2"


@dataclass(frozen=True)
class SubnetPlan:
    name: str
    cidr: str
    availability_zone: str
    public: bool


@dataclass(frozen=True)
class Config:
    expected_account_id: str
    region: str
    profile: str
    name: str
    hostname: str
    hosted_zone_id: str
    acme_email: str
    vpc_cidr: str
    subnets: tuple[SubnetPlan, ...]
    active_availability_zone: str
    instance_type: str
    root_volume_gib: int
    data_volume_gib: int
    backup_bucket_name: str

    @classmethod
    def load(cls, path: Path) -> "Config":
        raw = json.loads(path.read_text(encoding="utf-8"))
        subnets = tuple(SubnetPlan(**item) for item in raw.pop("subnets"))
        config = cls(subnets=subnets, **raw)
        config.validate()
        return config

    def validate(self) -> None:
        if not re.fullmatch(r"\d{12}", self.expected_account_id):
            raise ValueError("expected_account_id must be the intended 12-digit AWS account")
        if self.region != APPROVED_REGION:
            raise ValueError(f"region must remain {APPROVED_REGION}")
        if not self.profile.strip():
            raise ValueError("profile must be explicit; default credentials are not allowed")
        if self.instance_type != "m6g.large":
            raise ValueError("the approved Gate 2 instance type is m6g.large")
        if self.root_volume_gib != 30 or self.data_volume_gib != 20:
            raise ValueError("approved storage is a 30 GiB root plus 20 GiB data volume")
        if not re.fullmatch(
            r"(?=.{1,253}\Z)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}",
            self.hostname,
        ):
            raise ValueError("hostname must be a lowercase fully qualified DNS name")
        if not re.fullmatch(r"Z[A-Z0-9]+", self.hosted_zone_id):
            raise ValueError("hosted_zone_id must be a Route 53 hosted-zone ID")
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", self.acme_email):
            raise ValueError("acme_email must be a valid email address")
        if not re.fullmatch(r"[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]", self.backup_bucket_name):
            raise ValueError("backup_bucket_name must be a valid S3 bucket name")

        vpc = ipaddress.ip_network(self.vpc_cidr)
        if str(vpc) != "10.10.0.0/16":
            raise ValueError("the approved test VPC CIDR is 10.10.0.0/16")
        if len(self.subnets) != 4:
            raise ValueError("exactly two public and two private subnets are required")
        if sum(item.public for item in self.subnets) != 2:
            raise ValueError("exactly two subnets must be public")
        if len({item.availability_zone for item in self.subnets}) != 2:
            raise ValueError("the subnet plan must span exactly two availability zones")
        if self.active_availability_zone not in {item.availability_zone for item in self.subnets}:
            raise ValueError("active_availability_zone must be present in the subnet plan")

        networks = [ipaddress.ip_network(item.cidr) for item in self.subnets]
        if any(not network.subnet_of(vpc) for network in networks):
            raise ValueError("every subnet must be contained by the VPC")
        for index, network in enumerate(networks):
            if any(network.overlaps(other) for other in networks[index + 1 :]):
                raise ValueError("subnet CIDRs must not overlap")


def tags(config: Config, name: str | None = None) -> list[dict[str, str]]:
    return [
        {"Key": "Name", "Value": name or config.name},
        {"Key": "Application", "Value": "Tinesty"},
        {"Key": "Environment", "Value": ENVIRONMENT},
        {"Key": "ManagedBy", "Value": MANAGED_BY},
    ]


def networks_overlap(candidate: str, existing: list[str]) -> list[str]:
    planned = ipaddress.ip_network(candidate)
    return [cidr for cidr in existing if planned.overlaps(ipaddress.ip_network(cidr))]


def resource_plan(config: Config) -> dict[str, Any]:
    """Return the exact Gate 2 resource graph without contacting AWS."""
    return {
        "network": {
            "vpc": {"count": 1, "cidr": config.vpc_cidr},
            "internet_gateways": 1,
            "subnets": [item.__dict__ for item in config.subnets],
            "public_route_tables": 1,
            "nat_gateways": 0,
            "load_balancers": 0,
            "security_groups": [
                {
                    "name": f"{config.name}-node",
                    "ingress": [{"protocol": "tcp", "port": 443, "cidr": "0.0.0.0/0"}],
                    "egress": [{"protocol": "all", "cidr": "0.0.0.0/0"}],
                }
            ],
        },
        "compute": {
            "instances": 1,
            "instance_type": config.instance_type,
            "availability_zone": config.active_availability_zone,
            "operating_system": "Amazon Linux 2023 ARM64",
            "administration": "AWS Systems Manager only",
            "termination_protection": True,
        },
        "storage": {
            "root": {
                "count": 1,
                "type": "gp3",
                "gib": config.root_volume_gib,
                "encrypted": True,
                "delete_on_termination": True,
            },
            "data": {
                "count": 1,
                "type": "gp3",
                "gib": config.data_volume_gib,
                "encrypted": True,
                "delete_on_termination": False,
            },
        },
        "edge": {
            "elastic_ipv4_addresses": 1,
            "route53_a_records": [config.hostname],
            "tls": "Traefik ACME DNS-01 after the separately gated K3s foundation",
        },
        "artifacts": {
            "ecr_repositories": ["tinesty/api", "tinesty/worker"],
            "immutable_tags": True,
            "scan_on_push": True,
        },
        "backups": {
            "bucket": config.backup_bucket_name,
            "public_access": "blocked",
            "encryption": "SSE-S3",
            "versioning": "disabled",
        },
        "iam": {
            "instance_role": f"{config.name}-node",
            "instance_profile": f"{config.name}-node",
            "permanent_access_keys": 0,
        },
    }


class ReadOnlyInspector:
    def __init__(self, config: Config) -> None:
        self.config = config
        self.session = boto3.Session(profile_name=config.profile, region_name=config.region)
        self.sts = self.session.client("sts")
        self.ec2 = self.session.client("ec2")
        self.route53 = self.session.client("route53")
        self.ssm = self.session.client("ssm")
        self.ecr = self.session.client("ecr")
        self.s3 = self.session.client("s3")

    def _tag_filters(self) -> list[dict[str, Any]]:
        return [
            {"Name": "tag:ManagedBy", "Values": [MANAGED_BY]},
            {"Name": "tag:Name", "Values": [self.config.name]},
        ]

    def validate(self) -> dict[str, Any]:
        identity = self.sts.get_caller_identity()
        if identity["Account"] != self.config.expected_account_id:
            raise ValueError("AWS caller account does not match expected_account_id")

        zone = self.route53.get_hosted_zone(Id=self.config.hosted_zone_id)["HostedZone"]
        zone_name = zone["Name"].rstrip(".")
        if not (self.config.hostname == zone_name or self.config.hostname.endswith(f".{zone_name}")):
            raise ValueError("hostname is not contained by the configured hosted zone")
        if zone.get("Config", {}).get("PrivateZone"):
            raise ValueError("the configured Route 53 hosted zone must be public")

        available = {
            item["ZoneName"]
            for item in self.ec2.describe_availability_zones(
                Filters=[{"Name": "state", "Values": ["available"]}]
            )["AvailabilityZones"]
        }
        planned_zones = {item.availability_zone for item in self.config.subnets}
        missing = sorted(planned_zones - available)
        if missing:
            raise ValueError(f"planned availability zones are unavailable: {', '.join(missing)}")

        offerings = self.ec2.describe_instance_type_offerings(
            LocationType="availability-zone",
            Filters=[
                {"Name": "instance-type", "Values": [self.config.instance_type]},
                {"Name": "location", "Values": [self.config.active_availability_zone]},
            ],
        )["InstanceTypeOfferings"]
        if not offerings:
            raise ValueError("approved instance type is unavailable in the active availability zone")

        all_vpcs = self.ec2.describe_vpcs()["Vpcs"]
        managed_vpcs = []
        external_vpcs = []
        for vpc in all_vpcs:
            vpc_tags = {item["Key"]: item["Value"] for item in vpc.get("Tags", [])}
            if (
                vpc_tags.get("ManagedBy") == MANAGED_BY
                and vpc_tags.get("Name") == self.config.name
            ):
                managed_vpcs.append(vpc)
            else:
                external_vpcs.append(vpc)
        if len(managed_vpcs) > 1:
            raise ValueError("more than one managed Tinesty test VPC exists")
        if managed_vpcs and managed_vpcs[0]["CidrBlock"] != self.config.vpc_cidr:
            raise ValueError("managed Tinesty test VPC has an unexpected CIDR")
        overlaps = networks_overlap(
            self.config.vpc_cidr,
            [item["CidrBlock"] for item in external_vpcs],
        )
        ami = self.ssm.get_parameter(
            Name="/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
        )["Parameter"]["Value"]
        return {
            "identity": {
                "account_matches": True,
                "profile": self.config.profile,
                "region": self.config.region,
            },
            "dns": {
                "hosted_zone_id": self.config.hosted_zone_id,
                "hosted_zone_name": zone_name,
                "hostname": self.config.hostname,
            },
            "availability_zones": sorted(planned_zones),
            "active_availability_zone": self.config.active_availability_zone,
            "instance_type_offered": True,
            "amazon_linux_2023_arm64_ami": ami,
            "vpc_overlap_conflicts": overlaps,
            "safe_to_plan": not overlaps,
        }

    def status(self) -> dict[str, Any]:
        vpcs = self.ec2.describe_vpcs(Filters=self._tag_filters())["Vpcs"]
        reservations = self.ec2.describe_instances(
            Filters=self._tag_filters()
            + [{"Name": "instance-state-name", "Values": ["pending", "running", "stopping", "stopped"]}]
        )["Reservations"]
        instances = [item for reservation in reservations for item in reservation["Instances"]]
        addresses = self.ec2.describe_addresses(
            Filters=[
                {"Name": "tag:ManagedBy", "Values": [MANAGED_BY]},
                {"Name": "tag:Name", "Values": [self.config.name]},
            ]
        )["Addresses"]
        repositories = []
        for name in ("tinesty/api", "tinesty/worker"):
            try:
                self.ecr.describe_repositories(repositoryNames=[name])
                repositories.append(name)
            except self.ecr.exceptions.RepositoryNotFoundException:
                continue
        try:
            self.s3.head_bucket(Bucket=self.config.backup_bucket_name)
            backup_bucket_exists = True
        except ClientError as error:
            code = str(error.response.get("Error", {}).get("Code", ""))
            if code not in {"404", "NoSuchBucket", "NotFound"}:
                raise
            backup_bucket_exists = False
        return {
            "managed_vpc_count": len(vpcs),
            "instances": [
                {
                    "state": item["State"]["Name"],
                    "type": item["InstanceType"],
                    "availability_zone": item["Placement"]["AvailabilityZone"],
                }
                for item in instances
            ],
            "elastic_ipv4_count": len(addresses),
            "ecr_repositories": repositories,
            "backup_bucket_exists": backup_bucket_exists,
        }

    def preview(self) -> dict[str, Any]:
        return {
            "action": "read-only preview; no resources are created, updated, or deleted",
            "validation": self.validate(),
            "existing": self.status(),
            "planned": resource_plan(self.config),
        }


def write_json(value: Any) -> None:
    print(json.dumps(value, indent=2, sort_keys=True))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("validate", "status", "preview"))
    parser.add_argument("--config", type=Path, required=True)
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        inspector = ReadOnlyInspector(Config.load(args.config))
        if args.command == "validate":
            write_json(inspector.validate())
        elif args.command == "status":
            write_json(inspector.status())
        else:
            write_json(inspector.preview())
    except (ClientError, OSError, RuntimeError, ValueError, json.JSONDecodeError) as error:
        print(f"Read-only inspection failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
