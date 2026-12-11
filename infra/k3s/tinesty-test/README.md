# Tinesty single-node K3s foundation

This directory defines the separately gated K3s foundation for the Tinesty AWS
test environment. Nothing here creates AWS resources. The bootstrap may run
only after the AWS foundation exists and the owner separately authorizes the
exact account and K3s version printed by the local plan.

## Local plan

```text
/opt/tinesty-infra/bin/python infra/k3s/tinesty-test/bootstrap.py plan \
  --config infra/aws/tinesty-test/config.json
```

The plan does not instantiate AWS clients. `apply` uses SSM Run Command; it
does not require SSH or expose the Kubernetes API. It repeats the AWS foundation
guardrails, discovers exactly one tagged running node and retained data volume,
and fails closed on any mismatch.

## Bootstrap boundary

- K3s `v1.37.3+k3s1`, matching the approved source plan and verified official
  stable release.
- ARM64 binary and official release checksum fetched over HTTPS; the checksum is
  verified before installation.
- Only the exact tagged retained EBS volume is formatted, and only if blank. An
  unexpected filesystem is rejected.
- `/var/lib/tinesty` is mounted by UUID with `nofail`; PostgreSQL and Traefik
  receive separate directories.
- Kubernetes secret encryption is enabled from first start.
- Traefik, CoreDNS, Metrics Server, ServiceLB, Flannel, the network-policy
  controller, and the SQLite control-plane datastore stay enabled.
- The unused local storage provisioner and cloud controller are disabled.

## Base manifests

The `base` directory creates restricted `tinesty-app`, `tinesty-data`, and
`tinesty-ops` namespaces; default-deny network policies with narrow DNS,
PostgreSQL, HTTPS, and Traefik-to-API exceptions; retained static local volumes;
and a persistent Route 53 DNS-01 Traefik configuration. It exposes HTTPS only.

These manifests contain no Kubernetes Secret values. SSM Parameter Store secret
synchronization, PostgreSQL/API/worker/ops releases, migrations, backups, and
restore acceptance are later workload/ops gates.
