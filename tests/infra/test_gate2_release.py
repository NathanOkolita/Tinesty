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


publish = load_module("tinesty_publish", AWS_INFRA / "publish.py")
registry = load_module("tinesty_registry_auth", K3S_INFRA / "registry_auth.py")
deploy = load_module("tinesty_deploy", K3S_INFRA / "deploy.py")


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


class Gate2ReleaseTests(unittest.TestCase):
    def setUp(self) -> None:
        self.directory = tempfile.TemporaryDirectory()
        self.config_path = Path(self.directory.name) / "config.json"
        self.config_path.write_text(json.dumps(config_values()), encoding="utf-8")

    def tearDown(self) -> None:
        self.directory.cleanup()

    def test_publish_plan_is_local_and_revision_bound(self) -> None:
        stdout = StringIO()
        revision = "a" * 40
        with patch.object(
            sys, "argv", ["publish.py", "plan", "--config", str(self.config_path)]
        ), patch.object(publish, "git_revision", return_value=revision), patch.object(
            publish, "Publisher"
        ) as publisher, redirect_stdout(stdout):
            self.assertEqual(publish.main(), 0)
        publisher.assert_not_called()
        output = json.loads(stdout.getvalue())
        self.assertEqual(output["tag"], "build-aaaaaaaaaaaa")
        self.assertIn("aaaaaaaaaaaa", output["authorization_required"])
        self.assertEqual(output["platform"], "linux/arm64")

    def test_publish_apply_requires_exact_authorization(self) -> None:
        stderr = StringIO()
        with patch.object(
            sys,
            "argv",
            ["publish.py", "apply", "--config", str(self.config_path), "--authorize", "wrong"],
        ), patch.object(publish, "git_revision", return_value="b" * 40), patch.object(
            publish, "Publisher"
        ) as publisher, redirect_stderr(stderr):
            self.assertEqual(publish.main(), 1)
        publisher.assert_not_called()
        self.assertIn("exact image-publication authorization phrase", stderr.getvalue())

    def test_registry_refresh_uses_host_role_and_encrypted_k3s_secrets(self) -> None:
        config = registry.foundation.Config.load(self.config_path)
        refresh = registry.render_refresh_script(
            (K3S_INFRA / "ecr-auth.sh").read_text(encoding="utf-8"), config
        )
        install = registry.install_script(config)
        self.assertIn("aws ecr get-login-password", refresh)
        self.assertIn("kubernetes.io/dockerconfigjson", refresh)
        self.assertIn("tinesty-app tinesty-ops", refresh)
        self.assertIn("OnUnitActiveSec=6h", install)
        self.assertNotIn("__", refresh)

    def test_registry_apply_requires_exact_authorization(self) -> None:
        stderr = StringIO()
        with patch.object(
            sys,
            "argv",
            ["registry_auth.py", "apply", "--config", str(self.config_path), "--authorize", "wrong"],
        ), patch.object(registry, "RegistryAuthInstaller") as installer, redirect_stderr(stderr):
            self.assertEqual(registry.main(), 1)
        installer.assert_not_called()
        self.assertIn("exact ECR-auth authorization phrase", stderr.getvalue())

    def test_deployment_rejects_mutable_or_malformed_image_references(self) -> None:
        for value in (
            "latest",
            "sha256:" + "A" * 64,
            "sha256:" + "a" * 63,
            "sha256:" + "g" * 64,
        ):
            with self.subTest(value=value), self.assertRaises(ValueError):
                deploy.require_digest(value)

    def test_deployment_script_is_bounded_pinned_and_safely_ordered(self) -> None:
        config = deploy.foundation.Config.load(self.config_path)
        api_digest = "sha256:" + "a" * 64
        worker_digest = "sha256:" + "b" * 64
        script = deploy.render_script(config, "c" * 40, api_digest, worker_digest)
        self.assertLessEqual(len(script.encode("utf-8")), deploy.MAX_SSM_SCRIPT_BYTES)
        self.assertIn(deploy.HELM_VERSION, script)
        self.assertIn(deploy.HELM_ARM64_SHA256, script)
        self.assertIn("sha256sum --check --strict", script)
        self.assertIn("flock -n 9", script)
        self.assertIn("get secret tinesty-ecr -n tinesty-app", script)
        self.assertIn("get secret tinesty-ecr -n tinesty-ops", script)
        self.assertIn(
            "delete job tinesty-migrate-cccccccccccc", script
        )
        self.assertIn(
            "delete job tinesty-database-roles-cccccccccccc", script
        )
        markers = [
            "helm upgrade --install tinesty-postgres",
            "\n/usr/local/sbin/tinesty-postgres-backup\n",
            "helm upgrade --install tinesty-migrations",
            "helm upgrade --install tinesty-database-roles",
            "helm upgrade --install tinesty-api",
            f"https://{config.hostname}/health",
            "helm upgrade --install tinesty-worker",
        ]
        positions = [script.index(marker) for marker in markers]
        self.assertEqual(positions, sorted(positions))
        self.assertIn(f"image.digest={api_digest}", script)
        self.assertIn(f"image.digest={worker_digest}", script)

    def test_deployment_plan_is_local_and_revision_bound(self) -> None:
        stdout = StringIO()
        revision = "d" * 40
        api_digest = "sha256:" + "a" * 64
        worker_digest = "sha256:" + "b" * 64
        with patch.object(
            sys,
            "argv",
            [
                "deploy.py",
                "plan",
                "--config",
                str(self.config_path),
                "--api-digest",
                api_digest,
                "--worker-digest",
                worker_digest,
            ],
        ), patch.object(deploy, "git_revision", return_value=revision), patch.object(
            deploy, "Deployer"
        ) as deployer, redirect_stdout(stdout):
            self.assertEqual(deploy.main(), 0)
        deployer.assert_not_called()
        output = json.loads(stdout.getvalue())
        self.assertEqual(output["revision"], revision)
        self.assertIn(revision[:12], output["authorization_required"])
        self.assertLessEqual(output["script_bytes"], deploy.MAX_SSM_SCRIPT_BYTES)
        self.assertEqual(
            output["release_order"],
            [
                "base",
                "postgres",
                "backup",
                "migrations",
                "database-roles",
                "api",
                "health",
                "worker",
            ],
        )

    def test_deployment_apply_requires_exact_authorization(self) -> None:
        stderr = StringIO()
        api_digest = "sha256:" + "a" * 64
        worker_digest = "sha256:" + "b" * 64
        with patch.object(
            sys,
            "argv",
            [
                "deploy.py",
                "apply",
                "--config",
                str(self.config_path),
                "--api-digest",
                api_digest,
                "--worker-digest",
                worker_digest,
                "--authorize",
                "wrong",
            ],
        ), patch.object(deploy, "git_revision", return_value="e" * 40), patch.object(
            deploy, "Deployer"
        ) as deployer, redirect_stderr(stderr):
            self.assertEqual(deploy.main(), 1)
        deployer.assert_not_called()
        self.assertIn("exact deployment authorization phrase", stderr.getvalue())

    def test_deployment_apply_requires_clean_committed_worktree(self) -> None:
        stderr = StringIO()
        revision = "f" * 40
        api_digest = "sha256:" + "a" * 64
        worker_digest = "sha256:" + "b" * 64
        config = deploy.foundation.Config.load(self.config_path)
        authorization = deploy.authorization_phrase(
            config, revision, api_digest, worker_digest
        )
        with patch.object(
            sys,
            "argv",
            [
                "deploy.py",
                "apply",
                "--config",
                str(self.config_path),
                "--api-digest",
                api_digest,
                "--worker-digest",
                worker_digest,
                "--authorize",
                authorization,
            ],
        ), patch.object(deploy, "git_revision", return_value=revision), patch.object(
            deploy,
            "require_clean_worktree",
            side_effect=ValueError("deployment requires a clean committed worktree"),
        ), patch.object(deploy, "Deployer") as deployer, redirect_stderr(stderr):
            self.assertEqual(deploy.main(), 1)
        deployer.assert_not_called()
        self.assertIn("clean committed worktree", stderr.getvalue())


if __name__ == "__main__":
    unittest.main()
