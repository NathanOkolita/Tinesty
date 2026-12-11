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

The worker release is not represented by an empty placeholder workload: the
repository does not yet contain a worker executable. This prevents a chart
from claiming a service exists before it can be tested.

Backup and restore intentionally run on the EC2 host through separately
guarded SSM tooling. K3s pods cannot reach IMDS because the approved instance
uses hop limit 1, while the host can use its scoped instance role without a
permanent AWS key.
