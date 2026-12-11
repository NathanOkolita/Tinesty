#!/usr/bin/env python3
"""Plan or install recurring ECR pull-credential refresh through SSM."""

from __future__ import annotations

import argparse
import importlib.util
import json
import shlex
import sys
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError, WaiterError


HERE = Path(__file__).resolve().parent
FOUNDATION_PATH = HERE.parents[1] / "aws/tinesty-test/foundation.py"


def load_foundation():
    spec = importlib.util.spec_from_file_location("tinesty_registry_foundation", FOUNDATION_PATH)
    if not spec or not spec.loader:
        raise RuntimeError("unable to load the AWS foundation module")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


foundation = load_foundation()


def authorization_phrase(config) -> str:
    return f"INSTALL {config.name} ECR AUTH REFRESH IN {config.expected_account_id}"


def render_refresh_script(template: str, config) -> str:
    rendered = template.replace("__AWS_REGION__", config.region).replace(
        "__AWS_ACCOUNT_ID__", config.expected_account_id
    )
    if "__" in rendered:
        raise ValueError("ECR auth template contains unresolved markers")
    return rendered


def install_script(config) -> str:
    refresh = render_refresh_script(
        (HERE / "ecr-auth.sh").read_text(encoding="utf-8"), config
    )
    return f"""set -euo pipefail
install -m 0700 /dev/null /usr/local/sbin/tinesty-ecr-auth
printf '%s' {shlex.quote(refresh)} > /usr/local/sbin/tinesty-ecr-auth
cat > /etc/systemd/system/tinesty-ecr-auth.service <<'UNIT'
[Unit]
Description=Refresh Tinesty K3s ECR pull credentials
After=network-online.target k3s.service
Requires=k3s.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/tinesty-ecr-auth
User=root
Group=root
UMask=0077
UNIT
cat > /etc/systemd/system/tinesty-ecr-auth.timer <<'UNIT'
[Unit]
Description=Refresh Tinesty ECR pull credentials every six hours

[Timer]
OnBootSec=2min
OnUnitActiveSec=6h
Persistent=true
RandomizedDelaySec=5min
Unit=tinesty-ecr-auth.service

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now tinesty-ecr-auth.timer
systemctl start tinesty-ecr-auth.service
systemctl list-timers tinesty-ecr-auth.timer --no-pager
"""


class RegistryAuthInstaller:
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
            raise ValueError("ECR auth installation requires exactly one running managed instance")
        return instances[0]["InstanceId"]

    def apply(self) -> dict[str, Any]:
        validation = foundation.ReadOnlyInspector(self.config).validate()
        if not validation["safe_to_plan"]:
            raise ValueError("foundation validation does not permit ECR auth installation")
        instance_id = self._instance_id()
        response = self.ssm.send_command(
            InstanceIds=[instance_id],
            DocumentName="AWS-RunShellScript",
            Comment="Install Tinesty ECR credential refresh",
            Parameters={"commands": [install_script(self.config)], "executionTimeout": ["300"]},
            TimeoutSeconds=60,
        )
        command_id = response["Command"]["CommandId"]
        self.ssm.get_waiter("command_executed").wait(
            CommandId=command_id,
            InstanceId=instance_id,
            WaiterConfig={"Delay": 5, "MaxAttempts": 60},
        )
        invocation = self.ssm.get_command_invocation(CommandId=command_id, InstanceId=instance_id)
        if invocation["Status"] != "Success":
            raise RuntimeError(
                f"ECR auth installation failed: {invocation['Status']} "
                f"{invocation.get('StandardErrorContent', '')}"
            )
        return {"instance_id": instance_id, "ssm_command_id": command_id, "status": "Success"}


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
                        "action": "local ECR-auth installation plan; no AWS API calls",
                        "authorization_required": expected,
                        "namespaces": ["tinesty-app", "tinesty-ops"],
                        "refresh_interval": "6h",
                        "permanent_credentials": False,
                    },
                    indent=2,
                    sort_keys=True,
                )
            )
            return 0
        if args.authorize != expected:
            raise ValueError("apply refused: exact ECR-auth authorization phrase is required")
        print(json.dumps(RegistryAuthInstaller(config).apply(), indent=2, sort_keys=True))
    except (ClientError, OSError, RuntimeError, ValueError, WaiterError, json.JSONDecodeError) as error:
        print(f"ECR auth installation failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
