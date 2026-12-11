# Tinesty AWS test foundation — read-only Gate 2

This directory is the authoritative start of Gate 2. It supersedes the
historical scaffold under `infra/legacy/` and implements only account, region,
DNS, CIDR, availability, resource-status, and architecture preview checks.

There is deliberately no `apply`, mutation, or destroy command. Running this
checkpoint cannot provision billable infrastructure.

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

Adding mutation tooling, creating resources, or incurring cost requires the
next explicit infrastructure approval.
