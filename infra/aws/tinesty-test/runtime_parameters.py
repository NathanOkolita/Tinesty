#!/usr/bin/env python3
"""Plan or initialize Tinesty test runtime values in SSM Parameter Store.

No parameter value is accepted on the command line, printed, or written to the
repository. Existing parameters are preserved. Applying this plan is a remote
AWS mutation and requires the exact account-specific authorization phrase.
"""

from __future__ import annotations

import argparse
import json
import secrets
import sys
from pathlib import Path
from typing import Callable

import boto3
from botocore.exceptions import ClientError

from foundation import Config, ReadOnlyInspector


PARAMETER_PREFIX = "/tinesty/test"
PARAMETERS: dict[str, tuple[str, Callable[[], str]]] = {
    f"{PARAMETER_PREFIX}/postgres/admin-username": ("PostgreSQL owner role", lambda: "tinesty_owner"),
    f"{PARAMETER_PREFIX}/postgres/admin-password": ("PostgreSQL owner password", lambda: secrets.token_urlsafe(48)),
    f"{PARAMETER_PREFIX}/postgres/database": ("PostgreSQL database", lambda: "tinesty"),
    f"{PARAMETER_PREFIX}/postgres/api-username": ("PostgreSQL API role", lambda: "tinesty_api"),
    f"{PARAMETER_PREFIX}/postgres/api-password": ("PostgreSQL API password", lambda: secrets.token_urlsafe(48)),
    f"{PARAMETER_PREFIX}/postgres/worker-username": ("PostgreSQL worker role", lambda: "tinesty_worker"),
    f"{PARAMETER_PREFIX}/postgres/worker-password": ("PostgreSQL worker password", lambda: secrets.token_urlsafe(48)),
    f"{PARAMETER_PREFIX}/api/identity-secret": ("API identity hashing secret", lambda: secrets.token_urlsafe(48)),
}


def authorization_phrase(config: Config) -> str:
    return f"INITIALIZE {config.name} RUNTIME PARAMETERS IN {config.expected_account_id}"


class ParameterInitializer:
    def __init__(self, config: Config) -> None:
        self.config = config
        self.session = boto3.Session(profile_name=config.profile, region_name=config.region)
        self.ssm = self.session.client("ssm")

    def apply(self) -> dict[str, object]:
        validation = ReadOnlyInspector(self.config).validate()
        if not validation["safe_to_plan"]:
            raise ValueError("foundation validation does not permit parameter initialization")

        created: list[str] = []
        preserved: list[str] = []
        for name, (description, generator) in PARAMETERS.items():
            try:
                self.ssm.get_parameter(Name=name)
                preserved.append(name)
                continue
            except self.ssm.exceptions.ParameterNotFound:
                pass
            self.ssm.put_parameter(
                Name=name,
                Description=description,
                Value=generator(),
                Type="SecureString",
                Tier="Standard",
                Overwrite=False,
                Tags=[
                    {"Key": "Application", "Value": "Tinesty"},
                    {"Key": "Environment", "Value": "test"},
                    {"Key": "ManagedBy", "Value": "tinesty-boto3"},
                ],
            )
            created.append(name)
        return {
            "created": created,
            "preserved": preserved,
            "values_printed": False,
            "next_step": "synchronize parameters to encrypted K3s Secrets",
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
        config = Config.load(args.config)
        expected = authorization_phrase(config)
        if args.command == "plan":
            print(
                json.dumps(
                    {
                        "action": "local runtime-parameter plan; no AWS API calls",
                        "authorization_required": expected,
                        "parameter_names": sorted(PARAMETERS),
                        "parameter_type": "SecureString",
                        "parameter_tier": "Standard",
                        "existing_values": "preserved",
                        "values_printed": False,
                    },
                    indent=2,
                    sort_keys=True,
                )
            )
            return 0
        if args.authorize != expected:
            raise ValueError("apply refused: exact runtime-parameter authorization phrase is required")
        print(json.dumps(ParameterInitializer(config).apply(), indent=2, sort_keys=True))
    except (ClientError, OSError, RuntimeError, ValueError, json.JSONDecodeError) as error:
        print(f"Runtime parameter initialization failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
