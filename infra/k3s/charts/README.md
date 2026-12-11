# Tinesty K3s workload charts

These charts are intentionally independent releases:

- `postgres`: official PostgreSQL 16.16 image pinned by multi-architecture
  digest, one retained static claim, 50-connection ceiling, health checks, and
  bounded resources;
- `migrations`: explicit pre-API job using the API image's dedicated migration
  binary and refusing to render until backup verification is acknowledged; and
- `database-roles`: idempotent PostgreSQL bootstrap for a non-owner API role,
  including existing-object and owner-default privileges; and
- `api`: digest-only Tinesty API deployment, ClusterIP service, and HTTPS-only
  Traefik ingress. Automatic startup migration is disabled.

No chart creates a Secret or embeds a credential. Guarded tooling initializes
standard SecureString parameters without overwriting existing values; the node
then retrieves them through its instance role and synchronizes encrypted K3s
Secrets without returning values through SSM command history. Images are
supplied by immutable digest at deployment time.

The worker and ops releases are not represented by empty placeholder workloads:
the repository does not yet contain a worker executable, and backup/restore
tooling is the next bounded slice. This prevents a chart from claiming a
service exists before it can be tested.
