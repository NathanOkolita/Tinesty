#!/usr/bin/env python3
"""Plan or synchronize SSM runtime parameters to encrypted K3s Secrets.

The SSM Run Command contains parameter names only. The managed node retrieves
decrypted values through its instance role and materializes the Kubernetes
Secrets locally, keeping values out of this process and SSM command history.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError, WaiterError


HERE = Path(__file__).resolve().parent
FOUNDATION_PATH = HERE.parents[1] / "aws/tinesty-test/foundation.py"
PARAMETER_PREFIX = "/tinesty/test"


def load_foundation():
    spec = importlib.util.spec_from_file_location("tinesty_secrets_foundation", FOUNDATION_PATH)
    if not spec or not spec.loader:
        raise RuntimeError("unable to load the AWS foundation module")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


foundation = load_foundation()


def authorization_phrase(config) -> str:
    return f"SYNC {config.name} RUNTIME SECRETS IN {config.expected_account_id}"


def render_script(template: str, *, region: str) -> str:
    rendered = template.replace("__AWS_REGION__", region).replace(
        "__PARAMETER_PREFIX__", PARAMETER_PREFIX
    )
    if "__" in rendered:
        raise ValueError("runtime-secret template contains unresolved markers")
    return rendered


class SecretSynchronizer:
    def __init__(self, config) -> None:
        self.config = config
        self.session = boto3.Session(profile_name=config.profile, region_name=config.region)
        self.ec2 = self.session.client("ec2")
        self.ssm = self.session.client("ssm")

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
            raise ValueError("secret synchronization requires exactly one running managed instance")
        return instances[0]["InstanceId"]

    def apply(self) -> dict[str, Any]:
        validation = foundation.ReadOnlyInspector(self.config).validate()
        if not validation["safe_to_plan"]:
            raise ValueError("foundation validation does not permit secret synchronization")
        instance_id = self._instance_id()
        script = render_script(
            (HERE / "runtime-secrets.sh").read_text(encoding="utf-8"),
            region=self.config.region,
        )
        response = self.ssm.send_command(
            InstanceIds=[instance_id],
            DocumentName="AWS-RunShellScript",
            Comment="Tinesty test runtime Secret synchronization (parameter names only)",
            Parameters={"commands": [script], "executionTimeout": ["300"]},
            TimeoutSeconds=60,
        )
        command_id = response["Command"]["CommandId"]
        self.ssm.get_waiter("command_executed").wait(
            CommandId=command_id,
            InstanceId=instance_id,
            WaiterConfig={"Delay": 5, "MaxAttempts": 60},
        )
        invocation = self.ssm.get_command_invocation(
            CommandId=command_id, InstanceId=instance_id
        )
        if invocation["Status"] != "Success":
            raise RuntimeError(
                f"runtime Secret synchronization failed: {invocation['Status']} "
                f"{invocation.get('StandardErrorContent', '')}"
            )
        return {
            "instance_id": instance_id,
            "ssm_command_id": command_id,
            "status": invocation["Status"],
            "values_transmitted_by_caller": False,
            "secrets": [
                "tinesty-data/tinesty-postgres-runtime",
                "tinesty-ops/tinesty-migration-runtime",
                "tinesty-ops/tinesty-database-roles",
                "tinesty-app/tinesty-api-runtime",
                "tinesty-app/tinesty-worker-runtime",
            ],
        }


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
            print(
                json.dumps(
                    {
                        "action": "local runtime-Secret synchronization plan; no AWS API calls",
                        "authorization_required": expected,
                        "parameter_prefix": PARAMETER_PREFIX,
                        "retrieval": "managed node instance role",
                        "caller_transmits_values": False,
                        "k3s_secret_encryption_required": True,
                    },
                    indent=2,
                    sort_keys=True,
                )
            )
            return 0
        if args.authorize != expected:
            raise ValueError("apply refused: exact runtime-Secret authorization phrase is required")
        print(json.dumps(SecretSynchronizer(config).apply(), indent=2, sort_keys=True))
    except (ClientError, OSError, RuntimeError, ValueError, WaiterError, json.JSONDecodeError) as error:
        print(f"Runtime Secret synchronization failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
