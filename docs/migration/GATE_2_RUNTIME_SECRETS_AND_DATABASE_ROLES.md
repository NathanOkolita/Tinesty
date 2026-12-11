# Gate 2 runtime Secrets and database roles

Date: 2026-12-11

Status: **Locally verified; no parameter, Secret, workload, or AWS resource created**

## Implemented

- The node role can decrypt only standard SSM parameters below
  `/tinesty/test/*`; it receives no write permission and no broad SSM access.
- A guarded initializer defines eight SecureString parameters for the PostgreSQL
  owner, API and worker roles, database, and API identity secret. Existing values are
  preserved, values are generated locally with a cryptographic generator, and
  neither plans nor results print them.
- A separately guarded SSM synchronization command contains parameter names
  only. The managed node retrieves values using its instance role, validates a
  deliberately restricted character set, and applies five K3s Secrets from
  mode-0600 temporary files. K3s secret encryption remains mandatory.
- PostgreSQL startup retains the owner credential. Migrations run as that
  owner, while the API and worker receive separate non-superuser roles with no
  database or role creation capability. An idempotent Job grants the API
  existing/future access and the worker only outbox read/update access.
- Native Capacitor origins are explicit in the API release rather than relying
  on the local-browser default.
- The bootstrap installs Amazon Linux's AWS CLI v2 package for node-side SSM
  retrieval.
- Live validation now recognizes exactly one expected managed VPC after
  provisioning while continuing to reject managed drift, duplicates, and
  overlapping external networks. This removes a pre-deployment deadlock in the
  K3s and Secret gates.

## Intended order

1. Provision the separately authorized AWS foundation.
2. Bootstrap K3s through its separately authorized SSM command.
3. Initialize the guarded SecureString parameters.
4. Synchronize parameters into encrypted K3s Secrets.
5. Install PostgreSQL and wait for readiness.
6. Verify a current backup and run the migration Job as the owner.
7. Run the database-role bootstrap Job, then deploy the API and worker.

Steps 1–7 remain remote actions and were not performed by this checkpoint.

## Evidence

- 28 Gate 2 infrastructure tests pass.
- Both shell programs pass `bash -n`.
- Both local plan commands run without constructing AWS clients.
- The database-role chart passes Helm 4.3.3 lint and renders with the pinned
  PostgreSQL 16.16 digest.
- The exact role-bootstrap SQL ran against disposable PostgreSQL 16.16. A
  password-authenticated `tinesty_api` role was verified as non-superuser,
  without `CREATEDB` or `CREATEROLE`, and successfully inserted through an
  owner-created identity column using default table and sequence privileges.
  The disposable container was removed.

## Security and rollback

- No secret value is stored in Git, Helm values, SSM command input/output, or
  this document. Parameter plans expose names only.
- Runtime sync is idempotent. Re-running it updates Kubernetes Secrets from the
  current parameters; workloads still require an explicit rollout to consume
  changed values.
- Parameter initialization never overwrites an existing value. Rotation is a
  later explicit operational procedure, not an accidental side effect.
- Before deployment, rollback is `git revert` of this checkpoint. After a
  future deployment, roll back workloads first; retained PostgreSQL data and
  SSM parameters must not be deleted automatically.

## Resource and cost impact

No AWS API mutation, K3s command, image push, deployment, or device action ran.
The fixed monthly estimate remains approximately $63.86 plus variable usage.
Standard-tier Parameter Store values add no planned fixed service charge under
this design, but current AWS pricing must be rechecked before remote apply.

## Next no-cost work

Implement and locally verify the approved daily PostgreSQL backup and manual
restore tooling, including retention, manifest/checksum validation, and a
restore rehearsal against disposable storage. ECR publish/authentication and
all remote compatibility checks remain separately gated.
