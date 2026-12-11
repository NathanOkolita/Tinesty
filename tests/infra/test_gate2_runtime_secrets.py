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
AWS_INFRA = ROOT / "infra/aws/tinesty-test"
K3S_INFRA = ROOT / "infra/k3s/tinesty-test"
sys.path.insert(0, str(AWS_INFRA))


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


foundation = load_module("runtime_foundation", AWS_INFRA / "foundation.py")
parameters = load_module("runtime_parameters", AWS_INFRA / "runtime_parameters.py")
secrets = load_module("runtime_secrets", K3S_INFRA / "runtime_secrets.py")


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


class Gate2RuntimeSecretTests(unittest.TestCase):
    def setUp(self) -> None:
        self.directory = tempfile.TemporaryDirectory()
        self.config_path = Path(self.directory.name) / "config.json"
        self.config_path.write_text(json.dumps(config_values()), encoding="utf-8")

    def tearDown(self) -> None:
        self.directory.cleanup()

    def test_parameter_plan_is_local_and_names_only(self) -> None:
        stdout = StringIO()
        with patch.object(
            sys,
            "argv",
            ["runtime_parameters.py", "plan", "--config", str(self.config_path)],
        ), patch.object(parameters, "ParameterInitializer") as initializer, redirect_stdout(stdout):
            self.assertEqual(parameters.main(), 0)
        initializer.assert_not_called()
        output = json.loads(stdout.getvalue())
        self.assertEqual(output["parameter_type"], "SecureString")
        self.assertFalse(output["values_printed"])
        self.assertEqual(len(output["parameter_names"]), 8)

    def test_parameter_apply_requires_exact_authorization(self) -> None:
        stderr = StringIO()
        with patch.object(
            sys,
            "argv",
            ["runtime_parameters.py", "apply", "--config", str(self.config_path), "--authorize", "wrong"],
        ), patch.object(parameters, "ParameterInitializer") as initializer, redirect_stderr(stderr):
            self.assertEqual(parameters.main(), 1)
        initializer.assert_not_called()
        self.assertIn("exact runtime-parameter authorization phrase", stderr.getvalue())

    def test_secret_sync_plan_is_local_and_node_retrieves_values(self) -> None:
        stdout = StringIO()
        with patch.object(
            sys,
            "argv",
            ["runtime_secrets.py", "plan", "--config", str(self.config_path)],
        ), patch.object(secrets, "SecretSynchronizer") as synchronizer, redirect_stdout(stdout):
            self.assertEqual(secrets.main(), 0)
        synchronizer.assert_not_called()
        output = json.loads(stdout.getvalue())
        self.assertEqual(output["retrieval"], "managed node instance role")
        self.assertFalse(output["caller_transmits_values"])

    def test_node_script_has_names_but_no_values_and_rejects_unsafe_text(self) -> None:
        template = (K3S_INFRA / "runtime-secrets.sh").read_text(encoding="utf-8")
        rendered = secrets.render_script(template, region="us-east-2")
        self.assertIn("/tinesty/test", rendered)
        self.assertIn("--with-decryption", rendered)
        self.assertIn("set +x", rendered)
        self.assertIn("unsupported characters", rendered)
        self.assertIn("tinesty-api-runtime", rendered)
        self.assertIn("tinesty-worker-runtime", rendered)
        self.assertNotIn("__", rendered)
        self.assertNotIn("token_urlsafe", rendered)


if __name__ == "__main__":
    unittest.main()
