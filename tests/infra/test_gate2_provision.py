from __future__ import annotations

import importlib.util
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).parents[2]
INFRA = ROOT / "infra/aws/tinesty-test"
sys.path.insert(0, str(INFRA))


def load_module(name: str, filename: str):
    spec = importlib.util.spec_from_file_location(name, INFRA / filename)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


foundation = load_module("foundation", "foundation.py")
iam = load_module("iam", "iam.py")
provision = load_module("provision", "provision.py")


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


class Gate2ProvisionTests(unittest.TestCase):
    def setUp(self) -> None:
        self.directory = tempfile.TemporaryDirectory()
        self.config_path = Path(self.directory.name) / "config.json"
        self.config_path.write_text(json.dumps(config_values()), encoding="utf-8")
        self.config = foundation.Config.load(self.config_path)

    def tearDown(self) -> None:
        self.directory.cleanup()

    def test_exact_resource_plan_has_no_nat_or_load_balancer(self) -> None:
        plan = foundation.resource_plan(self.config)
        self.assertEqual(plan["network"]["nat_gateways"], 0)
        self.assertEqual(plan["network"]["load_balancers"], 0)
        self.assertEqual(plan["network"]["subnets"], [item.__dict__ for item in self.config.subnets])
        self.assertEqual(plan["network"]["security_groups"][0]["ingress"], [
            {"protocol": "tcp", "port": 443, "cidr": "0.0.0.0/0"}
        ])
        self.assertTrue(plan["compute"]["termination_protection"])
        self.assertFalse(plan["storage"]["data"]["delete_on_termination"])

    def test_node_policy_is_scoped_to_expected_resources(self) -> None:
        policy = iam.node_policy(self.config)
        rendered = json.dumps(policy, sort_keys=True)
        statements = {item["Sid"]: item for item in policy["Statement"]}
        self.assertIn("tinesty/api", rendered)
        self.assertIn("tinesty/worker", rendered)
        self.assertIn(self.config.backup_bucket_name + "/postgres/*", rendered)
        self.assertIn("_acme-challenge." + self.config.hostname, rendered)
        self.assertIn(
            "arn:aws:ssm:us-east-2:123456789012:parameter/tinesty/test/*",
            rendered,
        )
        self.assertNotIn("s3:*", rendered)
        self.assertNotIn("route53:*", rendered)
        self.assertNotIn('"Resource": "*", "Sid": "ReadTinestyTestRuntimeParameters"', rendered)
        self.assertNotIn("Condition", statements["ReadBackupBucketLocation"])
        self.assertIn("Condition", statements["ListBackupPrefix"])
        self.assertEqual(
            statements["ManageAcmeDnsRecords"]["Condition"]
            ["ForAllValues:StringEquals"]
            ["route53:ChangeResourceRecordSetsRecordTypes"],
            ["TXT"],
        )

    def test_apply_requires_exact_account_and_cost_acknowledgement(self) -> None:
        expected = provision.authorization_phrase(self.config)
        self.assertEqual(
            expected,
            "CREATE tinesty-test IN 123456789012 AT 63.86 USD/MONTH",
        )
        stderr = StringIO()
        with patch.object(
            sys,
            "argv",
            ["provision.py", "apply", "--config", str(self.config_path), "--authorize", "wrong"],
        ), patch.object(provision, "Provisioner") as provisioner, redirect_stderr(stderr):
            self.assertEqual(provision.main(), 1)
        provisioner.assert_not_called()
        self.assertIn("exact authorization phrase", stderr.getvalue())

    def test_plan_is_local_and_does_not_construct_aws_clients(self) -> None:
        stdout = StringIO()
        with patch.object(
            sys,
            "argv",
            ["provision.py", "plan", "--config", str(self.config_path)],
        ), patch.object(provision, "Provisioner") as provisioner, redirect_stdout(stdout):
            self.assertEqual(provision.main(), 0)
        provisioner.assert_not_called()
        output = json.loads(stdout.getvalue())
        self.assertEqual(output["action"], "local mutation plan; no AWS API calls")
        self.assertEqual(output["estimated_fixed_floor_usd_month"], "63.86")

    def test_provisioner_has_no_destroy_command(self) -> None:
        source = (INFRA / "provision.py").read_text(encoding="utf-8")
        self.assertIn('choices=("plan", "apply")', source)
        self.assertNotIn("def destroy", source)
        self.assertNotIn("delete_vpc", source)
        self.assertNotIn("delete_volume", source)

    def test_backup_bucket_lifecycle_is_seven_days(self) -> None:
        source = (INFRA / "provision.py").read_text(encoding="utf-8")
        self.assertIn("ExpirePostgresBackupsAfterSevenDays", source)
        self.assertIn('"Expiration": {"Days": 7}', source)
        self.assertIn('"Filter": {"Prefix": "postgres/"}', source)


if __name__ == "__main__":
    unittest.main()
