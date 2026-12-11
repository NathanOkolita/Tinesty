# Gate 2 AWS foundation mutation plan

Date: 2026-12-11

Status: **tooling implemented and locally tested; execution is not authorized**

## Exact resource boundary

The guarded Boto3 provisioner represents one test-only foundation in the
approved AWS account and `us-east-2`:

- one `10.10.0.0/16` VPC, two public and two reserved private subnets across
  `us-east-2a` and `us-east-2b`, one internet gateway, and one public route
  table;
- no NAT gateway and no load balancer;
- one security group with public TCP 443 as its only ingress rule;
- one termination-protected `m6g.large` Amazon Linux 2023 ARM64 instance in
  the active public subnet, administered only through SSM;
- one encrypted 30 GiB gp3 root volume deleted with the instance and one
  separately tagged encrypted 20 GiB gp3 data volume retained independently;
- one Elastic IPv4 address and one Route 53 A record for
  `test.app.littleoakmountain.com`;
- immutable, scan-on-push `tinesty/api` and `tinesty/worker` ECR repositories;
- one private SSE-S3 backup bucket with versioning disabled; and
- one EC2 role/profile with SSM core, repository-scoped ECR pull,
  `postgres/*`-scoped backup access, and ACME TXT-only Route 53 access.

The provisioner installs no K3s software and deploys no workload. Those remain
the separately reviewed K3s foundation gate.

## Safety and execution contract

`foundation.py` remains read-only. `provision.py plan` is also local-only and
does not instantiate AWS clients. `provision.py apply` repeats the live account,
region, DNS, AZ, instance-offering, AMI, and CIDR guardrails before its first
mutation. It refuses execution without the exact phrase containing the resource
name, 12-digit account ID, and reviewed monthly fixed-cost floor.

The provisioner is tag-discovered and idempotent. It fails closed on duplicated
or materially drifted managed resources. It has no destroy command. The data
volume, backup bucket, and container repositories are treated as persistent.

## Rollback order

Rollback is manual and requires a fresh inventory plus explicit approval:

1. stop workloads and produce/verify the final PostgreSQL backup;
2. remove the Route 53 A record;
3. disassociate and release the Elastic IPv4 address;
4. disable termination protection, terminate the instance, and verify the root
   volume was deleted;
5. retain the data volume by default; detach it if still attached;
6. remove only empty, explicitly approved ECR repositories and the backup
   bucket, otherwise retain them;
7. remove the instance profile/role and managed network resources in dependency
   order; and
8. confirm no `ManagedBy=tinesty-boto3` resource remains except approved
   persistent storage/artifacts.

There is deliberately no automated destructive rollback command.

## Cost and authorization

The last read-only price check estimated a fixed floor of approximately
**$63.86/month**, before small variable S3, ECR, Route 53, backup-transfer, and
internet-transfer charges. Prices and the empty-resource inventory must be
rechecked immediately before an approved apply. No resource or cost was created
by this checkpoint.
