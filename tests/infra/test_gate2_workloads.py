from __future__ import annotations

import re
import unittest
from pathlib import Path


ROOT = Path(__file__).parents[2]
CHARTS = ROOT / "infra/k3s/charts"


class Gate2WorkloadTests(unittest.TestCase):
    def test_postgres_is_versioned_and_digest_pinned(self) -> None:
        values = (CHARTS / "postgres/values.yaml").read_text(encoding="utf-8")
        self.assertIn("tag: 16.16-bookworm", values)
        digest = re.search(r"digest: (sha256:[0-9a-f]{64})", values)
        self.assertIsNotNone(digest)
        statefulset = (CHARTS / "postgres/templates/statefulset.yaml").read_text(
            encoding="utf-8"
        )
        self.assertIn("max_connections=50", statefulset)
        self.assertIn("runAsNonRoot: true", statefulset)
        self.assertIn("drop: [ALL]", statefulset)

    def test_api_and_migration_images_require_digests(self) -> None:
        for chart in ("api", "migrations"):
            templates = "\n".join(
                path.read_text(encoding="utf-8")
                for path in (CHARTS / chart / "templates").glob("*.yaml")
            )
            self.assertIn('required "image.digest is required"', templates)
            self.assertNotIn("imagePullPolicy: Always", templates)

    def test_migration_requires_backup_and_uses_dedicated_binary(self) -> None:
        job = (CHARTS / "migrations/templates/job.yaml").read_text(encoding="utf-8")
        self.assertIn('fail "backupVerified=true is required before migrations"', job)
        self.assertIn("command: [/usr/local/bin/tinesty-migrate]", job)
        migration_source = (ROOT / "apps/api/internal/migrate/migrate.go").read_text(
            encoding="utf-8"
        )
        self.assertIn("pg_advisory_lock", migration_source)
        self.assertIn("pg_advisory_unlock", migration_source)

    def test_charts_reference_existing_secrets_without_secret_values(self) -> None:
        rendered_sources = "\n".join(
            path.read_text(encoding="utf-8")
            for path in CHARTS.rglob("*.yaml")
        )
        self.assertIn("existingSecret", rendered_sources)
        self.assertNotIn("kind: Secret", rendered_sources)
        self.assertNotIn("stringData:", rendered_sources)

    def test_runtime_image_contains_separate_api_and_migration_binaries(self) -> None:
        dockerfile = (ROOT / "apps/api/Dockerfile").read_text(encoding="utf-8")
        self.assertIn("./cmd/api", dockerfile)
        self.assertIn("./cmd/migrate", dockerfile)
        self.assertIn("/usr/local/bin/tinesty-migrate", dockerfile)
        self.assertIn("apps/web/public/dictionary/licenses", dockerfile)

    def test_database_role_bootstrap_is_idempotent_and_non_owner(self) -> None:
        job = (CHARTS / "database-roles/templates/job.yaml").read_text(encoding="utf-8")
        values = (CHARTS / "database-roles/values.yaml").read_text(encoding="utf-8")
        self.assertIn("WHERE NOT EXISTS", job)
        self.assertIn("NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION", job)
        self.assertIn("ALTER DEFAULT PRIVILEGES", job)
        self.assertIn("existingSecret", values)
        self.assertNotIn("kind: Secret", job)

    def test_api_declares_native_capacitor_origins(self) -> None:
        values = (CHARTS / "api/values.yaml").read_text(encoding="utf-8")
        deployment = (CHARTS / "api/templates/deployment.yaml").read_text(encoding="utf-8")
        self.assertIn("capacitor://localhost", values)
        self.assertIn("http://localhost", values)
        self.assertIn("WEB_ORIGIN", deployment)



if __name__ == "__main__":
    unittest.main()
