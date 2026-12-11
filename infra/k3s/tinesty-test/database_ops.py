#!/usr/bin/env python3
"""Guarded host backup installation and PostgreSQL restore through SSM."""

from __future__ import annotations

import argparse
import importlib.util
import json
import re
import shlex
import sys
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError, WaiterError


HERE = Path(__file__).resolve().parent
FOUNDATION_PATH = HERE.parents[1] / "aws/tinesty-test/foundation.py"


def load_foundation():
    spec = importlib.util.spec_from_file_location("tinesty_database_ops_foundation", FOUNDATION_PATH)
    if not spec or not spec.loader:
        raise RuntimeError("unable to load the AWS foundation module")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


foundation = load_foundation()


def install_authorization_phrase(config) -> str:
    return f"INSTALL {config.name} POSTGRES BACKUPS IN {config.expected_account_id}"


def restore_authorization_phrase(config, backup_id: str) -> str:
    return f"RESTORE {config.name} POSTGRES {backup_id} IN {config.expected_account_id}"


def validate_backup_id(value: str) -> str:
    if not re.fullmatch(r"\d{8}T\d{6}Z", value):
        raise ValueError("backup ID must use UTC YYYYMMDDTHHMMSSZ")
    return value


def render_backup_script(template: str, config) -> str:
    rendered = template.replace("__AWS_REGION__", config.region).replace(
        "__BACKUP_BUCKET__", config.backup_bucket_name
    )
    if "__" in rendered:
        raise ValueError("backup template contains unresolved markers")
    return rendered


def render_restore_script(template: str, config, backup_id: str) -> str:
    rendered = template.replace("__AWS_REGION__", config.region)
    rendered = rendered.replace("__BACKUP_BUCKET__", config.backup_bucket_name)
    rendered = rendered.replace("__BACKUP_ID__", validate_backup_id(backup_id))
    if "__" in rendered:
        raise ValueError("restore template contains unresolved markers")
    return rendered


def install_script(config) -> str:
    backup = render_backup_script(
        (HERE / "postgres-backup.sh").read_text(encoding="utf-8"), config
    )
    return f"""set -euo pipefail
install -m 0700 /dev/null /usr/local/sbin/tinesty-postgres-backup
printf '%s' {shlex.quote(backup)} > /usr/local/sbin/tinesty-postgres-backup
cat > /etc/systemd/system/tinesty-postgres-backup.service <<'UNIT'
[Unit]
Description=Tinesty PostgreSQL backup to S3
After=network-online.target k3s.service
Requires=k3s.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/tinesty-postgres-backup
User=root
Group=root
UMask=0077
UNIT
cat > /etc/systemd/system/tinesty-postgres-backup.timer <<'UNIT'
[Unit]
Description=Daily Tinesty PostgreSQL backup at 2 AM Mountain Time

[Timer]
OnCalendar=*-*-* 02:00:00 America/Denver
Persistent=true
RandomizedDelaySec=300
Unit=tinesty-postgres-backup.service

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now tinesty-postgres-backup.timer
systemctl list-timers tinesty-postgres-backup.timer --no-pager
"""


class DatabaseOperator:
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
            raise ValueError("database operation requires exactly one running managed instance")
        return instances[0]["InstanceId"]

    def dispatch(self, script: str, comment: str, timeout_seconds: int) -> dict[str, Any]:
        validation = foundation.ReadOnlyInspector(self.config).validate()
        if not validation["safe_to_plan"]:
            raise ValueError("foundation validation does not permit database operation")
        instance_id = self._instance_id()
        response = self.ssm.send_command(
            InstanceIds=[instance_id],
            DocumentName="AWS-RunShellScript",
            Comment=comment,
            Parameters={"commands": [script], "executionTimeout": [str(timeout_seconds)]},
            TimeoutSeconds=60,
        )
        command_id = response["Command"]["CommandId"]
        self.ssm.get_waiter("command_executed").wait(
            CommandId=command_id,
            InstanceId=instance_id,
            WaiterConfig={"Delay": 5, "MaxAttempts": max(1, timeout_seconds // 5)},
        )
        invocation = self.ssm.get_command_invocation(CommandId=command_id, InstanceId=instance_id)
        if invocation["Status"] != "Success":
            raise RuntimeError(
                f"database operation failed: {invocation['Status']} "
                f"{invocation.get('StandardErrorContent', '')}"
            )
        return {"instance_id": instance_id, "ssm_command_id": command_id, "status": "Success"}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "command", choices=("plan-install", "apply-install", "plan-restore", "apply-restore")
    )
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--backup-id")
    parser.add_argument("--authorize")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        config = foundation.Config.load(args.config)
        if args.command.endswith("restore"):
            backup_id = validate_backup_id(args.backup_id or "")
            expected = restore_authorization_phrase(config, backup_id)
            action = "restore"
        else:
            backup_id = ""
            expected = install_authorization_phrase(config)
            action = "install"
        if args.command.startswith("plan-"):
            print(
                json.dumps(
                    {
                        "action": f"local PostgreSQL {action} plan; no AWS API calls",
                        "authorization_required": expected,
                        "backup_id": backup_id or None,
                        "s3_prefix": "postgres/<UTC backup ID>",
                        "api_scaled_to_zero_after_restore": action == "restore",
                    },
                    indent=2,
                    sort_keys=True,
                )
            )
            return 0
        if args.authorize != expected:
            raise ValueError(
                f"apply refused: exact PostgreSQL {action} authorization phrase is required"
            )
        operator = DatabaseOperator(config)
        if action == "install":
            result = operator.dispatch(
                install_script(config), "Install Tinesty PostgreSQL backup timer", 300
            )
        else:
            result = operator.dispatch(
                render_restore_script(
                    (HERE / "postgres-restore.sh").read_text(encoding="utf-8"),
                    config,
                    backup_id,
                ),
                f"Restore Tinesty PostgreSQL backup {backup_id}",
                3600,
            )
        print(json.dumps(result, indent=2, sort_keys=True))
    except (ClientError, OSError, RuntimeError, ValueError, WaiterError, json.JSONDecodeError) as error:
        print(f"Database operation failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
