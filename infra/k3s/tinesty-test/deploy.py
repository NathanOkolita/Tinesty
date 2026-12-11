#!/usr/bin/env python3
"""Plan or deploy digest-pinned Tinesty workloads through guarded SSM."""

from __future__ import annotations

import argparse
import base64
import importlib.util
import io
import json
import os
import re
import subprocess
import sys
import tarfile
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError, WaiterError


HERE = Path(__file__).resolve().parent
REPOSITORY_ROOT = HERE.parents[2]
FOUNDATION_PATH = REPOSITORY_ROOT / "infra/aws/tinesty-test/foundation.py"
HELM_VERSION = "v4.3.3"
HELM_ARM64_SHA256 = "4df87b2eb63600185b960efb3eb16524e4cc50a0165555943639fae4ca462637"
MAX_SSM_SCRIPT_BYTES = 20_000


def load_foundation():
    spec = importlib.util.spec_from_file_location("tinesty_deploy_foundation", FOUNDATION_PATH)
    if not spec or not spec.loader:
        raise RuntimeError("unable to load the AWS foundation module")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


foundation = load_foundation()


def git_revision() -> str:
    return subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=REPOSITORY_ROOT,
        check=True,
        text=True,
        capture_output=True,
    ).stdout.strip()


def require_clean_worktree() -> None:
    status = subprocess.run(
        ["git", "status", "--porcelain"],
        cwd=REPOSITORY_ROOT,
        check=True,
        text=True,
        capture_output=True,
    ).stdout
    if status:
        raise ValueError("deployment requires a clean committed worktree")


def require_digest(value: str) -> str:
    if not re.fullmatch(r"sha256:[0-9a-f]{64}", value):
        raise ValueError("image digest must be sha256 followed by 64 lowercase hex characters")
    return value


def authorization_phrase(config, revision: str, api_digest: str, worker_digest: str) -> str:
    return (
        f"DEPLOY {config.name} BUILD {revision[:12]} "
        f"API {api_digest[7:19]} WORKER {worker_digest[7:19]} "
        f"IN {config.expected_account_id}"
    )


def bundle() -> str:
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w:gz", format=tarfile.PAX_FORMAT) as archive:
        for source, destination in (
            (REPOSITORY_ROOT / "infra/k3s/tinesty-test/base", "base"),
            (REPOSITORY_ROOT / "infra/k3s/charts", "charts"),
        ):
            for path in sorted(source.rglob("*")):
                if path.is_file():
                    info = archive.gettarinfo(str(path), arcname=str(Path(destination) / path.relative_to(source)))
                    info.uid = 0
                    info.gid = 0
                    info.uname = "root"
                    info.gname = "root"
                    info.mtime = 0
                    with path.open("rb") as handle:
                        archive.addfile(info, handle)
    return base64.b64encode(buffer.getvalue()).decode("ascii")


def render_script(config, revision: str, api_digest: str, worker_digest: str) -> str:
    api_digest = require_digest(api_digest)
    worker_digest = require_digest(worker_digest)
    release_id = revision[:12]
    registry = f"{config.expected_account_id}.dkr.ecr.{config.region}.amazonaws.com"
    archive = bundle()
    script = f"""set -euo pipefail
exec 9>/var/lock/tinesty-deploy.lock
flock -n 9 || {{ echo "Another Tinesty deployment is already running" >&2; exit 1; }}
HELM_VERSION={HELM_VERSION}
HELM_SHA256={HELM_ARM64_SHA256}
temporary_directory="$(mktemp -d)"
trap 'rm -rf "$temporary_directory"' EXIT
printf '%s' '{archive}' | base64 --decode > "$temporary_directory/release.tar.gz"
tar -xzf "$temporary_directory/release.tar.gz" -C "$temporary_directory" --no-same-owner
if ! command -v helm >/dev/null || [[ "$(helm version --template '{{{{.Version}}}}')" != "$HELM_VERSION" ]]; then
  curl --fail --silent --show-error --location \
    "https://get.helm.sh/helm-${{HELM_VERSION}}-linux-arm64.tar.gz" \
    -o "$temporary_directory/helm.tar.gz"
  printf '%s  %s\n' "$HELM_SHA256" "$temporary_directory/helm.tar.gz" | sha256sum --check --strict -
  tar -xzf "$temporary_directory/helm.tar.gz" -C "$temporary_directory"
  install -m 0755 "$temporary_directory/linux-arm64/helm" /usr/local/bin/helm
fi
KUBECTL="/usr/local/bin/k3s kubectl"
$KUBECTL apply -f "$temporary_directory/base"
$KUBECTL get secret tinesty-ecr -n tinesty-app >/dev/null
$KUBECTL get secret tinesty-ecr -n tinesty-ops >/dev/null
test -x /usr/local/sbin/tinesty-postgres-backup
helm upgrade --install tinesty-postgres "$temporary_directory/charts/postgres" \
  --namespace tinesty-data --wait --timeout 10m
$KUBECTL rollout status statefulset/tinesty-postgres -n tinesty-data --timeout=10m
/usr/local/sbin/tinesty-postgres-backup
$KUBECTL delete job tinesty-migrate-{release_id} -n tinesty-ops --ignore-not-found --wait=true
helm upgrade --install tinesty-migrations "$temporary_directory/charts/migrations" \
  --namespace tinesty-ops --wait --timeout 10m \
  --set backupVerified=true \
  --set-string migrationId={release_id} \
  --set-string image.repository={registry}/tinesty/api \
  --set-string image.digest={api_digest}
$KUBECTL delete job tinesty-database-roles-{release_id} -n tinesty-ops --ignore-not-found --wait=true
helm upgrade --install tinesty-database-roles "$temporary_directory/charts/database-roles" \
  --namespace tinesty-ops --wait --timeout 10m \
  --set-string bootstrapId={release_id}
helm upgrade --install tinesty-api "$temporary_directory/charts/api" \
  --namespace tinesty-app --atomic --wait --timeout 10m \
  --set-string image.repository={registry}/tinesty/api \
  --set-string image.digest={api_digest}
$KUBECTL rollout status deployment/tinesty-api -n tinesty-app --timeout=10m
curl --fail --silent --show-error --max-time 10 https://{config.hostname}/health >/dev/null
helm upgrade --install tinesty-worker "$temporary_directory/charts/worker" \
  --namespace tinesty-app --atomic --wait --timeout 10m \
  --set-string image.repository={registry}/tinesty/worker \
  --set-string image.digest={worker_digest}
$KUBECTL rollout status deployment/tinesty-worker -n tinesty-app --timeout=10m
echo "Tinesty deployment {release_id} is ready"
"""
    if len(script.encode("utf-8")) > MAX_SSM_SCRIPT_BYTES:
        raise ValueError("rendered deployment exceeds the conservative SSM command-size limit")
    return script


class Deployer:
    def __init__(self, config, revision: str, api_digest: str, worker_digest: str) -> None:
        self.config = config
        self.revision = revision
        self.api_digest = require_digest(api_digest)
        self.worker_digest = require_digest(worker_digest)
        self.session = boto3.Session(profile_name=config.profile, region_name=config.region)
        self.ec2 = self.session.client("ec2")
        self.ecr = self.session.client("ecr")
        self.ssm = self.session.client("ssm")

    def _verify_image(self, repository: str, digest: str) -> None:
        details = self.ecr.describe_images(
            repositoryName=repository, imageIds=[{"imageDigest": digest}]
        )["imageDetails"]
        if len(details) != 1:
            raise ValueError(f"digest is not uniquely available in {repository}")

    def _instance_id(self) -> str:
        reservations = self.ec2.describe_instances(
            Filters=[
                {"Name": "tag:ManagedBy", "Values": [foundation.MANAGED_BY]},
                {"Name": "tag:Name", "Values": [self.config.name]},
                {"Name": "instance-state-name", "Values": ["running"]},
            ]
        )["Reservations"]
        instances = [item for row in reservations for item in row["Instances"]]
        if len(instances) != 1:
            raise ValueError("deployment requires exactly one running managed instance")
        return instances[0]["InstanceId"]

    def apply(self) -> dict[str, Any]:
        require_clean_worktree()
        if git_revision() != self.revision:
            raise ValueError("Git revision changed after deployment authorization")
        validation = foundation.ReadOnlyInspector(self.config).validate()
        if not validation["safe_to_plan"]:
            raise ValueError("foundation validation does not permit deployment")
        self._verify_image("tinesty/api", self.api_digest)
        self._verify_image("tinesty/worker", self.worker_digest)
        instance_id = self._instance_id()
        script = render_script(
            self.config, self.revision, self.api_digest, self.worker_digest
        )
        response = self.ssm.send_command(
            InstanceIds=[instance_id],
            DocumentName="AWS-RunShellScript",
            Comment=f"Deploy Tinesty {self.revision[:12]}",
            Parameters={"commands": [script], "executionTimeout": ["3600"]},
            TimeoutSeconds=60,
        )
        command_id = response["Command"]["CommandId"]
        self.ssm.get_waiter("command_executed").wait(
            CommandId=command_id,
            InstanceId=instance_id,
            WaiterConfig={"Delay": 5, "MaxAttempts": 720},
        )
        invocation = self.ssm.get_command_invocation(CommandId=command_id, InstanceId=instance_id)
        if invocation["Status"] != "Success":
            raise RuntimeError(
                f"deployment failed: {invocation['Status']} "
                f"{invocation.get('StandardErrorContent', '')}"
            )
        return {
            "instance_id": instance_id,
            "ssm_command_id": command_id,
            "status": "Success",
            "revision": self.revision,
            "api_digest": self.api_digest,
            "worker_digest": self.worker_digest,
        }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("plan", "apply"))
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--api-digest", required=True)
    parser.add_argument("--worker-digest", required=True)
    parser.add_argument("--authorize")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        config = foundation.Config.load(args.config)
        revision = git_revision()
        api_digest = require_digest(args.api_digest)
        worker_digest = require_digest(args.worker_digest)
        expected = authorization_phrase(config, revision, api_digest, worker_digest)
        script = render_script(config, revision, api_digest, worker_digest)
        if args.command == "plan":
            print(
                json.dumps(
                    {
                        "action": "local deployment plan; no AWS API calls",
                        "authorization_required": expected,
                        "revision": revision,
                        "api_digest": api_digest,
                        "worker_digest": worker_digest,
                        "script_bytes": len(script.encode("utf-8")),
                        "release_order": [
                            "base", "postgres", "backup", "migrations",
                            "database-roles", "api", "health", "worker",
                        ],
                    },
                    indent=2,
                    sort_keys=True,
                )
            )
            return 0
        if args.authorize != expected:
            raise ValueError("apply refused: exact deployment authorization phrase is required")
        require_clean_worktree()
        print(
            json.dumps(
                Deployer(config, revision, api_digest, worker_digest).apply(),
                indent=2,
                sort_keys=True,
            )
        )
    except (
        ClientError,
        OSError,
        RuntimeError,
        ValueError,
        WaiterError,
        json.JSONDecodeError,
        subprocess.CalledProcessError,
    ) as error:
        print(f"Deployment failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
