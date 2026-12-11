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
K3S = ROOT / "infra/k3s/tinesty-test"
MODULE_PATH = K3S / "bootstrap.py"
SPEC = importlib.util.spec_from_file_location("tinesty_k3s_bootstrap", MODULE_PATH)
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


class K3sBootstrapTests(unittest.TestCase):
    def setUp(self) -> None:
        self.directory = tempfile.TemporaryDirectory()
        self.config_path = Path(self.directory.name) / "config.json"
        self.config_path.write_text(json.dumps(config_values()), encoding="utf-8")
        self.config = MODULE.foundation.Config.load(self.config_path)

    def tearDown(self) -> None:
        self.directory.cleanup()

    def test_version_is_approved_and_pinned(self) -> None:
        self.assertEqual(MODULE.K3S_VERSION, "v1.37.3+k3s1")
        self.assertEqual(
            MODULE.authorization_phrase(self.config),
            "BOOTSTRAP tinesty-test IN 123456789012 WITH K3S v1.37.3+k3s1",
        )

    def test_script_mounts_only_explicit_volume_and_verifies_download(self) -> None:
        template = (K3S / "bootstrap.sh").read_text(encoding="utf-8")
        rendered = MODULE.render_script(
            template,
            volume_id="vol-0123456789abcdef0",
            hostname=self.config.hostname,
        )
        self.assertIn('DATA_VOLUME_ID="vol-0123456789abcdef0"', rendered)
        self.assertIn("sha256sum --check --strict", rendered)
        self.assertIn("secrets-encryption: true", rendered)
        self.assertIn("disable-cloud-controller: true", rendered)
        self.assertIn("  - local-storage", rendered)
        self.assertIn("dnf install -y awscli2 curl xfsprogs", rendered)
        self.assertNotIn("__", rendered)

    def test_plan_is_local_and_does_not_construct_aws_clients(self) -> None:
        stdout = StringIO()
        with patch.object(
            sys,
            "argv",
            ["bootstrap.py", "plan", "--config", str(self.config_path)],
        ), patch.object(MODULE, "Bootstrapper") as bootstrapper, redirect_stdout(stdout):
            self.assertEqual(MODULE.main(), 0)
        bootstrapper.assert_not_called()
        output = json.loads(stdout.getvalue())
        self.assertEqual(output["action"], "local K3s bootstrap plan; no AWS API calls")
        self.assertIn("Traefik", output["preserved_components"])

    def test_apply_requires_exact_authorization(self) -> None:
        stderr = StringIO()
        with patch.object(
            sys,
            "argv",
            ["bootstrap.py", "apply", "--config", str(self.config_path), "--authorize", "wrong"],
        ), patch.object(MODULE, "Bootstrapper") as bootstrapper, redirect_stderr(stderr):
            self.assertEqual(MODULE.main(), 1)
        bootstrapper.assert_not_called()
        self.assertIn("exact K3s authorization phrase", stderr.getvalue())

    def test_base_manifests_enforce_isolation_and_retention(self) -> None:
        base = K3S / "base"
        namespaces = (base / "namespaces.yaml").read_text(encoding="utf-8")
        storage = (base / "storage.yaml").read_text(encoding="utf-8")
        policies = (base / "network-policies.yaml").read_text(encoding="utf-8")
        traefik = (base / "traefik-config.yaml").read_text(encoding="utf-8")
        self.assertEqual(namespaces.count("pod-security.kubernetes.io/enforce: restricted"), 3)
        self.assertEqual(storage.count("persistentVolumeReclaimPolicy: Retain"), 2)
        self.assertIn("/var/lib/tinesty/postgres", storage)
        self.assertIn("/var/lib/tinesty/traefik", storage)
        self.assertEqual(policies.count("name: default-deny"), 3)
        self.assertNotIn("port: 22", policies)
        self.assertNotIn("port: 6443", policies)
        self.assertIn("existingClaim: tinesty-traefik", traefik)
        self.assertIn("provider: route53", traefik)
        self.assertIn("exposedPort: 443", traefik)


if __name__ == "__main__":
    unittest.main()
