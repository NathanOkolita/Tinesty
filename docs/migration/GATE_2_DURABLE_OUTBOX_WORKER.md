# Gate 2 durable outbox worker

Date: 2026-12-11

Status: **Locally verified; not published or deployed**

## Implemented

- A PostgreSQL `OutboxEvent` migration stores JSON payloads, availability,
  attempts, leases, delivery, terminal failure, and bounded error text. A
  partial ready index supports the worker query and an insert trigger emits a
  `tinesty_outbox` notification.
- Claims use a transaction with `FOR UPDATE SKIP LOCKED`, a five-minute stale
  lease recovery window, and a stable worker identifier.
- Failed delivery uses exponential retry capped below fifteen minutes and moves
  an event to terminal failure after eight attempts. Successful delivery clears
  its lease and records one durable completion timestamp.
- The worker drains available work, listens for PostgreSQL notifications, and
  performs a five-minute safety scan after missed/reconnected notifications.
- The pool is capped at four connections plus one dedicated listener, matching
  the approved five-connection worker budget.
- Worker credentials are separate from owner and API credentials. The role is
  non-superuser, cannot create databases or roles, and receives only
  `SELECT, UPDATE` on the outbox table plus connect/schema usage.
- The runtime image now includes a real worker binary and the independent
  digest-only worker chart runs it as non-root with a read-only filesystem and
  bounded resources.

## Delivery scope

`system.probe` is the only current handler and exists for deterministic
acceptance. Unsupported topics retry and then become terminal failures rather
than being silently discarded. FCM/APNs adapters, device-token storage, and
notification-producing transactions remain Gate 3 work; this checkpoint does
not claim push delivery exists.

## Evidence

- All Go tests and `go vet` pass, including retry-bound tests.
- 34 Gate 2 infrastructure tests pass.
- All five workload charts pass Helm 4.3.3 lint.
- The ARM64 runtime image builds and contains API, migration, and worker
  binaries.
- End-to-end disposable PostgreSQL 16.16 tests ran embedded migrations,
  inserted `system.probe` events, launched the built ARM64 worker, logged the
  probes, and verified `deliveredAt` with exactly one attempt. The final proof
  used only the restricted worker role (`CONNECT`, schema usage, and outbox
  `SELECT, UPDATE`). All disposable containers were removed.

## Deployment order and rollback

For a new environment: PostgreSQL, verified backup, migrations, database roles,
then API and worker. Role bootstrap follows migrations because the worker gets
table-specific privileges. Deployments remain independently rollbackable by
digest. Database migration is forward-only; retained backup/restore is the
recovery path and destructive schema reversal requires separate approval.

## Resource and cost impact

No image was pushed, no Secret or AWS resource was created, no remote command
or deployment ran, and no device was needed. Local Docker images are disposable.
The fixed remote estimate remains approximately $63.86/month plus variable
usage.

## Next no-cost work

Add guarded ECR authentication/publish and a local deployment-plan orchestrator
that enforces digest pinning, backup-before-migration, release order, readiness,
and rollback evidence. Actual publish/deploy and all AWS costs remain separately
authorized actions.
