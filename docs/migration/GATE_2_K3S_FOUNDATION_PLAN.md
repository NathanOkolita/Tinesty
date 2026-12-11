# Gate 2 K3s foundation plan

Date: 2026-12-11

Status: **bootstrap and base manifests implemented and locally verified; not executed**

## Implemented boundary

The K3s bootstrap is separate from AWS provisioning and can be dispatched only
through AWS Systems Manager after an exact account/version acknowledgement. It
repeats the read-only AWS guardrails, requires exactly one running managed node
and attached retained data volume, and exposes no SSH or Kubernetes API port.

K3s is pinned to `v1.37.3+k3s1`. The version is both the approved planning pin
and the current stable official release reviewed on 2026-12-11. The bootstrap
downloads the ARM64 binary and its official checksum from the versioned GitHub
release and verifies it before installation.

The script identifies the EBS volume by its exact AWS volume ID. It formats only
a blank device, rejects an unexpected filesystem, mounts by UUID at
`/var/lib/tinesty`, and creates distinct PostgreSQL and Traefik directories.
K3s starts with secret encryption, Traefik, CoreDNS, Metrics Server, ServiceLB,
Flannel, network policy, and SQLite. The unused local storage provisioner and
cloud controller are disabled.

Base manifests provide:

- restricted `tinesty-app`, `tinesty-data`, and `tinesty-ops` namespaces;
- a no-provisioner retained storage class and static PostgreSQL/Traefik local
  persistent volumes;
- default-deny namespace policies plus explicit DNS, app-to-PostgreSQL,
  ops-to-PostgreSQL, outbound HTTPS, and Traefik-to-API exceptions; and
- persistent Traefik ACME state with Route 53 DNS-01, public HTTPS only, JSON
  logs, and bounded resources.

No secret value is committed. No K3s command, SSM command, or AWS mutation ran.

## Evidence

- 16 infrastructure unit tests pass.
- Python and Bash syntax checks pass.
- The local-only bootstrap plan renders successfully.
- All four base YAML files parse as 16 Kubernetes resources using the existing
  locked `js-yaml` dependency.
- Official K3s server documentation confirms the selected configuration keys
  and packaged-component names; the official release page confirms the pinned
  stable version and embedded components.

## Remaining K3s/workload gate

Before remote execution, re-run AWS inventory/price validation and obtain the
separate billable-foundation authorization. Then apply the AWS foundation,
verify SSM, authorize K3s bootstrap, and validate node/component health.

No-cost work may continue with independent PostgreSQL, migration, API, worker,
and ops charts; Parameter Store synchronization; backup/restore; and local
render/schema tests. Actual remote bootstrap and workload deployment remain
separately gated.
