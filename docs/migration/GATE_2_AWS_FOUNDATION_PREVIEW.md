# Gate 2 AWS foundation read-only preview

Date: 2026-12-11

Branch: `codex/migrate-word-slide-baseline`

Result: **Read-only preview implemented and live-verified; provisioning not authorized or available**

## Superseded legacy scaffold

The December 9 script under `infra/legacy/` was not run or modified. It
conflicts with the approved architecture on CIDRs, subnet count, instance type,
EBS lifecycle, ECR repositories, TLS validation, and K3s responsibility.

The new authoritative entry point is
`infra/aws/tinesty-test/foundation.py`. It exposes only `validate`, `status`,
and `preview`. It contains no apply/create/update/delete path.

## Live validation

Using the explicit `LOM-temp` profile:

- caller account matched the private expected-account guardrail;
- region was fixed to `us-east-2`;
- the public `app.littleoakmountain.com` hosted zone contains
  `test.app.littleoakmountain.com`;
- `us-east-2a` and `us-east-2b` are available;
- `m6g.large` is offered in the active AZ;
- the current Amazon Linux 2023 ARM64 SSM parameter resolved;
- `10.10.0.0/16` has no overlap with an existing VPC; and
- no Tinesty-managed VPC, instance, Elastic IPv4 address, ECR repository, or
  backup bucket currently exists.

No mutation API was called and no resource was created.

## Planned fixed-cost floor

AWS Price List API values queried on 2026-12-11:

- `m6g.large` Linux on-demand in Ohio: $0.077/hour, approximately $56.21 for
  730 hours;
- 50 GiB total single-AZ gp3 storage: $0.08/GB-month, approximately $4.00; and
- one in-use public IPv4 address: $0.005/hour, approximately $3.65 for 730
  hours.

Estimated fixed floor: **$63.86/month** before small variable S3, ECR, Route 53
query, backup-transfer, and internet data-transfer charges. There is no NAT
gateway or load balancer. Recheck prices immediately before provisioning.

## Tooling and verification

- The devcontainer image now caches Python venv support and Boto3 1.35.99;
  normal web dependency/build caches remain unchanged.
- Five infrastructure unit tests verify approved boundaries, CIDR overlap
  rejection, and absence of a mutation command.
- The live Boto3 preview passed.
- All 96 TypeScript tests, lint, and the 14-route production build pass.

## Next infrastructure gate

Before any billable action, review and separately authorize mutation tooling,
the exact resource list, current cost estimate, IAM policies, rollback, and
data-volume protection. This checkpoint deliberately cannot provision.
