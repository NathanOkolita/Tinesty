#!/usr/bin/env bash
set -euo pipefail
set +x

AWS_REGION="__AWS_REGION__"
BACKUP_BUCKET="__BACKUP_BUCKET__"
KUBECTL="/usr/local/bin/k3s kubectl"
backup_id="$(date -u +%Y%m%dT%H%M%SZ)"
temporary_directory="$(mktemp -d)"
trap 'rm -rf "$temporary_directory"' EXIT
chmod 0700 "$temporary_directory"

$KUBECTL exec -n tinesty-data statefulset/tinesty-postgres -- sh -ec \
  'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --compress=6 --no-owner --no-acl' \
  > "$temporary_directory/database.dump"
$KUBECTL exec -n tinesty-data statefulset/tinesty-postgres -- sh -ec \
  'exec pg_dumpall -U "$POSTGRES_USER" --globals-only --no-role-passwords' \
  > "$temporary_directory/globals.sql"

(
  cd "$temporary_directory"
  sha256sum database.dump globals.sql > manifest.sha256
  sha256sum --check --strict manifest.sha256
)

destination="s3://$BACKUP_BUCKET/postgres/$backup_id/"
aws s3 cp "$temporary_directory" "$destination" \
  --recursive --only-show-errors --region "$AWS_REGION"
for object in database.dump globals.sql manifest.sha256; do
  aws s3api head-object --bucket "$BACKUP_BUCKET" \
    --key "postgres/$backup_id/$object" --region "$AWS_REGION" >/dev/null
done

echo "Verified PostgreSQL backup uploaded: postgres/$backup_id"
