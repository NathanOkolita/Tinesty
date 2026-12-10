# Legacy infrastructure — do not deploy

This directory preserves superseded Word Slide infrastructure only as migration
provenance. It is not an active Tinesty deployment design and must not be
applied to any AWS account or Kubernetes cluster.

The current infrastructure authority is `docs/INFRASTRUCTURE_SPECIFICATION.md`
and decisions INF-001–029. Those later decisions conflict with assumptions in
these historical files, including topology, hosted-web scope, migration
execution, and cost model.

Contents:

- `aws/k3s-test-2026-12-09/`: historical boto3 single-node test scaffold.
- `k8s-word-slide/`: historical Word Slide Kubernetes manifests.

Keeping these files under `infra/legacy` preserves evidence without making
them appear executable in the active infrastructure path.
