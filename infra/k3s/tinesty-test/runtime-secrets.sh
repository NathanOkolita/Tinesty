#!/usr/bin/env bash
set -euo pipefail
set +x

AWS_REGION="__AWS_REGION__"
PARAMETER_PREFIX="__PARAMETER_PREFIX__"
KUBECTL="/usr/local/bin/k3s kubectl"
temporary_directory="$(mktemp -d)"
trap 'rm -rf "$temporary_directory"' EXIT
chmod 0700 "$temporary_directory"

read_parameter() {
  aws ssm get-parameter \
    --region "$AWS_REGION" \
    --name "$PARAMETER_PREFIX/$1" \
    --with-decryption \
    --query 'Parameter.Value' \
    --output text
}

admin_user="$(read_parameter postgres/admin-username)"
admin_password="$(read_parameter postgres/admin-password)"
database="$(read_parameter postgres/database)"
api_user="$(read_parameter postgres/api-username)"
api_password="$(read_parameter postgres/api-password)"
worker_user="$(read_parameter postgres/worker-username)"
worker_password="$(read_parameter postgres/worker-password)"
identity_secret="$(read_parameter api/identity-secret)"

for value in "$admin_user" "$admin_password" "$database" "$api_user" "$api_password" "$worker_user" "$worker_password" "$identity_secret"; do
  if [[ ! "$value" =~ ^[A-Za-z0-9_-]+$ ]]; then
    echo "Refusing runtime parameter with unsupported characters" >&2
    exit 1
  fi
done

postgres_host="tinesty-postgres.tinesty-data.svc.cluster.local"
admin_url="postgresql://${admin_user}:${admin_password}@${postgres_host}:5432/${database}?sslmode=disable"
api_url="postgresql://${api_user}:${api_password}@${postgres_host}:5432/${database}?sslmode=disable"
worker_url="postgresql://${worker_user}:${worker_password}@${postgres_host}:5432/${database}?sslmode=disable"

write_env() {
  local file="$1"
  shift
  umask 077
  printf '%s\n' "$@" > "$file"
}

apply_secret() {
  local namespace="$1"
  local name="$2"
  local file="$3"
  $KUBECTL create secret generic "$name" \
    --namespace "$namespace" \
    --from-env-file "$file" \
    --dry-run=client \
    --output yaml | $KUBECTL apply -f - >/dev/null
}

write_env "$temporary_directory/postgres.env" \
  "POSTGRES_USER=$admin_user" \
  "POSTGRES_PASSWORD=$admin_password" \
  "POSTGRES_DB=$database"
apply_secret tinesty-data tinesty-postgres-runtime "$temporary_directory/postgres.env"

write_env "$temporary_directory/migration.env" "DATABASE_URL=$admin_url"
apply_secret tinesty-ops tinesty-migration-runtime "$temporary_directory/migration.env"

write_env "$temporary_directory/roles.env" \
  "PGHOST=$postgres_host" \
  "PGPORT=5432" \
  "PGDATABASE=$database" \
  "ADMIN_USER=$admin_user" \
  "ADMIN_PASSWORD=$admin_password" \
  "API_USER=$api_user" \
  "API_PASSWORD=$api_password" \
  "WORKER_USER=$worker_user" \
  "WORKER_PASSWORD=$worker_password"
apply_secret tinesty-ops tinesty-database-roles "$temporary_directory/roles.env"

write_env "$temporary_directory/api.env" \
  "DATABASE_URL=$api_url" \
  "DEV_IDENTITY_SECRET=$identity_secret"
apply_secret tinesty-app tinesty-api-runtime "$temporary_directory/api.env"

write_env "$temporary_directory/worker.env" "DATABASE_URL=$worker_url"
apply_secret tinesty-app tinesty-worker-runtime "$temporary_directory/worker.env"

echo "Tinesty runtime Secrets synchronized without returning secret values"
