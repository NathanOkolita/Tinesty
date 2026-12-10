#!/usr/bin/env python3
"""Create and inspect the single-node Tinesty K3s test environment.

This tool intentionally uses Boto3 directly. It stores no credentials or
secret values and discovers resources using deterministic names and tags.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError


MANAGED_BY = "tinesty-boto3"
SSM_POLICY_ARN = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
ECR_POLICY_ARN = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"


@dataclass(frozen=True)
class Config:
    region: str
    profile: str | None
    availability_zone: str | None
    name: str
    hostname: str
    hosted_zone_id: str
    acme_email: str
    vpc_cidr: str
    public_subnet_cidr: str
    instance_type: str
    cpu_credits: str
    root_volume_gib: int
    k3s_version: str
    protect_instance_from_termination: bool
    backup_bucket_name: str

    @classmethod
    def load(cls, path: Path) -> "Config":
        values = json.loads(path.read_text(encoding="utf-8"))
        config = cls(**values)
        if not config.instance_type.startswith("t4g."):
            raise ValueError("instance_type must be an ARM64 Graviton T4g type")
        if config.profile is not None and not config.profile.strip():
            raise ValueError("profile must be null or a non-empty AWS CLI profile name")
        if config.cpu_credits not in {"standard", "unlimited"}:
            raise ValueError("cpu_credits must be standard or unlimited")
        if config.root_volume_gib < 30:
            raise ValueError("root_volume_gib must be at least 30")
        if not config.name or len(config.name) > 40:
            raise ValueError("name must contain 1-40 characters")
        if not re.fullmatch(
            r"(?=.{1,253}\Z)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}",
            config.hostname,
        ):
            raise ValueError("hostname must be a lowercase fully qualified DNS name")
        if not re.fullmatch(r"Z[A-Z0-9]+", config.hosted_zone_id):
            raise ValueError("hosted_zone_id must be a Route 53 hosted-zone ID")
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", config.acme_email):
            raise ValueError("acme_email must be a valid email address")
        if not re.fullmatch(r"[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]", config.backup_bucket_name):
            raise ValueError("backup_bucket_name must be a valid S3 bucket name")
        if not re.fullmatch(r"v\d+\.\d+\.\d+\+k3s\d+", config.k3s_version):
            raise ValueError("k3s_version must look like v1.37.3+k3s1")
        return config


class Deployment:
    def __init__(self, config: Config) -> None:
        self.config = config
        session = boto3.Session(profile_name=config.profile, region_name=config.region)
        self.ec2 = session.client("ec2")
        self.iam = session.client("iam")
        self.ssm = session.client("ssm")
        self.ecr = session.client("ecr")
        self.s3 = session.client("s3")
        self.route53 = session.client("route53")
        self.sts = session.client("sts")
        self.account_id = self.sts.get_caller_identity()["Account"]
        self.tags = [
            {"Key": "Name", "Value": config.name},
            {"Key": "Application", "Value": "Tinesty"},
            {"Key": "Environment", "Value": "test"},
            {"Key": "ManagedBy", "Value": MANAGED_BY},
        ]

    def preview(self) -> dict[str, Any]:
        return {
            "action": "preview only; no resources are changed",
            "account_id": self.account_id,
            "region": self.config.region,
            "profile": self.config.profile or "default credential chain",
            "availability_zone": self.config.availability_zone or "first available",
            "hostname": self.config.hostname,
            "resources": {
                "network": "one VPC, public subnet, internet gateway, route table",
                "ingress": ["tcp/443 from 0.0.0.0/0"],
                "explicitly_not_open": [
                    "22/ssh",
                    "80/http",
                    "5432/postgres",
                    "6443/k3s",
                    "9464/metrics",
                ],
                "compute": f"one {self.config.instance_type} Amazon Linux 2023 ARM64 instance",
                "cpu_credits": self.config.cpu_credits,
                "storage": f"one encrypted {self.config.root_volume_gib} GiB gp3 root volume",
                "administration": "AWS Systems Manager Session Manager",
                "address": "one Elastic IPv4 address",
                "dns": f"A record {self.config.hostname} in {self.config.hosted_zone_id}",
                "tls_contact": self.config.acme_email,
                "registries": ["tinesty/api", "tinesty/web"],
                "backups": (
                    f"private encrypted S3 bucket {self.config.backup_bucket_name}; versioning disabled"
                ),
            },
            "existing": self.status(),
        }

    def status(self) -> dict[str, Any]:
        vpcs = self.ec2.describe_vpcs(Filters=self._tag_filters())["Vpcs"]
        instances = self.ec2.describe_instances(
            Filters=self._tag_filters()
            + [
                {
                    "Name": "instance-state-name",
                    "Values": ["pending", "running", "stopping", "stopped"],
                }
            ]
        )["Reservations"]
        instance_rows = [instance for reservation in instances for instance in reservation["Instances"]]
        addresses = self.ec2.describe_addresses(
            Filters=[
                {"Name": "tag:ManagedBy", "Values": [MANAGED_BY]},
                {"Name": "tag:Name", "Values": [self.config.name]},
            ]
        )["Addresses"]
        return {
            "vpc_ids": [vpc["VpcId"] for vpc in vpcs],
            "instances": [
                {
                    "instance_id": instance["InstanceId"],
                    "state": instance["State"]["Name"],
                    "type": instance["InstanceType"],
                }
                for instance in instance_rows
            ],
            "public_ipv4": [address.get("PublicIp") for address in addresses],
        }

    def apply(self) -> dict[str, Any]:
        self._ensure_backup_bucket()
        vpc_id = self._ensure_vpc()
        gateway_id = self._ensure_internet_gateway(vpc_id)
        subnet_id = self._ensure_subnet(vpc_id)
        self._ensure_public_route(vpc_id, subnet_id, gateway_id)
        security_group_id = self._ensure_security_group(vpc_id)
        profile_name = self._ensure_instance_role()
        self._ensure_ecr_repository("tinesty/api")
        self._ensure_ecr_repository("tinesty/web")
        instance_id = self._ensure_instance(subnet_id, security_group_id, profile_name)
        public_ip = self._ensure_elastic_ip(instance_id)
        self._ensure_dns_record(public_ip)
        self._ensure_k3s(instance_id)
        registry = f"{self.account_id}.dkr.ecr.{self.config.region}.amazonaws.com"
        return {
            "instance_id": instance_id,
            "public_ipv4": public_ip,
            "hostname": self.config.hostname,
            "ssm_command": f"aws ssm start-session --target {instance_id} --region {self.config.region}",
            "api_repository": f"{registry}/tinesty/api",
            "web_repository": f"{registry}/tinesty/web",
            "backup_bucket": self.config.backup_bucket_name,
            "next": f"Point {self.config.hostname} at public_ipv4, then configure TLS-ALPN-01 and deploy workloads.",
        }

    def _tag_filters(self) -> list[dict[str, Any]]:
        return [
            {"Name": "tag:ManagedBy", "Values": [MANAGED_BY]},
            {"Name": "tag:Name", "Values": [self.config.name]},
        ]

    def _ensure_vpc(self) -> str:
        existing = self.ec2.describe_vpcs(Filters=self._tag_filters())["Vpcs"]
        if existing:
            if existing[0]["CidrBlock"] != self.config.vpc_cidr:
                raise ValueError(
                    f"existing VPC CIDR {existing[0]['CidrBlock']} does not match {self.config.vpc_cidr}"
                )
            return existing[0]["VpcId"]
        result = self.ec2.create_vpc(
            CidrBlock=self.config.vpc_cidr,
            TagSpecifications=[{"ResourceType": "vpc", "Tags": self.tags}],
        )
        vpc_id = result["Vpc"]["VpcId"]
        self.ec2.get_waiter("vpc_available").wait(VpcIds=[vpc_id])
        self.ec2.modify_vpc_attribute(VpcId=vpc_id, EnableDnsSupport={"Value": True})
        self.ec2.modify_vpc_attribute(VpcId=vpc_id, EnableDnsHostnames={"Value": True})
        return vpc_id

    def _ensure_internet_gateway(self, vpc_id: str) -> str:
        existing = self.ec2.describe_internet_gateways(
            Filters=[{"Name": "attachment.vpc-id", "Values": [vpc_id]}]
        )["InternetGateways"]
        if existing:
            return existing[0]["InternetGatewayId"]
        gateway = self.ec2.create_internet_gateway(
            TagSpecifications=[{"ResourceType": "internet-gateway", "Tags": self.tags}]
        )["InternetGateway"]
        gateway_id = gateway["InternetGatewayId"]
        self.ec2.attach_internet_gateway(InternetGatewayId=gateway_id, VpcId=vpc_id)
        return gateway_id

    def _ensure_subnet(self, vpc_id: str) -> str:
        existing = self.ec2.describe_subnets(
            Filters=[{"Name": "vpc-id", "Values": [vpc_id]}] + self._tag_filters()
        )["Subnets"]
        if existing:
            subnet = existing[0]
            if subnet["CidrBlock"] != self.config.public_subnet_cidr:
                raise ValueError(
                    f"existing subnet CIDR {subnet['CidrBlock']} does not match {self.config.public_subnet_cidr}"
                )
            if self.config.availability_zone and subnet["AvailabilityZone"] != self.config.availability_zone:
                raise ValueError(
                    f"existing subnet AZ {subnet['AvailabilityZone']} does not match {self.config.availability_zone}"
                )
            return existing[0]["SubnetId"]
        request: dict[str, Any] = {
            "VpcId": vpc_id,
            "CidrBlock": self.config.public_subnet_cidr,
            "TagSpecifications": [{"ResourceType": "subnet", "Tags": self.tags}],
        }
        if self.config.availability_zone:
            request["AvailabilityZone"] = self.config.availability_zone
        subnet_id = self.ec2.create_subnet(**request)["Subnet"]["SubnetId"]
        self.ec2.modify_subnet_attribute(SubnetId=subnet_id, MapPublicIpOnLaunch={"Value": False})
        return subnet_id

    def _ensure_public_route(self, vpc_id: str, subnet_id: str, gateway_id: str) -> None:
        tables = self.ec2.describe_route_tables(
            Filters=[{"Name": "vpc-id", "Values": [vpc_id]}] + self._tag_filters()
        )["RouteTables"]
        if tables:
            table_id = tables[0]["RouteTableId"]
        else:
            table_id = self.ec2.create_route_table(
                VpcId=vpc_id,
                TagSpecifications=[{"ResourceType": "route-table", "Tags": self.tags}],
            )["RouteTable"]["RouteTableId"]
        try:
            self.ec2.create_route(
                RouteTableId=table_id,
                DestinationCidrBlock="0.0.0.0/0",
                GatewayId=gateway_id,
            )
        except ClientError as error:
            if error.response["Error"]["Code"] != "RouteAlreadyExists":
                raise
        associations = self.ec2.describe_route_tables(RouteTableIds=[table_id])["RouteTables"][0].get(
            "Associations", []
        )
        if not any(association.get("SubnetId") == subnet_id for association in associations):
            self.ec2.associate_route_table(RouteTableId=table_id, SubnetId=subnet_id)

    def _ensure_security_group(self, vpc_id: str) -> str:
        groups = self.ec2.describe_security_groups(
            Filters=[
                {"Name": "vpc-id", "Values": [vpc_id]},
                {"Name": "group-name", "Values": [f"{self.config.name}-node"]},
            ]
        )["SecurityGroups"]
        if groups:
            group_id = groups[0]["GroupId"]
        else:
            group_id = self.ec2.create_security_group(
                GroupName=f"{self.config.name}-node",
                Description="Tinesty K3s test node: public HTTPS only",
                VpcId=vpc_id,
                TagSpecifications=[{"ResourceType": "security-group", "Tags": self.tags}],
            )["GroupId"]
        self._reconcile_security_group(group_id)
        return group_id

    def _reconcile_security_group(self, group_id: str) -> None:
        group = self.ec2.describe_security_groups(GroupIds=[group_id])["SecurityGroups"][0]
        if not self._is_exact_https_rule(group["IpPermissions"]):
            if group["IpPermissions"]:
                self.ec2.revoke_security_group_ingress(
                    GroupId=group_id,
                    IpPermissions=group["IpPermissions"],
                )
            self.ec2.authorize_security_group_ingress(
                GroupId=group_id,
                IpPermissions=[
                    {
                        "IpProtocol": "tcp",
                        "FromPort": 443,
                        "ToPort": 443,
                        "IpRanges": [{"CidrIp": "0.0.0.0/0", "Description": "Public HTTPS"}],
                    }
                ],
            )
        if not self._is_exact_https_rule(group["IpPermissionsEgress"]):
            if group["IpPermissionsEgress"]:
                self.ec2.revoke_security_group_egress(
                    GroupId=group_id,
                    IpPermissions=group["IpPermissionsEgress"],
                )
            self.ec2.authorize_security_group_egress(
                GroupId=group_id,
                IpPermissions=[
                    {
                        "IpProtocol": "tcp",
                        "FromPort": 443,
                        "ToPort": 443,
                        "IpRanges": [{"CidrIp": "0.0.0.0/0", "Description": "Outbound HTTPS"}],
                    }
                ],
            )

    @staticmethod
    def _is_exact_https_rule(rules: list[dict[str, Any]]) -> bool:
        if len(rules) != 1:
            return False
        rule = rules[0]
        return (
            rule.get("IpProtocol") == "tcp"
            and rule.get("FromPort") == 443
            and rule.get("ToPort") == 443
            and [item.get("CidrIp") for item in rule.get("IpRanges", [])] == ["0.0.0.0/0"]
            and not rule.get("Ipv6Ranges")
            and not rule.get("PrefixListIds")
            and not rule.get("UserIdGroupPairs")
        )

    def _ensure_instance_role(self) -> str:
        role_name = f"{self.config.name}-node"
        assume_role_policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Effect": "Allow",
                    "Principal": {"Service": "ec2.amazonaws.com"},
                    "Action": "sts:AssumeRole",
                }
            ],
        }
        try:
            self.iam.get_role(RoleName=role_name)
        except self.iam.exceptions.NoSuchEntityException:
            self.iam.create_role(
                RoleName=role_name,
                AssumeRolePolicyDocument=json.dumps(assume_role_policy),
                Description="Tinesty K3s test node",
                Tags=self.tags,
            )
        attached = self.iam.list_attached_role_policies(RoleName=role_name)["AttachedPolicies"]
        attached_arns = {policy["PolicyArn"] for policy in attached}
        for policy_arn in (SSM_POLICY_ARN, ECR_POLICY_ARN):
            if policy_arn not in attached_arns:
                self.iam.attach_role_policy(RoleName=role_name, PolicyArn=policy_arn)
        optional_policy = self._optional_iam_policy()
        if optional_policy:
            self.iam.put_role_policy(
                RoleName=role_name,
                PolicyName=f"{self.config.name}-optional-access",
                PolicyDocument=json.dumps(optional_policy),
            )
        else:
            try:
                self.iam.delete_role_policy(
                    RoleName=role_name,
                    PolicyName=f"{self.config.name}-optional-access",
                )
            except self.iam.exceptions.NoSuchEntityException:
                pass
        try:
            profile = self.iam.get_instance_profile(InstanceProfileName=role_name)["InstanceProfile"]
        except self.iam.exceptions.NoSuchEntityException:
            profile = self.iam.create_instance_profile(InstanceProfileName=role_name)["InstanceProfile"]
        if not any(role["RoleName"] == role_name for role in profile.get("Roles", [])):
            self.iam.add_role_to_instance_profile(InstanceProfileName=role_name, RoleName=role_name)
            time.sleep(10)
        return role_name

    def _optional_iam_policy(self) -> dict[str, Any] | None:
        statements: list[dict[str, Any]] = []
        if self.config.backup_bucket_name:
            backup_bucket_arn = f"arn:aws:s3:::{self.config.backup_bucket_name}"
            statements.extend(
                [
                    {
                        "Sid": "ListBackupBucket",
                        "Effect": "Allow",
                        "Action": ["s3:ListBucket", "s3:GetBucketLocation"],
                        "Resource": backup_bucket_arn,
                    },
                    {
                        "Sid": "WriteAndRestoreBackups",
                        "Effect": "Allow",
                        "Action": ["s3:GetObject", "s3:PutObject", "s3:AbortMultipartUpload"],
                        "Resource": f"{backup_bucket_arn}/postgres/*",
                    },
                ]
            )
        return {"Version": "2012-10-17", "Statement": statements} if statements else None

    def _ensure_backup_bucket(self) -> None:
        bucket = self.config.backup_bucket_name
        try:
            self.s3.head_bucket(Bucket=bucket)
        except ClientError as error:
            code = error.response.get("Error", {}).get("Code")
            if code not in {"404", "NoSuchBucket", "NotFound"}:
                raise
            self.s3.create_bucket(
                Bucket=bucket,
                CreateBucketConfiguration={"LocationConstraint": self.config.region},
            )
        self.s3.put_public_access_block(
            Bucket=bucket,
            PublicAccessBlockConfiguration={
                "BlockPublicAcls": True,
                "IgnorePublicAcls": True,
                "BlockPublicPolicy": True,
                "RestrictPublicBuckets": True,
            },
        )
        self.s3.put_bucket_encryption(
            Bucket=bucket,
            ServerSideEncryptionConfiguration={
                "Rules": [
                    {
                        "ApplyServerSideEncryptionByDefault": {"SSEAlgorithm": "AES256"},
                        "BucketKeyEnabled": False,
                    }
                ]
            },
        )
        versioning = self.s3.get_bucket_versioning(Bucket=bucket).get("Status")
        if versioning == "Enabled":
            raise ValueError(
                f"backup bucket {bucket} has versioning enabled; refusing to change its retention semantics"
            )
        self.s3.put_bucket_tagging(
            Bucket=bucket,
            Tagging={"TagSet": self.tags},
        )

    def _ensure_ecr_repository(self, name: str) -> None:
        try:
            self.ecr.describe_repositories(repositoryNames=[name])
        except self.ecr.exceptions.RepositoryNotFoundException:
            self.ecr.create_repository(
                repositoryName=name,
                imageTagMutability="IMMUTABLE",
                imageScanningConfiguration={"scanOnPush": True},
                tags=self.tags,
            )
        lifecycle = {
            "rules": [
                {
                    "rulePriority": 1,
                    "description": "Retain the latest 10 test images",
                    "selection": {
                        "tagStatus": "any",
                        "countType": "imageCountMoreThan",
                        "countNumber": 10,
                    },
                    "action": {"type": "expire"},
                }
            ]
        }
        self.ecr.put_lifecycle_policy(repositoryName=name, lifecyclePolicyText=json.dumps(lifecycle))

    def _ensure_instance(self, subnet_id: str, security_group_id: str, profile_name: str) -> str:
        reservations = self.ec2.describe_instances(
            Filters=self._tag_filters()
            + [
                {
                    "Name": "instance-state-name",
                    "Values": ["pending", "running", "stopping", "stopped"],
                }
            ]
        )["Reservations"]
        instances = [instance for reservation in reservations for instance in reservation["Instances"]]
        if instances:
            instance = instances[0]
            if instance["InstanceType"] != self.config.instance_type:
                raise ValueError(
                    f"existing instance type {instance['InstanceType']} does not match {self.config.instance_type}; "
                    "resize it during an approved maintenance window"
                )
            if instance["State"]["Name"] == "stopped":
                self.ec2.start_instances(InstanceIds=[instance["InstanceId"]])
            self.ec2.modify_instance_attribute(
                InstanceId=instance["InstanceId"],
                DisableApiTermination={"Value": self.config.protect_instance_from_termination},
            )
            self.ec2.modify_instance_credit_specification(
                InstanceCreditSpecifications=[
                    {"InstanceId": instance["InstanceId"], "CpuCredits": self.config.cpu_credits}
                ]
            )
            return instance["InstanceId"]
        ami = self.ssm.get_parameter(
            Name="/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
        )["Parameter"]["Value"]
        instance = self.ec2.run_instances(
            ImageId=ami,
            InstanceType=self.config.instance_type,
            MinCount=1,
            MaxCount=1,
            SubnetId=subnet_id,
            SecurityGroupIds=[security_group_id],
            IamInstanceProfile={"Name": profile_name},
            CreditSpecification={"CpuCredits": self.config.cpu_credits},
            UserData="#!/usr/bin/env bash\nsystemctl enable --now amazon-ssm-agent\n",
            MetadataOptions={"HttpEndpoint": "enabled", "HttpTokens": "required"},
            BlockDeviceMappings=[
                {
                    "DeviceName": "/dev/xvda",
                    "Ebs": {
                        "DeleteOnTermination": False,
                        "Encrypted": True,
                        "VolumeSize": self.config.root_volume_gib,
                        "VolumeType": "gp3",
                        "Iops": 3000,
                        "Throughput": 125,
                    },
                }
            ],
            TagSpecifications=[
                {"ResourceType": "instance", "Tags": self.tags},
                {"ResourceType": "volume", "Tags": self.tags},
            ],
        )["Instances"][0]
        instance_id = instance["InstanceId"]
        self.ec2.get_waiter("instance_running").wait(InstanceIds=[instance_id])
        self.ec2.modify_instance_attribute(
            InstanceId=instance_id,
            DisableApiTermination={"Value": self.config.protect_instance_from_termination},
        )
        return instance_id

    def _ensure_elastic_ip(self, instance_id: str) -> str:
        addresses = self.ec2.describe_addresses(
            Filters=[
                {"Name": "tag:ManagedBy", "Values": [MANAGED_BY]},
                {"Name": "tag:Name", "Values": [self.config.name]},
            ]
        )["Addresses"]
        if addresses:
            address = addresses[0]
        else:
            address = self.ec2.allocate_address(
                Domain="vpc",
                TagSpecifications=[{"ResourceType": "elastic-ip", "Tags": self.tags}],
            )
        if address.get("InstanceId") != instance_id:
            self.ec2.associate_address(AllocationId=address["AllocationId"], InstanceId=instance_id)
        return address["PublicIp"]

    def _ensure_dns_record(self, public_ip: str) -> None:
        self.route53.change_resource_record_sets(
            HostedZoneId=self.config.hosted_zone_id,
            ChangeBatch={
                "Comment": "Tinesty K3s test endpoint managed by infra/aws/k3s-test/deploy.py",
                "Changes": [
                    {
                        "Action": "UPSERT",
                        "ResourceRecordSet": {
                            "Name": self.config.hostname,
                            "Type": "A",
                            "TTL": 60,
                            "ResourceRecords": [{"Value": public_ip}],
                        },
                    }
                ],
            },
        )

    def _ensure_k3s(self, instance_id: str) -> None:
        deadline = time.monotonic() + 600
        while time.monotonic() < deadline:
            managed = self.ssm.describe_instance_information(
                Filters=[{"Key": "InstanceIds", "Values": [instance_id]}]
            )["InstanceInformationList"]
            if managed and managed[0]["PingStatus"] == "Online":
                break
            time.sleep(10)
        else:
            raise RuntimeError(f"instance {instance_id} did not become available in Systems Manager")

        version = self.config.k3s_version
        script = "\n".join(
            [
                "set -euo pipefail",
                f"if command -v k3s >/dev/null && k3s --version | head -1 | grep -Fq '{version}'; then exit 0; fi",
                "curl --fail --show-error --silent --location https://get.k3s.io --output /tmp/install-k3s.sh",
                f"INSTALL_K3S_VERSION='{version}' INSTALL_K3S_EXEC='server --secrets-encryption --write-kubeconfig-mode=0600' sh /tmp/install-k3s.sh",
                "rm -f /tmp/install-k3s.sh",
                "systemctl enable --now k3s",
                "k3s kubectl wait --for=condition=Ready node --all --timeout=180s",
            ]
        )
        command_id = self.ssm.send_command(
            InstanceIds=[instance_id],
            DocumentName="AWS-RunShellScript",
            Parameters={"commands": [script]},
            Comment="Install or verify pinned K3s for Tinesty test",
            TimeoutSeconds=300,
        )["Command"]["CommandId"]
        while time.monotonic() < deadline:
            try:
                invocation = self.ssm.get_command_invocation(CommandId=command_id, InstanceId=instance_id)
            except self.ssm.exceptions.InvocationDoesNotExist:
                time.sleep(2)
                continue
            status = invocation["Status"]
            if status == "Success":
                return
            if status in {"Cancelled", "Failed", "TimedOut", "Cancelling"}:
                details = invocation.get("StandardErrorContent") or invocation.get("StandardOutputContent")
                raise RuntimeError(f"K3s configuration failed with {status}: {details}")
            time.sleep(5)
        raise RuntimeError("timed out waiting for K3s configuration")


def write_json(value: Any) -> None:
    print(json.dumps(value, indent=2, sort_keys=True))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("preview", "apply", "status"))
    parser.add_argument("--config", type=Path, default=Path(__file__).with_name("config.json"))
    parser.add_argument(
        "--confirm",
        action="store_true",
        help="Required for apply so a preview cannot accidentally create billable resources.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if not args.config.exists():
        print(
            f"Configuration not found: {args.config}. Copy config.example.json to config.json.",
            file=sys.stderr,
        )
        return 2
    try:
        deployment = Deployment(Config.load(args.config))
        if args.command == "preview":
            write_json(deployment.preview())
        elif args.command == "status":
            write_json(deployment.status())
        elif not args.confirm:
            print("Refusing to create billable resources without --confirm. Run preview first.", file=sys.stderr)
            return 2
        else:
            write_json(deployment.apply())
    except (ClientError, RuntimeError, ValueError, json.JSONDecodeError) as error:
        print(f"Deployment failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
