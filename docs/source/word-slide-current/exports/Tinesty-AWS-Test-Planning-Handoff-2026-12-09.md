# Tinesty AWS Test Environment - Planning Handoff

Prepared: December 9, 2026

## Purpose

This document transfers the current Tinesty online-test-environment planning
into a new ChatGPT conversation. It records accepted decisions, verified AWS
account facts, the current implementation scaffold, costs, safety boundaries,
and the work still requiring review.

The environment is intended for stable online testing of the Tinesty platform
and its games. It is not the production architecture. The longer-term
production direction remains Amazon EKS on Graviton workers.

## Product context

Tinesty is a multi-game tabletop platform published by Little Oak Mountain
LLC. It supports offline play and is being expanded toward remote,
asynchronous multiplayer. Shared capabilities include accounts, friends,
invitations, persistent matches, turn history, push notifications,
leaderboards, achievements, server-authoritative validation, versioned rules,
and configurable house rules.

The current app includes or is developing Word Slide, Investment Tinesty,
Busted, and Transport Tinesty. Preserve existing functionality and use the
repository's modular Go API and static Next.js/Capacitor client.

## Accepted infrastructure decisions

- AWS region: `us-east-2`.
- Initial Availability Zone: `us-east-2a`.
- Local AWS CLI profile for deployment: `LOM-temp`.
- Verified AWS account: `777158003821`.
- Public hostname: `test.app.littleoakmountain.com`.
- Authoritative Route 53 public hosted zone:
  `app.littleoakmountain.com` (`Z04634033PRLN699PKS1M`).
- The exact test hostname currently has no DNS record.
- Compute: one ARM64 `t4g.medium` EC2 instance using standard CPU credits.
- Operating system: Amazon Linux 2023 ARM64.
- Orchestrator: single-node K3s, pinned to `v1.37.3+k3s1` in the current
  scaffold.
- Workloads: static web client, Go API, and PostgreSQL on the same node.
- Storage: encrypted 40 GiB gp3 root volume, retained if the protected
  instance is deliberately terminated.
- Networking: dedicated `10.42.0.0/24` VPC and `10.42.0.0/26` public subnet.
- The CIDR does not overlap the currently discovered Ohio VPCs.
- Stable address: one Elastic IPv4 address.
- Public ingress: TCP 443 only.
- Do not expose SSH, HTTP, PostgreSQL, the Kubernetes API, or metrics.
- Administration: AWS Systems Manager Session Manager.
- No load balancer and no NAT gateway.
- Ingress: K3s bundled Traefik and ServiceLB.
- TLS: Let's Encrypt ACME TLS-ALPN-01 over port 443.
- ACME contact: `admin@littleoakmountain.com`.
- Container registry: private `tinesty/api` and `tinesty/web` ECR
  repositories, immutable tags, scanning on push, latest 10 images retained.
- PostgreSQL backup bucket:
  `tinesty-test-backups-777158003821-us-east-2`.
- Backup bucket requirements: private, all public access blocked, S3-managed
  encryption, no object versioning, and node access restricted to the
  `postgres/` prefix.
- Infrastructure must be deployed and configured with Python and Boto3, not
  Terraform.

## Verified AWS state

Read-only AWS CLI discovery using `LOM-temp` found:

- Caller ARN: `arn:aws:iam::777158003821:user/temp_admin`.
- Available AZs: `us-east-2a`, `us-east-2b`, and `us-east-2c`.
- No VPCs or EC2 instances tagged `ManagedBy=tinesty-boto3`.
- No ECR repositories named under `tinesty/`.
- No existing S3 bucket with `tinesty` or `word-shuffle` in its name.
- The only existing Ohio VPC is the default `172.31.0.0/16` VPC.
- The planned `10.42.0.0/24` VPC does not overlap it.

No AWS resources have been created or changed during planning.

## Current cost estimate

The verified Ohio on-demand Linux price for `t4g.medium` is $0.0336/hour.
Using 730 hours per month:

- EC2: approximately $24.53/month.
- Public IPv4: approximately $3.65/month.
- 40 GiB gp3: approximately $3.20/month.
- Existing Route 53 hosted zone: $0 incremental fixed zone charge for this
  environment.
- Fixed baseline: approximately $31.38/month.

S3 storage and requests, ECR storage, DNS queries, and data transfer remain
usage based. They should initially be small but must be monitored.

## Current deployment scaffold

The repository contains an idempotent Boto3 tool under
`infra/aws/k3s-test/`. It supports:

- `preview`: read-only account and resource plan.
- `status`: read-only discovery of managed resources.
- `apply --confirm`: creates billable resources.

The tool uses deterministic names and `ManagedBy=tinesty-boto3` tags. It does
not accept or store AWS access keys. The example configuration explicitly
selects `LOM-temp` so deployment cannot silently fall back to another local
account.

The current `apply` path is intended to create the S3 backup bucket, network,
security group, IAM role and instance profile, ECR repositories, EC2 instance,
Elastic IP, DNS record, and base K3s installation. It has not been run.

The tool intentionally has no destroy command yet. Data retention and recovery
behavior must be reviewed before one is added.

## Updated implementation plan

### Phase 1 - Review and preview

1. Review the Boto3 code and example configuration.
2. Create ignored local `config.json` from the sanitized example.
3. Install the pinned Boto3 dependency in an isolated environment.
4. Run the read-only preview using `LOM-temp`.
5. Reconfirm account, region, AZ, hostname, CIDRs, public ports, bucket name,
   monthly estimate, and planned resources.

### Phase 2 - AWS foundation

Run `apply --confirm` only after explicit approval. Create the dedicated VPC,
subnet, route, security group, IAM resources, ECR repositories, private backup
bucket, EC2 instance, Elastic IP, DNS record, and base K3s installation.

Immediately verify:

- SSM access works.
- IMDSv2 is required.
- Termination protection is enabled.
- Root storage is encrypted.
- Only port 443 is publicly reachable.
- PostgreSQL and the K3s API are not public.

### Phase 3 - TLS and ingress

1. Configure persistent Traefik ACME storage.
2. Configure the TLS-ALPN-01 certificate resolver with the accepted email.
3. Issue a certificate for `test.app.littleoakmountain.com`.
4. Route `/api` to the Go API and `/` to the web client.
5. Verify renewal configuration and restart persistence.

### Phase 4 - Application workloads

1. Build ARM64 images outside the EC2 instance.
2. Push immutable image tags to ECR.
3. Deploy PostgreSQL with local persistent storage.
4. Store credentials in SSM Parameter Store SecureString values.
5. Materialize Kubernetes Secrets at deployment time; never commit them.
6. Deploy the Go API and web client.
7. Run database migrations as controlled deployment jobs.
8. Configure health and readiness probes and resource requests/limits.

### Phase 5 - Backups and recovery

1. Add a Kubernetes CronJob that produces PostgreSQL backups.
2. Upload backups only to the S3 `postgres/` prefix.
3. Add a lifecycle rule so unversioned backup objects do not accumulate
   indefinitely.
4. Recommended starting policy: retain 14 daily backups.
5. Perform and document a complete restore test before relying on the
   environment for important shared data.

### Phase 6 - End-to-end testing

1. Verify HTTPS, API health, migrations, and database persistence.
2. Verify telemetry and useful operational logs.
3. Point Android and iPad builds at the HTTPS endpoint.
4. Rebuild and install both clients.
5. Test accounts, asynchronous matches, invitations, challenges, posting,
   reconnect behavior, and server-authoritative validation.
6. Begin Transport Tinesty online integration after shared services are
   stable.

### Phase 7 - Operations

Document and test start, stop, patch, K3s upgrade, application rollout,
rollback, backup, and restore procedures. Monitor disk, memory, PostgreSQL,
certificate renewal, backup success, and public exposure. Resize to
`t4g.large` if normal testing consistently exhausts memory.

## Important limitations

- This environment is deliberately single-node and single-AZ.
- An instance, host, or AZ outage takes down the whole service.
- PostgreSQL and K3s share the same host and EBS volume.
- OS patching, K3s upgrades, PostgreSQL maintenance, backups, and recovery are
  the owner's responsibility.
- It is a test architecture and does not replace the planned production EKS
  design.

## Remaining planning decisions

1. Approve or revise the recommended 14-day backup retention period.
2. Decide whether the test instance should run continuously or follow a manual
   stop schedule when remote testing is inactive.
3. Review rollback behavior for failed application deployments.
4. Decide the minimum monitoring and alerting needed without introducing a
   costly observability stack.
5. Define when the environment contains important enough data to require a
   second backup copy or more durable database architecture.

## Safety boundary for the next conversation

The next ChatGPT conversation should begin with planning and review. It must
not provision AWS resources until the user explicitly approves the read-only
preview and authorizes the billable `apply --confirm` operation. It must not
place credentials, tokens, `.env` files, OAuth secrets, database passwords, or
Kubernetes Secret values in repository files or chat exports.

## Suggested opening prompt for ChatGPT

> Review this bundle as the current Tinesty AWS test-environment plan. Start
> with the handoff document, product context, ADR, and Boto3 scaffold. Identify
> security, reliability, cost, and deployment gaps. Preserve the accepted
> decisions unless you clearly propose a revision. Do not create AWS resources
> until I explicitly approve the read-only preview and the billable apply step.

