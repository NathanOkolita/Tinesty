# Gate 2 workload packaging

Date: 2026-12-11

Status: **PostgreSQL, migration, and API packages locally verified; not deployed**

## Implemented

- PostgreSQL uses the current official `16.16-bookworm` multi-platform image,
  pinned to immutable index digest
  `sha256:cd0e9518bda5f2ea667ff84d22795d089720c883f288e215d97ce57437e8ef37`.
  The index includes ARM64 digest
  `sha256:a5891b08b971e6763d167887261f5586089a91ca57443437ba73cfbf72ac7776`.
- The PostgreSQL release binds the pre-created retained static volume, caps
  connections at 50, runs non-root with dropped capabilities, has readiness and
  liveness checks, and declares resource requests/limits.
- The API image now contains separate API and migration binaries. A PostgreSQL
  advisory lock serializes migrations. Existing local startup behavior remains
  the default, while the Kubernetes API explicitly disables auto-migration.
- The migration release is separate, digest-only, version-named, and refuses to
  render unless the operator explicitly confirms that a backup was verified.
- The API release is digest-only, non-root/read-only, resource bounded, probed,
  internal ClusterIP, and publicly routed only through Traefik HTTPS.
- Charts reference existing Secrets; they create or commit no secret material.
- The migrated Dockerfile license path was corrected to the retained SCOWL and
  WordNet notices.

## Evidence

- All Go tests and `go vet` pass, including new API configuration and migration
  command tests.
- All three charts pass Helm 4.3.3 lint and render with non-deployable test
  digests. The migration chart fails closed without `backupVerified=true`.
- The ARM64 API image builds successfully, runs as the existing unprivileged
  user, and contains both executables plus dictionary license notices.
- The dedicated ARM64 migration binary completed successfully and idempotently
  against disposable local PostgreSQL.
- The infrastructure suite now has 21 passing tests.

## Deferred by design

Separate database roles and runtime Secret creation belong to the Parameter
Store synchronization slice. The current source has no durable worker process,
so no misleading placeholder worker release was created. Backup CronJob,
restore verification, secret synchronization, ECR authentication, image publish,
and any remote deployment remain later gates. No AWS resource or cost changed.
