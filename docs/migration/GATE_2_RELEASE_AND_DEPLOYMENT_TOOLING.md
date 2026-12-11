# Gate 2 release and deployment tooling

Date: 2026-12-11

Status: **Locally verified; no image published and no remote action run**

## Implemented

- `publish.py` creates a revision-bound, immutable Linux/ARM64 runtime release
  only from a clean committed worktree. The API image is pushed once and the
  exact digest is copied into the worker repository. Existing partial or
  mismatched releases are rejected rather than repaired implicitly.
- Docker authentication is isolated in a temporary `DOCKER_CONFIG` and removed
  after publication. No permanent registry credential is written to the
  repository or workstation configuration.
- The node-side ECR helper obtains a short-lived password through the instance
  role and refreshes encrypted `tinesty-ecr` pull Secrets in `tinesty-app` and
  `tinesty-ops` every six hours. No static AWS key is used by Kubernetes.
- API, migration, and worker charts explicitly reference the pull Secret and
  continue to require immutable image digests.
- `deploy.py` binds authorization to the account, full Git revision, and both
  image digests; requires a clean committed worktree; verifies both digests in
  ECR; targets exactly one tagged running instance through SSM; and refuses a
  concurrent deployment through a host lock.
- The remote release is ordered: base manifests, PostgreSQL readiness, verified
  backup, migrations, role bootstrap, atomic API rollout, public HTTPS health,
  then atomic worker rollout. Revision-scoped migration and role Jobs are
  recreated for an idempotent retry after failure. Helm `v4.3.3` is checksum
  pinned and the embedded command is capped at 20,000 bytes.

## Deliberate boundaries

Each mutation remains separately guarded: AWS foundation creation, K3s
bootstrap, runtime-parameter initialization, Secret sync, backup installation,
ECR-auth installation, image publication, and workload deployment. Checking in
these tools does not authorize any of them. The deployment orchestrator does
not provision infrastructure, initialize secrets, publish images, or perform a
database restore.

The single-node test environment cannot provide zero-downtime PostgreSQL or
node failure tolerance. Helm can roll application workloads back to prior
digests, but schema migrations remain forward-only; a verified retained backup
and the separately guarded restore procedure are the database recovery path.

## Evidence

- 43 Gate 2 infrastructure tests pass, including no-client plan paths,
  authorization failure, strict digest parsing, clean-worktree enforcement,
  command-size bounds, pinned Helm verification, ECR Secret renewal, and exact
  release ordering.
- All five workload charts pass Helm 4.3.3 lint.
- The rendered deployment command is 10,309 bytes with the current charts,
  below the conservative 20,000-byte limit.
- `ecr-auth.sh` passes Bash syntax validation and all local plan commands run
  without AWS API calls.

## Resource, cost, and rollback impact

No AWS API call, image push, SSM command, K3s change, deployment, device action,
resource, or cost occurred. The fixed remote estimate remains approximately
$63.86/month plus variable ECR storage, S3 backup storage, and data transfer.
Immutable digests and Helm release history support application rollback; backup
restore is intentionally manual and independently authorized.

## Gate boundary

Gate 2 local tooling is ready for remote acceptance. Proceeding now requires
either explicit authorization for the billable AWS execution sequence or
explicit approval to advance to Gate 3 identity/social work without remote
Gate 2 acceptance.
