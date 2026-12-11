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
INFRA = ROOT / "infra/k3s/tinesty-test"
MODULE_PATH = INFRA / "database_ops.py"
SPEC = importlib.util.spec_from_file_location("tinesty_database_ops", MODULE_PATH)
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


class Gate2DatabaseOpsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.directory = tempfile.TemporaryDirectory()
        self.config_path = Path(self.directory.name) / "config.json"
        self.config_path.write_text(json.dumps(config_values()), encoding="utf-8")
        self.config = MODULE.foundation.Config.load(self.config_path)

    def tearDown(self) -> None:
        self.directory.cleanup()

    def test_backup_script_redacts_passwords_and_verifies_uploads(self) -> None:
        script = MODULE.render_backup_script(
            (INFRA / "postgres-backup.sh").read_text(encoding="utf-8"), self.config
        )
        self.assertIn("--no-role-passwords", script)
        self.assertIn("sha256sum --check --strict", script)
        self.assertIn("s3api head-object", script)
        self.assertNotIn("__", script)

    def test_install_uses_host_timer_at_two_am_mountain(self) -> None:
        script = MODULE.install_script(self.config)
        self.assertIn("OnCalendar=*-*-* 02:00:00 America/Denver", script)
        self.assertIn("RandomizedDelaySec=300", script)
        self.assertIn("UMask=0077", script)

    def test_restore_requires_strict_id_and_leaves_api_stopped(self) -> None:
        template = (INFRA / "postgres-restore.sh").read_text(encoding="utf-8")
        script = MODULE.render_restore_script(template, self.config, "20261211T120000Z")
        self.assertIn("tinesty-postgres-backup", script)
        self.assertIn("sha256sum --check --strict", script)
        self.assertIn("--replicas=0", script)
        self.assertIn("--single-transaction", script)
        with self.assertRaisesRegex(ValueError, "UTC"):
            MODULE.render_restore_script(template, self.config, "latest")

    def test_plans_make_no_aws_clients_and_apply_requires_exact_phrase(self) -> None:
        for command, extra in (
            ("plan-install", []),
            ("plan-restore", ["--backup-id", "20261211T120000Z"]),
        ):
            with self.subTest(command=command):
                stdout = StringIO()
                with patch.object(
                    sys,
                    "argv",
                    ["database_ops.py", command, "--config", str(self.config_path), *extra],
                ), patch.object(MODULE, "DatabaseOperator") as operator, redirect_stdout(stdout):
                    self.assertEqual(MODULE.main(), 0)
                operator.assert_not_called()
                self.assertIn("no AWS API calls", json.loads(stdout.getvalue())["action"])

        stderr = StringIO()
        with patch.object(
            sys,
            "argv",
            ["database_ops.py", "apply-restore", "--config", str(self.config_path), "--backup-id", "20261211T120000Z", "--authorize", "wrong"],
        ), patch.object(MODULE, "DatabaseOperator") as operator, redirect_stderr(stderr):
            self.assertEqual(MODULE.main(), 1)
        operator.assert_not_called()
        self.assertIn("exact PostgreSQL restore authorization phrase", stderr.getvalue())


if __name__ == "__main__":
    unittest.main()
