# Gate 2 PostgreSQL backup and restore

Date: 2026-12-11

Status: **Locally verified; not installed or remotely executed**

## Design

- A guarded SSM installer places a root-owned mode-0700 backup program and a
  systemd timer on the EC2 host.
- The timer runs daily at 2:00 AM `America/Denver`, with persistent catch-up and
  up to five minutes of jitter.
- The host streams a custom-format database dump and password-redacted globals
  from the PostgreSQL pod. It creates and verifies a SHA-256 manifest, uploads
  all three objects under `postgres/<UTC backup ID>/`, and confirms every S3
  object exists.
- The S3 lifecycle expires the `postgres/` prefix after seven days and aborts
  incomplete multipart uploads after one day.
- Restore accepts only a strict UTC backup ID and requires an exact
  account-and-backup-specific authorization phrase. It first creates a new
  verified backup, downloads and checks the selected backup, scales the API to
  zero, waits for its pods to leave, and performs a clean single-transaction
  restore. The API deliberately remains stopped for operator validation.

## Why backup runs on the host

The approved instance enforces IMDSv2 with hop limit 1. That prevents pods from
using the EC2 instance role and protects node credentials from workloads. S3
upload/download therefore runs on the host through its least-privilege role;
database bytes are streamed to or from K3s. No permanent AWS key is introduced,
and IMDS isolation is not weakened.

## Evidence

- 33 Gate 2 infrastructure tests pass.
- Backup, restore, and runtime synchronization scripts pass `bash -n`.
- Install and restore plans run locally without constructing AWS clients.
- Invalid backup IDs and incorrect authorization phrases fail before any
  client or remote command is created.
- A disposable PostgreSQL 16.16 rehearsal created a table/value, produced the
  custom dump, password-redacted globals, and SHA-256 manifest, deleted the
  table, verified the manifest, restored in one transaction, and recovered the
  exact value. The disposable container was removed.
- An initial in-pod AWS CLI design was rejected during review because it would
  not work with hop limit 1. No weakening of IMDS or network policy was made.

## Operations and rollback

- Installation and restore remain separate exact-authorization operations.
- Restore is intentionally service-affecting and leaves the API at zero
  replicas. API validation, migrations if required, role reconciliation, and
  an explicit rollout are required before service resumes.
- The backup installer is idempotent. Before remote installation, rollback is
  `git revert`. After installation, disabling the timer is reversible; deleting
  retained S3 data is never automatic except for the approved lifecycle.
- RPO remains 24 hours and the recovery target remains two hours, subject to a
  future live rehearsal after infrastructure authorization.

## Resource and cost impact

No AWS call, SSM command, timer installation, S3 object, K3s mutation, device
action, or cost occurred. The design uses the already approved bucket and node
role; small S3 storage/request charges remain variable and the fixed estimate
remains approximately $63.86/month. Current pricing must be rechecked before
remote apply.

## Next no-cost work

Implement the real durable PostgreSQL outbox and worker executable before
creating a worker Helm release. Then add ECR publish/authentication and a
deployment orchestrator that enforces the documented install order. All remote
execution remains separately gated.
