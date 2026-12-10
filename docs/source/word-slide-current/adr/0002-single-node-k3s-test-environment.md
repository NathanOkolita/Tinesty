# ADR 0002: Single-node K3s environment for online testing

## Status

Proposed on 2026-12-09. The infrastructure may be reviewed and validated before
this ADR is accepted or any AWS resources are provisioned.

## Context

Tinesty needs a stable, low-cost environment for online multiplayer testing.
The current local containers do not provide a durable endpoint for mobile
devices and remote testers. The accepted production direction remains Amazon
EKS on Graviton workers, but EKS control-plane and multi-node costs are not
justified for this development stage.

The test environment must run the static web client, Go API, and PostgreSQL. It
must not require a NAT gateway or load balancer, and administration must use
AWS Systems Manager rather than public SSH.

## Proposed decision

Use one ARM64 `t4g.medium` EC2 instance running K3s in one public subnet. Give
the instance a stable Elastic IP and an IAM instance profile. Permit only
inbound TCP 443 from the internet. Do not permit inbound SSH, HTTP, PostgreSQL,
the Kubernetes API, or the metrics port.

Use K3s's bundled Traefik and ServiceLB to bind HTTPS directly to the node.
Use `test.app.littleoakmountain.com` as the public test hostname and route
`/api` to the API while routing `/` to the web client. Obtain and renew TLS
through Traefik and Let's Encrypt using
TLS-ALPN-01. This challenge uses the already-open port 443 and requires no
DNS-provider credential. Persist Traefik's ACME storage on encrypted local
storage.

Create a dedicated private S3 bucket for PostgreSQL backups. Use S3-managed
encryption, block all public access, and leave object versioning disabled to
control test-environment storage cost. Restrict the node role to the
`postgres/` object prefix.

Run PostgreSQL in K3s with local persistent storage on encrypted gp3 EBS. This
environment is explicitly single-node and single-AZ: it is stable but not
highly available. Before retaining important shared test data, add automated
encrypted PostgreSQL backups to S3 and test a restore.

Build ARM64 application images outside the instance, store them in private
Amazon ECR repositories, and let the instance role pull them. Do not build
application images or run CI workloads on this host.

Store deploy-time secrets in Systems Manager Parameter Store SecureString and
materialize Kubernetes Secrets during deployment. Enable K3s secrets
encryption. Do not place secret values in deployment configuration, user data,
container images, or the repository.

Manage AWS resources with the repository's Python/Boto3 deployment tool. The
tool discovers resources by stable names and tags and must be safe to run
repeatedly. Do not introduce Terraform for this environment.

## Consequences

- The fixed baseline is one EC2 instance, one public IPv4 address, EBS, DNS,
  image storage, and backup storage; there is no EKS, NAT gateway, or load
  balancer charge.
- A host failure or Availability Zone outage takes down the entire test system.
- Operating-system patches, K3s upgrades, PostgreSQL maintenance, backups, and
  restore testing remain our responsibility.
- Vertical growth is simple through an EC2 resize. Horizontal application or
  database scaling is intentionally deferred to the production architecture.
- The Boto3 code in `infra/aws/k3s-test` describes only the test environment and
  does not replace the production EKS direction in `docs/TINESTY.md`.

## Acceptance gates

- Confirm AWS region and Availability Zone.
- Confirm the test hostname and DNS provider.
- Review the deployment preview and expected monthly cost.
- Install and verify TLS-ALPN-01 certificate automation and persistent ACME
  storage.
- Implement and restore-test PostgreSQL backups.
- Verify SSM access before confirming that no SSH ingress exists.
- Verify that only TCP 443 is publicly reachable.
