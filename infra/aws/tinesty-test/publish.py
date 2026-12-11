#!/usr/bin/env python3
"""Plan or publish one immutable ARM64 Tinesty runtime image to API and worker ECR."""

from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError

from foundation import Config, ReadOnlyInspector


HERE = Path(__file__).resolve().parent
REPOSITORY_ROOT = HERE.parents[2]
REPOSITORIES = ("tinesty/api", "tinesty/worker")


def run(args: list[str], **kwargs) -> subprocess.CompletedProcess[str]:
    return subprocess.run(args, check=True, text=True, **kwargs)


def git_revision() -> str:
    return run(["git", "rev-parse", "HEAD"], cwd=REPOSITORY_ROOT, capture_output=True).stdout.strip()


def require_clean_worktree() -> None:
    status = run(
        ["git", "status", "--porcelain"], cwd=REPOSITORY_ROOT, capture_output=True
    ).stdout
    if status:
        raise ValueError("image publication requires a clean committed worktree")


def authorization_phrase(config: Config, revision: str) -> str:
    return f"PUBLISH {config.name} BUILD {revision[:12]} TO {config.expected_account_id}"


class Publisher:
    def __init__(self, config: Config, revision: str) -> None:
        self.config = config
        self.revision = revision
        self.tag = f"build-{revision[:12]}"
        self.session = boto3.Session(profile_name=config.profile, region_name=config.region)
        self.ecr = self.session.client("ecr")

    def _repository_uri(self, name: str) -> str:
        response = self.ecr.describe_repositories(repositoryNames=[name])
        repositories = response["repositories"]
        if len(repositories) != 1:
            raise ValueError(f"expected exactly one ECR repository for {name}")
        return repositories[0]["repositoryUri"]

    def _existing_digest(self, name: str) -> str | None:
        try:
            images = self.ecr.describe_images(
                repositoryName=name, imageIds=[{"imageTag": self.tag}]
            )["imageDetails"]
        except self.ecr.exceptions.ImageNotFoundException:
            return None
        if len(images) != 1 or not images[0].get("imageDigest"):
            raise ValueError(f"unexpected ECR image state for {name}:{self.tag}")
        return images[0]["imageDigest"]

    def _docker_login(self, docker_config: Path, registry: str) -> None:
        authorization = self.ecr.get_authorization_token()["authorizationData"]
        if len(authorization) != 1:
            raise ValueError("expected one ECR authorization response")
        username, password = base64.b64decode(
            authorization[0]["authorizationToken"]
        ).decode("utf-8").split(":", 1)
        endpoint = authorization[0]["proxyEndpoint"].removeprefix("https://")
        if endpoint != registry:
            raise ValueError("ECR authorization endpoint does not match the intended registry")
        environment = os.environ.copy()
        environment["DOCKER_CONFIG"] = str(docker_config)
        run(
            ["docker", "login", "--username", username, "--password-stdin", registry],
            input=password,
            env=environment,
            capture_output=True,
        )

    def apply(self) -> dict[str, Any]:
        require_clean_worktree()
        if git_revision() != self.revision:
            raise ValueError("Git revision changed after authorization")
        validation = ReadOnlyInspector(self.config).validate()
        if not validation["safe_to_plan"]:
            raise ValueError("foundation validation does not permit publication")

        uris = {name: self._repository_uri(name) for name in REPOSITORIES}
        existing = {name: self._existing_digest(name) for name in REPOSITORIES}
        if any(existing.values()):
            if all(existing.values()) and len(set(existing.values())) == 1:
                return {
                    "tag": self.tag,
                    "digest": existing[REPOSITORIES[0]],
                    "repositories": uris,
                    "published": False,
                    "reason": "immutable build already exists in both repositories",
                }
            raise ValueError("partial or mismatched immutable build already exists; refusing repair")

        registry = uris[REPOSITORIES[0]].split("/", 1)[0]
        if any(uri.split("/", 1)[0] != registry for uri in uris.values()):
            raise ValueError("ECR repositories do not share the intended registry")
        with tempfile.TemporaryDirectory(prefix="tinesty-docker-") as directory:
            docker_config = Path(directory)
            self._docker_login(docker_config, registry)
            metadata_path = docker_config / "build-metadata.json"
            environment = os.environ.copy()
            environment["DOCKER_CONFIG"] = str(docker_config)
            api_reference = f"{uris['tinesty/api']}:{self.tag}"
            run(
                [
                    "docker", "buildx", "build",
                    "--platform", "linux/arm64",
                    "--provenance=false", "--sbom=false",
                    "--file", "apps/api/Dockerfile",
                    "--tag", api_reference,
                    "--metadata-file", str(metadata_path),
                    "--push", ".",
                ],
                cwd=REPOSITORY_ROOT,
                env=environment,
            )
            metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
            digest = metadata.get("containerimage.digest")
            if not isinstance(digest, str) or not digest.startswith("sha256:"):
                raise ValueError("Docker build did not return an immutable image digest")
            worker_reference = f"{uris['tinesty/worker']}:{self.tag}"
            run(
                [
                    "docker", "buildx", "imagetools", "create",
                    "--tag", worker_reference,
                    f"{uris['tinesty/api']}@{digest}",
                ],
                env=environment,
            )
        worker_digest = self._existing_digest("tinesty/worker")
        if worker_digest != digest:
            raise ValueError("API and worker repository digests do not match")
        return {
            "tag": self.tag,
            "digest": digest,
            "repositories": uris,
            "published": True,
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
        revision = git_revision()
        expected = authorization_phrase(config, revision)
        if args.command == "plan":
            print(
                json.dumps(
                    {
                        "action": "local immutable image publication plan; no AWS API calls",
                        "authorization_required": expected,
                        "git_revision": revision,
                        "tag": f"build-{revision[:12]}",
                        "platform": "linux/arm64",
                        "repositories": list(REPOSITORIES),
                        "runtime_image_shared": True,
                    },
                    indent=2,
                    sort_keys=True,
                )
            )
            return 0
        if args.authorize != expected:
            raise ValueError("apply refused: exact image-publication authorization phrase is required")
        print(json.dumps(Publisher(config, revision).apply(), indent=2, sort_keys=True))
    except (
        ClientError,
        OSError,
        RuntimeError,
        ValueError,
        json.JSONDecodeError,
        subprocess.CalledProcessError,
    ) as error:
        print(f"Image publication failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
