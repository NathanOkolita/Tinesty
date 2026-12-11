"""Least-privilege IAM documents for the Tinesty test node."""

from __future__ import annotations

from typing import Any

from foundation import Config


SSM_CORE_POLICY_ARN = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"


def ec2_trust_policy() -> dict[str, Any]:
    return {
        "Version": "2012-10-17",
        "Statement": [
            {
                "Effect": "Allow",
                "Principal": {"Service": "ec2.amazonaws.com"},
                "Action": "sts:AssumeRole",
            }
        ],
    }


def node_policy(config: Config) -> dict[str, Any]:
    account = config.expected_account_id
    region = config.region
    bucket_arn = f"arn:aws:s3:::{config.backup_bucket_name}"
    repository_arns = [
        f"arn:aws:ecr:{region}:{account}:repository/tinesty/api",
        f"arn:aws:ecr:{region}:{account}:repository/tinesty/worker",
    ]
    return {
        "Version": "2012-10-17",
        "Statement": [
            {
                "Sid": "AuthorizeEcrPull",
                "Effect": "Allow",
                "Action": "ecr:GetAuthorizationToken",
                "Resource": "*",
            },
            {
                "Sid": "PullTinestyImages",
                "Effect": "Allow",
                "Action": [
                    "ecr:BatchCheckLayerAvailability",
                    "ecr:BatchGetImage",
                    "ecr:GetDownloadUrlForLayer",
                ],
                "Resource": repository_arns,
            },
            {
                "Sid": "ReadBackupBucketLocation",
                "Effect": "Allow",
                "Action": "s3:GetBucketLocation",
                "Resource": bucket_arn,
            },
            {
                "Sid": "ListBackupPrefix",
                "Effect": "Allow",
                "Action": "s3:ListBucket",
                "Resource": bucket_arn,
                "Condition": {"StringLike": {"s3:prefix": ["postgres", "postgres/*"]}},
            },
            {
                "Sid": "ReadWritePostgresBackups",
                "Effect": "Allow",
                "Action": [
                    "s3:AbortMultipartUpload",
                    "s3:GetObject",
                    "s3:PutObject",
                ],
                "Resource": f"{bucket_arn}/postgres/*",
            },
            {
                "Sid": "ReadTinestyTestRuntimeParameters",
                "Effect": "Allow",
                "Action": [
                    "ssm:GetParameter",
                    "ssm:GetParameters",
                    "ssm:GetParametersByPath",
                ],
                "Resource": (
                    f"arn:aws:ssm:{region}:{account}:parameter/tinesty/test/*"
                ),
            },
            {
                "Sid": "ReadAcmeDnsRecords",
                "Effect": "Allow",
                "Action": "route53:ListResourceRecordSets",
                "Resource": f"arn:aws:route53:::hostedzone/{config.hosted_zone_id}",
            },
            {
                "Sid": "ManageAcmeDnsRecords",
                "Effect": "Allow",
                "Action": "route53:ChangeResourceRecordSets",
                "Resource": f"arn:aws:route53:::hostedzone/{config.hosted_zone_id}",
                "Condition": {
                    "ForAllValues:StringEquals": {
                        "route53:ChangeResourceRecordSetsRecordTypes": ["TXT"]
                    },
                    "ForAllValues:StringLike": {
                        "route53:ChangeResourceRecordSetsNormalizedRecordNames": [
                            f"_acme-challenge.{config.hostname}"
                        ]
                    },
                },
            },
            {
                "Sid": "ObserveAcmeDnsChange",
                "Effect": "Allow",
                "Action": "route53:GetChange",
                "Resource": "arn:aws:route53:::change/*",
            },
        ],
    }
