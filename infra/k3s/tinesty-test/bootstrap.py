#!/usr/bin/env python3
"""Plan or dispatch the pinned Tinesty K3s bootstrap through AWS SSM."""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError, WaiterError


K3S_VERSION = "v1.37.3+k3s1"
HERE = Path(__file__).resolve().parent
FOUNDATION_PATH = HERE.parents[1] / "aws/tinesty-test/foundation.py"


def load_foundation():
    spec = importlib.util.spec_from_file_location("tinesty_foundation", FOUNDATION_PATH)
    if not spec or not spec.loader:
        raise RuntimeError("unable to load the AWS foundation module")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


foundation = load_foundation()


def authorization_phrase(config) -> str:
    return f"BOOTSTRAP {config.name} IN {config.expected_account_id} WITH K3S {K3S_VERSION}"


def render_script(template: str, *, volume_id: str, hostname: str) -> str:
    if not volume_id.startswith("vol-"):
        raise ValueError("data volume ID must start with vol-")
    replacements = {
        "__K3S_VERSION__": K3S_VERSION,
        "__DATA_VOLUME_ID__": volume_id,
        "__HOSTNAME__": hostname,
    }
    rendered = template
    for marker, value in replacements.items():
        rendered = rendered.replace(marker, value)
    if "__" in rendered:
        raise ValueError("bootstrap template contains unresolved markers")
    return rendered


class Bootstrapper:
    def __init__(self, config) -> None:
        self.config = config
        self.session = boto3.Session(profile_name=config.profile, region_name=config.region)
        self.ec2 = self.session.client("ec2")
        self.ssm = self.session.client("ssm")

    def _targets(self) -> tuple[str, str]:
        reservations = self.ec2.describe_instances(
            Filters=[
                {"Name": "tag:ManagedBy", "Values": [foundation.MANAGED_BY]},
                {"Name": "tag:Name", "Values": [self.config.name]},
                {"Name": "instance-state-name", "Values": ["running"]},
            ]
        )["Reservations"]
        instances = [item for row in reservations for item in row["Instances"]]
        volumes = self.ec2.describe_volumes(
            Filters=[
                {"Name": "tag:ManagedBy", "Values": [foundation.MANAGED_BY]},
                {"Name": "tag:Name", "Values": [f"{self.config.name}-data"]},
            ]
        )["Volumes"]
        if len(instances) != 1 or len(volumes) != 1:
            raise ValueError("bootstrap requires exactly one running managed instance and data volume")
        instance_id = instances[0]["InstanceId"]
        volume = volumes[0]
        if volume["Size"] != self.config.data_volume_gib:
            raise ValueError("managed data volume size does not match the approved configuration")
        attachments = volume.get("Attachments", [])
        if len(attachments) != 1 or attachments[0]["InstanceId"] != instance_id:
            raise ValueError("managed data volume is not attached to the managed instance")
        return instance_id, volume["VolumeId"]

    def apply(self) -> dict[str, Any]:
        validation = foundation.ReadOnlyInspector(self.config).validate()
        if not validation["safe_to_plan"]:
            raise ValueError("foundation validation does not permit bootstrap")
        instance_id, volume_id = self._targets()
        template = (HERE / "bootstrap.sh").read_text(encoding="utf-8")
        script = render_script(template, volume_id=volume_id, hostname=self.config.hostname)
        response = self.ssm.send_command(
            InstanceIds=[instance_id],
            DocumentName="AWS-RunShellScript",
            Comment=f"Tinesty test K3s bootstrap {K3S_VERSION}",
            Parameters={"commands": [script], "executionTimeout": ["900"]},
            TimeoutSeconds=60,
        )
        command_id = response["Command"]["CommandId"]
        self.ssm.get_waiter("command_executed").wait(
            CommandId=command_id,
            InstanceId=instance_id,
            WaiterConfig={"Delay": 5, "MaxAttempts": 180},
        )
        invocation = self.ssm.get_command_invocation(
            CommandId=command_id, InstanceId=instance_id
        )
        if invocation["Status"] != "Success":
            raise RuntimeError(
                f"K3s bootstrap failed: {invocation['Status']} {invocation.get('StandardErrorContent', '')}"
            )
        return {
            "instance_id": instance_id,
            "data_volume_id": volume_id,
            "k3s_version": K3S_VERSION,
            "ssm_command_id": command_id,
            "status": invocation["Status"],
            "next_gate": "namespace, storage, ingress, database, and application workload manifests",
        }


def write_json(value: Any) -> None:
    print(json.dumps(value, indent=2, sort_keys=True))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("plan", "apply"))
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--authorize")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        config = foundation.Config.load(args.config)
        expected = authorization_phrase(config)
        if args.command == "plan":
            write_json(
                {
                    "action": "local K3s bootstrap plan; no AWS API calls",
                    "authorization_required": expected,
                    "k3s_version": K3S_VERSION,
                    "transport": "AWS Systems Manager Run Command",
                    "retained_data_mount": "/var/lib/tinesty",
                    "secrets_encryption": True,
                    "disabled_components": ["local-storage", "cloud-controller"],
                    "preserved_components": [
                        "Traefik",
                        "CoreDNS",
                        "Metrics Server",
                        "ServiceLB",
                        "Flannel",
                        "network policy controller",
                        "SQLite datastore",
                    ],
                }
            )
            return 0
        if args.authorize != expected:
            raise ValueError("apply refused: exact K3s authorization phrase is required")
        write_json(Bootstrapper(config).apply())
    except (ClientError, OSError, RuntimeError, ValueError, WaiterError, json.JSONDecodeError) as error:
        print(f"K3s bootstrap failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
