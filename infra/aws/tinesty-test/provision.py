#!/usr/bin/env python3
"""Guarded, idempotent provisioning for the approved Tinesty AWS test foundation.

This command is intentionally separate from the read-only inspector. Merely
committing it does not authorize execution. Apply requires an exact,
account-specific cost acknowledgement and must only be run after owner approval.
It creates the AWS foundation only; K3s installation remains a later gate.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError

from foundation import Config, MANAGED_BY, ReadOnlyInspector, resource_plan, tags
from iam import SSM_CORE_POLICY_ARN, ec2_trust_policy, node_policy


MONTHLY_COST_ACKNOWLEDGEMENT = "63.86"
ECR_REPOSITORIES = ("tinesty/api", "tinesty/worker")


def authorization_phrase(config: Config) -> str:
    return (
        f"CREATE {config.name} IN {config.expected_account_id} "
        f"AT {MONTHLY_COST_ACKNOWLEDGEMENT} USD/MONTH"
    )


class Provisioner:
    def __init__(self, config: Config) -> None:
        self.config = config
        self.session = boto3.Session(profile_name=config.profile, region_name=config.region)
        self.ec2 = self.session.client("ec2")
        self.iam = self.session.client("iam")
        self.ssm = self.session.client("ssm")
        self.ecr = self.session.client("ecr")
        self.s3 = self.session.client("s3")
        self.route53 = self.session.client("route53")

    def apply(self) -> dict[str, Any]:
        # Repeat all read-only guardrails immediately before the first mutation.
        validation = ReadOnlyInspector(self.config).validate()
        if not validation["safe_to_plan"]:
            raise ValueError("VPC CIDR overlap prevents provisioning")

        self._ensure_backup_bucket()
        for repository in ECR_REPOSITORIES:
            self._ensure_ecr_repository(repository)
        vpc_id = self._ensure_vpc()
        gateway_id = self._ensure_internet_gateway(vpc_id)
        subnet_ids = self._ensure_subnets(vpc_id)
        self._ensure_public_routes(vpc_id, gateway_id, subnet_ids)
        security_group_id = self._ensure_security_group(vpc_id)
        profile_name = self._ensure_instance_role()
        instance_id = self._ensure_instance(
            subnet_ids[self._active_public_subnet().name], security_group_id, profile_name
        )
        volume_id = self._ensure_data_volume(instance_id)
        public_ip = self._ensure_elastic_ip(instance_id)
        self._ensure_dns_record(public_ip)
        return {
            "account_id": self.config.expected_account_id,
            "region": self.config.region,
            "instance_id": instance_id,
            "data_volume_id": volume_id,
            "public_ipv4": public_ip,
            "hostname": self.config.hostname,
            "backup_bucket": self.config.backup_bucket_name,
            "ecr_repositories": list(ECR_REPOSITORIES),
            "next_gate": "K3s bootstrap and workload foundation; not performed by this command",
        }

    def _active_public_subnet(self):
        matches = [
            item
            for item in self.config.subnets
            if item.public and item.availability_zone == self.config.active_availability_zone
        ]
        if len(matches) != 1:
            raise ValueError("exactly one active public subnet is required")
        return matches[0]

    def _tag_filters(self, name: str) -> list[dict[str, Any]]:
        return [
            {"Name": "tag:ManagedBy", "Values": [MANAGED_BY]},
            {"Name": "tag:Name", "Values": [name]},
        ]

    def _ensure_backup_bucket(self) -> None:
        bucket = self.config.backup_bucket_name
        try:
            self.s3.head_bucket(Bucket=bucket)
            location = self.s3.get_bucket_location(Bucket=bucket).get("LocationConstraint")
            if location != self.config.region:
                raise ValueError(f"backup bucket exists outside {self.config.region}")
        except ClientError as error:
            code = str(error.response.get("Error", {}).get("Code", ""))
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
        self.s3.put_bucket_tagging(
            Bucket=bucket,
            Tagging={"TagSet": tags(self.config, f"{self.config.name}-backups")},
        )
        self.s3.put_bucket_lifecycle_configuration(
            Bucket=bucket,
            LifecycleConfiguration={
                "Rules": [
                    {
                        "ID": "ExpirePostgresBackupsAfterSevenDays",
                        "Status": "Enabled",
                        "Filter": {"Prefix": "postgres/"},
                        "Expiration": {"Days": 7},
                        "AbortIncompleteMultipartUpload": {"DaysAfterInitiation": 1},
                    }
                ]
            },
        )

    def _ensure_ecr_repository(self, name: str) -> None:
        try:
            self.ecr.describe_repositories(repositoryNames=[name])
        except self.ecr.exceptions.RepositoryNotFoundException:
            self.ecr.create_repository(
                repositoryName=name,
                imageTagMutability="IMMUTABLE",
                imageScanningConfiguration={"scanOnPush": True},
                tags=[{"Key": item["Key"], "Value": item["Value"]} for item in tags(self.config, name)],
            )
        self.ecr.put_image_tag_mutability(repositoryName=name, imageTagMutability="IMMUTABLE")
        self.ecr.put_image_scanning_configuration(
            repositoryName=name, imageScanningConfiguration={"scanOnPush": True}
        )
        self.ecr.put_lifecycle_policy(
            repositoryName=name,
            lifecyclePolicyText=json.dumps(
                {
                    "rules": [
                        {
                            "rulePriority": 1,
                            "description": "Expire untagged images after seven days",
                            "selection": {
                                "tagStatus": "untagged",
                                "countType": "sinceImagePushed",
                                "countUnit": "days",
                                "countNumber": 7,
                            },
                            "action": {"type": "expire"},
                        },
                        {
                            "rulePriority": 2,
                            "description": "Retain ten tagged images",
                            "selection": {
                                "tagStatus": "tagged",
                                "tagPrefixList": ["build-"],
                                "countType": "imageCountMoreThan",
                                "countNumber": 10,
                            },
                            "action": {"type": "expire"},
                        },
                    ]
                }
            ),
        )

    def _ensure_vpc(self) -> str:
        existing = self.ec2.describe_vpcs(Filters=self._tag_filters(self.config.name))["Vpcs"]
        if existing:
            if len(existing) != 1 or existing[0]["CidrBlock"] != self.config.vpc_cidr:
                raise ValueError("managed VPC is duplicated or has unexpected CIDR")
            vpc_id = existing[0]["VpcId"]
        else:
            vpc_id = self.ec2.create_vpc(
                CidrBlock=self.config.vpc_cidr,
                TagSpecifications=[{"ResourceType": "vpc", "Tags": tags(self.config)}],
            )["Vpc"]["VpcId"]
            self.ec2.get_waiter("vpc_available").wait(VpcIds=[vpc_id])
        self.ec2.modify_vpc_attribute(VpcId=vpc_id, EnableDnsSupport={"Value": True})
        self.ec2.modify_vpc_attribute(VpcId=vpc_id, EnableDnsHostnames={"Value": True})
        return vpc_id

    def _ensure_internet_gateway(self, vpc_id: str) -> str:
        existing = self.ec2.describe_internet_gateways(
            Filters=[{"Name": "attachment.vpc-id", "Values": [vpc_id]}]
        )["InternetGateways"]
        if existing:
            if len(existing) != 1:
                raise ValueError("managed VPC has more than one internet gateway")
            return existing[0]["InternetGatewayId"]
        gateway_id = self.ec2.create_internet_gateway(
            TagSpecifications=[
                {
                    "ResourceType": "internet-gateway",
                    "Tags": tags(self.config, f"{self.config.name}-igw"),
                }
            ]
        )["InternetGateway"]["InternetGatewayId"]
        self.ec2.attach_internet_gateway(InternetGatewayId=gateway_id, VpcId=vpc_id)
        return gateway_id

    def _ensure_subnets(self, vpc_id: str) -> dict[str, str]:
        result: dict[str, str] = {}
        for subnet in self.config.subnets:
            existing = self.ec2.describe_subnets(
                Filters=[{"Name": "vpc-id", "Values": [vpc_id]}] + self._tag_filters(subnet.name)
            )["Subnets"]
            if existing:
                row = existing[0]
                if len(existing) != 1 or row["CidrBlock"] != subnet.cidr:
                    raise ValueError(f"managed subnet {subnet.name} is duplicated or drifted")
                if row["AvailabilityZone"] != subnet.availability_zone:
                    raise ValueError(f"managed subnet {subnet.name} is in the wrong AZ")
                subnet_id = row["SubnetId"]
            else:
                subnet_id = self.ec2.create_subnet(
                    VpcId=vpc_id,
                    CidrBlock=subnet.cidr,
                    AvailabilityZone=subnet.availability_zone,
                    TagSpecifications=[
                        {"ResourceType": "subnet", "Tags": tags(self.config, subnet.name)}
                    ],
                )["Subnet"]["SubnetId"]
            self.ec2.modify_subnet_attribute(
                SubnetId=subnet_id, MapPublicIpOnLaunch={"Value": False}
            )
            result[subnet.name] = subnet_id
        return result

    def _ensure_public_routes(
        self, vpc_id: str, gateway_id: str, subnet_ids: dict[str, str]
    ) -> None:
        route_name = f"{self.config.name}-public"
        existing = self.ec2.describe_route_tables(
            Filters=[{"Name": "vpc-id", "Values": [vpc_id]}] + self._tag_filters(route_name)
        )["RouteTables"]
        if existing:
            table = existing[0]
        else:
            table = self.ec2.create_route_table(
                VpcId=vpc_id,
                TagSpecifications=[
                    {"ResourceType": "route-table", "Tags": tags(self.config, route_name)}
                ],
            )["RouteTable"]
        table_id = table["RouteTableId"]
        default_routes = [route for route in table.get("Routes", []) if route.get("DestinationCidrBlock") == "0.0.0.0/0"]
        if not default_routes:
            self.ec2.create_route(
                RouteTableId=table_id,
                DestinationCidrBlock="0.0.0.0/0",
                GatewayId=gateway_id,
            )
        elif default_routes[0].get("GatewayId") != gateway_id:
            raise ValueError("public route table default route has unexpected target")
        associated = {item.get("SubnetId") for item in table.get("Associations", [])}
        for subnet in (item for item in self.config.subnets if item.public):
            subnet_id = subnet_ids[subnet.name]
            if subnet_id not in associated:
                self.ec2.associate_route_table(RouteTableId=table_id, SubnetId=subnet_id)

    def _ensure_security_group(self, vpc_id: str) -> str:
        name = f"{self.config.name}-node"
        groups = self.ec2.describe_security_groups(
            Filters=[{"Name": "vpc-id", "Values": [vpc_id]}, {"Name": "group-name", "Values": [name]}]
        )["SecurityGroups"]
        if groups:
            group_id = groups[0]["GroupId"]
        else:
            group_id = self.ec2.create_security_group(
                GroupName=name,
                Description="Tinesty test node: public HTTPS only",
                VpcId=vpc_id,
                TagSpecifications=[
                    {"ResourceType": "security-group", "Tags": tags(self.config, name)}
                ],
            )["GroupId"]
        group = self.ec2.describe_security_groups(GroupIds=[group_id])["SecurityGroups"][0]
        desired = {
            "IpProtocol": "tcp",
            "FromPort": 443,
            "ToPort": 443,
            "IpRanges": [{"CidrIp": "0.0.0.0/0", "Description": "Public HTTPS"}],
        }
        permissions = group.get("IpPermissions", [])
        if permissions and permissions != [desired]:
            self.ec2.revoke_security_group_ingress(GroupId=group_id, IpPermissions=permissions)
            permissions = []
        if not permissions:
            self.ec2.authorize_security_group_ingress(
                GroupId=group_id, IpPermissions=[desired]
            )
        return group_id

    def _ensure_instance_role(self) -> str:
        role_name = f"{self.config.name}-node"
        try:
            self.iam.get_role(RoleName=role_name)
        except self.iam.exceptions.NoSuchEntityException:
            self.iam.create_role(
                RoleName=role_name,
                AssumeRolePolicyDocument=json.dumps(ec2_trust_policy()),
                Description="Tinesty test EC2 node",
                Tags=tags(self.config, role_name),
            )
        self.iam.update_assume_role_policy(
            RoleName=role_name, PolicyDocument=json.dumps(ec2_trust_policy())
        )
        self.iam.put_role_policy(
            RoleName=role_name,
            PolicyName=f"{self.config.name}-runtime",
            PolicyDocument=json.dumps(node_policy(self.config)),
        )
        attached = {
            item["PolicyArn"]
            for item in self.iam.list_attached_role_policies(RoleName=role_name)["AttachedPolicies"]
        }
        if SSM_CORE_POLICY_ARN not in attached:
            self.iam.attach_role_policy(RoleName=role_name, PolicyArn=SSM_CORE_POLICY_ARN)
        try:
            profile = self.iam.get_instance_profile(InstanceProfileName=role_name)["InstanceProfile"]
        except self.iam.exceptions.NoSuchEntityException:
            profile = self.iam.create_instance_profile(InstanceProfileName=role_name)["InstanceProfile"]
        if not any(item["RoleName"] == role_name for item in profile.get("Roles", [])):
            self.iam.add_role_to_instance_profile(InstanceProfileName=role_name, RoleName=role_name)
            time.sleep(10)
        return role_name

    def _ensure_instance(self, subnet_id: str, security_group_id: str, profile_name: str) -> str:
        reservations = self.ec2.describe_instances(
            Filters=self._tag_filters(self.config.name)
            + [{"Name": "instance-state-name", "Values": ["pending", "running", "stopping", "stopped"]}]
        )["Reservations"]
        instances = [item for reservation in reservations for item in reservation["Instances"]]
        if instances:
            if len(instances) != 1 or instances[0]["InstanceType"] != self.config.instance_type:
                raise ValueError("managed instance is duplicated or has unexpected type")
            instance_id = instances[0]["InstanceId"]
        else:
            ami = self.ssm.get_parameter(
                Name="/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
            )["Parameter"]["Value"]
            instance_id = self.ec2.run_instances(
                ImageId=ami,
                InstanceType=self.config.instance_type,
                MinCount=1,
                MaxCount=1,
                SubnetId=subnet_id,
                SecurityGroupIds=[security_group_id],
                IamInstanceProfile={"Name": profile_name},
                MetadataOptions={
                    "HttpTokens": "required",
                    "HttpEndpoint": "enabled",
                    "HttpPutResponseHopLimit": 1,
                    "InstanceMetadataTags": "disabled",
                },
                BlockDeviceMappings=[
                    {
                        "DeviceName": "/dev/xvda",
                        "Ebs": {
                            "VolumeSize": self.config.root_volume_gib,
                            "VolumeType": "gp3",
                            "Encrypted": True,
                            "DeleteOnTermination": True,
                        },
                    }
                ],
                TagSpecifications=[
                    {"ResourceType": "instance", "Tags": tags(self.config)},
                    {"ResourceType": "volume", "Tags": tags(self.config, f"{self.config.name}-root")},
                ],
            )["Instances"][0]["InstanceId"]
            self.ec2.get_waiter("instance_running").wait(InstanceIds=[instance_id])
        self.ec2.modify_instance_attribute(
            InstanceId=instance_id, DisableApiTermination={"Value": True}
        )
        return instance_id

    def _ensure_data_volume(self, instance_id: str) -> str:
        name = f"{self.config.name}-data"
        volumes = self.ec2.describe_volumes(Filters=self._tag_filters(name))["Volumes"]
        if volumes:
            volume = volumes[0]
            if len(volumes) != 1 or volume["Size"] != self.config.data_volume_gib:
                raise ValueError("managed data volume is duplicated or has unexpected size")
            volume_id = volume["VolumeId"]
        else:
            volume_id = self.ec2.create_volume(
                AvailabilityZone=self.config.active_availability_zone,
                Size=self.config.data_volume_gib,
                VolumeType="gp3",
                Encrypted=True,
                TagSpecifications=[{"ResourceType": "volume", "Tags": tags(self.config, name)}],
            )["VolumeId"]
            self.ec2.get_waiter("volume_available").wait(VolumeIds=[volume_id])
        volume = self.ec2.describe_volumes(VolumeIds=[volume_id])["Volumes"][0]
        attachments = volume.get("Attachments", [])
        if attachments and attachments[0]["InstanceId"] != instance_id:
            raise ValueError("managed data volume is attached to an unexpected instance")
        if not attachments:
            self.ec2.attach_volume(InstanceId=instance_id, VolumeId=volume_id, Device="/dev/sdf")
            self.ec2.get_waiter("volume_in_use").wait(VolumeIds=[volume_id])
        return volume_id

    def _ensure_elastic_ip(self, instance_id: str) -> str:
        addresses = self.ec2.describe_addresses(Filters=self._tag_filters(self.config.name))["Addresses"]
        if addresses:
            if len(addresses) != 1:
                raise ValueError("managed Elastic IP is duplicated")
            address = addresses[0]
        else:
            address = self.ec2.allocate_address(
                Domain="vpc",
                TagSpecifications=[{"ResourceType": "elastic-ip", "Tags": tags(self.config)}],
            )
        if address.get("InstanceId") != instance_id:
            self.ec2.associate_address(
                AllocationId=address["AllocationId"], InstanceId=instance_id, AllowReassociation=False
            )
        return address["PublicIp"]

    def _ensure_dns_record(self, public_ip: str) -> None:
        self.route53.change_resource_record_sets(
            HostedZoneId=self.config.hosted_zone_id,
            ChangeBatch={
                "Comment": "Tinesty test foundation managed by guarded Boto3 provisioner",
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


def write_json(value: Any) -> None:
    print(json.dumps(value, indent=2, sort_keys=True))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("plan", "apply"))
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument(
        "--authorize",
        help="Exact account- and cost-specific authorization phrase printed by plan",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        config = Config.load(args.config)
        expected = authorization_phrase(config)
        if args.command == "plan":
            write_json(
                {
                    "action": "local mutation plan; no AWS API calls",
                    "authorization_required": expected,
                    "estimated_fixed_floor_usd_month": MONTHLY_COST_ACKNOWLEDGEMENT,
                    "resources": resource_plan(config),
                }
            )
            return 0
        if args.authorize != expected:
            raise ValueError("apply refused: exact authorization phrase is required")
        write_json(Provisioner(config).apply())
    except (ClientError, OSError, RuntimeError, ValueError, json.JSONDecodeError) as error:
        print(f"Foundation provisioning failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
