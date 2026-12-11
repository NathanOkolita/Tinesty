#!/usr/bin/env bash
set -euo pipefail
set +x

AWS_REGION="__AWS_REGION__"
AWS_ACCOUNT_ID="__AWS_ACCOUNT_ID__"
registry="$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com"
temporary_directory="$(mktemp -d)"
trap 'rm -rf "$temporary_directory"' EXIT
chmod 0700 "$temporary_directory"

password="$(aws ecr get-login-password --region "$AWS_REGION")"
auth="$(printf 'AWS:%s' "$password" | base64 --wrap=0)"
printf '{"auths":{"%s":{"auth":"%s"}}}' "$registry" "$auth" \
  > "$temporary_directory/config.json"
chmod 0600 "$temporary_directory/config.json"

for namespace in tinesty-app tinesty-ops; do
  /usr/local/bin/k3s kubectl create secret generic tinesty-ecr \
    --namespace "$namespace" \
    --type kubernetes.io/dockerconfigjson \
    --from-file=.dockerconfigjson="$temporary_directory/config.json" \
    --dry-run=client --output=yaml \
    | /usr/local/bin/k3s kubectl apply -f - >/dev/null
done

echo "ECR pull credentials refreshed in tinesty-app and tinesty-ops"
