# Tinesty AWS test foundation — Gate 2

This directory is the authoritative start of Gate 2. It supersedes the
historical scaffold under `infra/legacy/` and implements only account, region,
DNS, CIDR, availability, resource-status, and architecture preview checks.

`foundation.py` remains the read-only inspector. The separately guarded
`provision.py` now describes and can idempotently create the approved resource
boundary, but its execution is not authorized by its presence in Git. There is
deliberately no destroy command.

## Run in the devcontainer

Create an ignored `config.json` from `config.example.json`, then set the
expected account ID and globally unique backup-bucket name. Boto3 is pinned in
the devcontainer image; invoke its isolated interpreter directly:

```text
/opt/tinesty-infra/bin/python infra/aws/tinesty-test/foundation.py preview \
  --config infra/aws/tinesty-test/config.json
```

Available commands are `validate`, `status`, and `preview`; all are read-only.
The profile is explicit so the tool cannot silently fall back to a different
AWS account. The expected account, fixed `us-east-2` region, approved CIDRs,
`m6g.large`, and volume sizes are hard validation boundaries.

Review the exact local-only mutation plan without contacting AWS:

```text
/opt/tinesty-infra/bin/python infra/aws/tinesty-test/provision.py plan \
  --config infra/aws/tinesty-test/config.json
```

The `apply` command requires a separately approved, exact account-and-cost
authorization phrase printed by `plan`. Do not execute it merely because the
tool exists. See `docs/migration/GATE_2_AWS_MUTATION_PLAN.md` for the resource,
IAM, rollback, cost, and authorization boundary.

After the foundation, K3s, runtime parameters, database operations, and ECR
credential refresh have each been separately installed, an immutable ARM64
runtime image can be planned with:

```text
/opt/tinesty-infra/bin/python infra/aws/tinesty-test/publish.py plan \
  --config infra/aws/tinesty-test/config.json
```

Publication requires the exact phrase printed by the plan and a clean committed
worktree. It builds one revision-tagged runtime image, pushes it to `tinesty/api`,
then copies the same digest to `tinesty/worker`. Partial or digest-mismatched
releases fail closed. Publication is an AWS mutation and is not authorized by
the script being checked in.

## Planned architecture represented by the preview

- VPC `10.10.0.0/16`, with two public and two reserved private subnets across
  two AZs.
- One active `m6g.large` Amazon Linux 2023 ARM64 node in a public subnet.
- Public TCP 443 only; SSM administration; no SSH, NAT gateway, or load
  balancer.
- One encrypted 30 GiB gp3 root volume deleted with the instance and one
  encrypted 20 GiB gp3 data volume retained independently.
- One Elastic IPv4 address and `test.app.littleoakmountain.com`.
- Traefik ACME DNS-01 using a future least-privilege Route 53 role.
- Immutable `tinesty/api` and `tinesty/worker` ECR repositories.
- Private SSE-S3 backup bucket with public access blocked and versioning off.

Creating resources or incurring cost requires explicit infrastructure approval.
