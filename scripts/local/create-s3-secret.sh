#!/usr/bin/env bash

set -euo pipefail

expected_context="${WORD_SHUFFLE_KUBE_CONTEXT:-kind-word-shuffle}"
credentials_file="${WORD_SHUFFLE_S3_ENV_FILE:-${HOME}/.config/word-shuffle/aws-s3.env}"
namespace="word-shuffle"
secret_name="s3-credentials"

current_context="$(kubectl config current-context)"
if [[ "${current_context}" != "${expected_context}" ]]; then
  echo "Refusing to update Kubernetes secrets: expected context '${expected_context}', found '${current_context}'." >&2
  exit 1
fi

if [[ ! -f "${credentials_file}" ]]; then
  echo "Credential file not found: ${credentials_file}" >&2
  echo "Copy config/aws-s3.env.example there, restrict it to your user, and fill in the development values." >&2
  exit 1
fi

for required_name in AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_REGION S3_REPLAY_BUCKET; do
  if ! grep -Eq "^${required_name}=.+" "${credentials_file}"; then
    echo "Credential file is missing a value for ${required_name}." >&2
    exit 1
  fi
done

kubectl get namespace "${namespace}" >/dev/null
kubectl create secret generic "${secret_name}" \
  --namespace "${namespace}" \
  --from-env-file="${credentials_file}" \
  --dry-run=client \
  --output=yaml |
  kubectl apply --filename=- >/dev/null

echo "Updated Kubernetes Secret ${namespace}/${secret_name} in ${current_context}."
