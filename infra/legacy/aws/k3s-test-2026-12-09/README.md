# Tinesty single-node K3s test environment

This directory contains an idempotent Python/Boto3 deployment tool for a
low-cost online test environment. It does not use Terraform and it does not
replace the production EKS direction. Running `apply` creates billable AWS
resources.

## Architecture

- One `t4g.medium` Amazon Linux 2023 ARM64 EC2 instance.
- One VPC, internet gateway, and public subnet; no NAT gateway.
- One Elastic IP so mobile clients have a stable DNS target.
- Public endpoint `test.app.littleoakmountain.com`.
- Inbound TCP 443 only. There is no inbound SSH, HTTP, PostgreSQL, Kubernetes
  API, or metrics access.
- Systems Manager Session Manager for administration.
- K3s with secrets encryption and bundled Traefik/ServiceLB.
- Encrypted gp3 root storage for the OS, images, and local K3s volumes.
- The root volume is retained if the protected instance is deliberately
  terminated, reducing the chance of an accidental database deletion.
- Two private ECR repositories with immutable tags and a 10-image retention
  policy.
- One private S3 PostgreSQL backup bucket using S3-managed encryption. Bucket
  versioning is disabled to minimize test-environment storage cost.

`t4g.medium` is the recommended minimum for K3s, PostgreSQL, the Go API, and the
static web server. Do not build containers or run a full observability stack on
the node. Resize to `t4g.large` if normal testing produces memory pressure.
The default `standard` CPU-credit mode prevents unexpected T4g surplus-credit
charges; sustained CPU pressure will throttle instead and is a signal to resize.

## Tool behavior

The tool uses the normal Boto3 credential chain and AWS caller identity. It
does not read, write, or accept AWS access keys. Resources have deterministic
names and `ManagedBy=tinesty-boto3` tags, allowing repeated runs to reuse them.
The checked example explicitly selects the local `LOM-temp` profile so the
deployment cannot silently fall back to another account. The profile name is
not a credential and may be replaced or set to `null` for a future CI role.

Available commands:

```text
python deploy.py preview --config config.json
python deploy.py status --config config.json
python deploy.py apply --config config.json --confirm
```

`preview` and `status` are read-only. `apply` requires `--confirm` because it
creates billable resources. A destroy command is intentionally not included
until resource retention and backup behavior have been reviewed.

## Before applying

1. Select the AWS region and AZ.
2. Confirm that `test.app.littleoakmountain.com` can receive an A record pointing
   to the new Elastic IP.
3. Confirm the globally unique backup bucket name. The deployment creates it
   with public access blocked, S3-managed encryption, and versioning disabled.
4. Review the read-only deployment preview and current AWS price estimate.
5. Copy `config.example.json` to the ignored `config.json` and replace its
   placeholders. Do not add credentials or secret values.
6. Install the pinned dependency in an isolated deployment environment:
   `python -m pip install -r requirements.txt`.

## TLS recommendation

Use Let's Encrypt through Traefik's ACME `TLS-ALPN-01` resolver. It validates
and renews through the already-open port 443, so it needs neither port 80 nor
DNS-provider credentials. Persist Traefik's ACME storage on the encrypted K3s
volume. The ACME registration email comes from `acme_email` in the deployment
configuration. A public hostname must resolve to the Elastic IP before
issuance.

AWS Certificate Manager exportable public certificates are another option, but
renewal still requires exporting each renewed certificate into a Kubernetes TLS
Secret. Without an ALB or CloudFront distribution, Traefik-managed Let's Encrypt
certificates are the simpler K3s integration.

## Deployment sequence after review

1. Run `preview` using the intended AWS identity and review the account/region.
2. Run `apply --confirm` only after the preview and cost are approved.
3. Start an SSM session and verify K3s health.
4. Confirm the deployment-created A record points the selected hostname at the
   Elastic IP.
5. Configure Traefik's persistent Let's Encrypt TLS-ALPN resolver on port 443.
6. Create PostgreSQL and API Kubernetes Secrets from Parameter Store
   SecureString values; never commit generated Secret manifests.
7. Configure renewable ECR pull authentication, build ARM64 images, push
   immutable tags, and deploy the K3s workload overlay.
8. Verify TLS, API health, database persistence, and public port exposure.
9. Install automated PostgreSQL-to-S3 backups and complete a restore test before
   storing important shared test data.

## Important limitation

This is stable test infrastructure, not highly available infrastructure. The
instance, K3s control plane, application, and database share one host and one
Availability Zone. Stop/start events retain the Elastic IP and EBS data, but a
host or AZ outage makes the service unavailable until recovery.
