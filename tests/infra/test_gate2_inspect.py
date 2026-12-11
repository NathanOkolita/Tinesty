from __future__ import annotations

import importlib.util
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock


MODULE_PATH = Path(__file__).parents[2] / "infra" / "aws" / "tinesty-test" / "foundation.py"
SPEC = importlib.util.spec_from_file_location("tinesty_gate2_inspect", MODULE_PATH)
assert SPEC and SPEC.loader
MODULE = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = MODULE
SPEC.loader.exec_module(MODULE)


def config_values() -> dict:
    return {
        "expected_account_id": "123456789012",
        "region": "us-east-2",
        "profile": "LOM-temp",
        "name": "tinesty-test",
        "hostname": "test.app.littleoakmountain.com",
        "hosted_zone_id": "Z04634033PRLN699PKS1M",
        "acme_email": "admin@littleoakmountain.com",
        "vpc_cidr": "10.10.0.0/16",
        "subnets": [
            {"name": "public-a", "cidr": "10.10.0.0/24", "availability_zone": "us-east-2a", "public": True},
            {"name": "public-b", "cidr": "10.10.1.0/24", "availability_zone": "us-east-2b", "public": True},
            {"name": "private-a", "cidr": "10.10.16.0/20", "availability_zone": "us-east-2a", "public": False},
            {"name": "private-b", "cidr": "10.10.32.0/20", "availability_zone": "us-east-2b", "public": False},
        ],
        "active_availability_zone": "us-east-2a",
        "instance_type": "m6g.large",
        "root_volume_gib": 30,
        "data_volume_gib": 20,
        "backup_bucket_name": "tinesty-test-backups-123456789012-us-east-2",
    }


def load_config(tmp_path: Path, values: dict | None = None):
    path = tmp_path / "config.json"
    path.write_text(json.dumps(values or config_values()), encoding="utf-8")
    return MODULE.Config.load(path)


class Gate2InspectorTests(unittest.TestCase):
    def setUp(self) -> None:
        import tempfile

        self.temporary_directory = tempfile.TemporaryDirectory()
        self.tmp_path = Path(self.temporary_directory.name)

    def tearDown(self) -> None:
        self.temporary_directory.cleanup()

    def test_approved_config_is_valid(self) -> None:
        config = load_config(self.tmp_path)
        self.assertEqual(config.region, "us-east-2")
        self.assertEqual(config.instance_type, "m6g.large")
        self.assertEqual(len(config.subnets), 4)

    def test_unapproved_foundation_values_are_rejected(self) -> None:
        cases = [
            ("region", "us-east-1", "region must remain"),
            ("instance_type", "t4g.medium", "instance type"),
            ("root_volume_gib", 40, "30 GiB root"),
        ]
        for field, value, message in cases:
            with self.subTest(field=field):
                values = config_values()
                values[field] = value
                with self.assertRaisesRegex(ValueError, message):
                    load_config(self.tmp_path, values)

    def test_overlapping_subnets_are_rejected(self) -> None:
        values = config_values()
        values["subnets"][1]["cidr"] = "10.10.0.128/25"
        with self.assertRaisesRegex(ValueError, "must not overlap"):
            load_config(self.tmp_path, values)

    def test_vpc_overlap_detection(self) -> None:
        self.assertEqual(
            MODULE.networks_overlap("10.10.0.0/16", ["10.9.0.0/16", "10.10.32.0/20"]),
            ["10.10.32.0/20"],
        )

    def test_live_validation_ignores_only_the_expected_managed_vpc(self) -> None:
        inspector = object.__new__(MODULE.ReadOnlyInspector)
        inspector.config = load_config(self.tmp_path)
        inspector.sts = MagicMock()
        inspector.route53 = MagicMock()
        inspector.ec2 = MagicMock()
        inspector.ssm = MagicMock()
        inspector.sts.get_caller_identity.return_value = {"Account": "123456789012"}
        inspector.route53.get_hosted_zone.return_value = {
            "HostedZone": {"Name": "littleoakmountain.com.", "Config": {"PrivateZone": False}}
        }
        inspector.ec2.describe_availability_zones.return_value = {
            "AvailabilityZones": [{"ZoneName": "us-east-2a"}, {"ZoneName": "us-east-2b"}]
        }
        inspector.ec2.describe_instance_type_offerings.return_value = {
            "InstanceTypeOfferings": [{"InstanceType": "m6g.large"}]
        }
        inspector.ec2.describe_vpcs.return_value = {
            "Vpcs": [
                {
                    "CidrBlock": "10.10.0.0/16",
                    "Tags": [
                        {"Key": "ManagedBy", "Value": "tinesty-boto3"},
                        {"Key": "Name", "Value": "tinesty-test"},
                    ],
                },
                {"CidrBlock": "10.20.0.0/16"},
            ]
        }
        inspector.ssm.get_parameter.return_value = {"Parameter": {"Value": "ami-test"}}
        self.assertTrue(inspector.validate()["safe_to_plan"])

        inspector.ec2.describe_vpcs.return_value["Vpcs"].append(
            {"CidrBlock": "10.10.1.0/24"}
        )
        self.assertFalse(inspector.validate()["safe_to_plan"])

    def test_preview_has_no_mutation_command(self) -> None:
        source = MODULE_PATH.read_text(encoding="utf-8")
        self.assertIn('choices=("validate", "status", "preview")', source)
        self.assertNotIn("def apply(", source)
        self.assertNotIn("create_vpc(", source)

    def test_devcontainer_and_runtime_requirement_use_the_same_boto3_pin(self) -> None:
        repository = MODULE_PATH.parents[3]
        requirement = (repository / "infra/aws/tinesty-test/requirements.txt").read_text(
            encoding="utf-8"
        ).strip()
        dockerfile = (repository / ".devcontainer/Dockerfile").read_text(encoding="utf-8")
        self.assertEqual(requirement, "boto3==1.35.99")
        self.assertIn(requirement, dockerfile)


if __name__ == "__main__":
    unittest.main()
