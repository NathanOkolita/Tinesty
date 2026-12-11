#!/usr/bin/env bash
set -euo pipefail
set +x

AWS_REGION="__AWS_REGION__"
BACKUP_BUCKET="__BACKUP_BUCKET__"
BACKUP_ID="__BACKUP_ID__"
KUBECTL="/usr/local/bin/k3s kubectl"
temporary_directory="$(mktemp -d)"
trap 'rm -rf "$temporary_directory"' EXIT
chmod 0700 "$temporary_directory"

/usr/local/sbin/tinesty-postgres-backup

aws s3 cp "s3://$BACKUP_BUCKET/postgres/$BACKUP_ID/" "$temporary_directory/" \
  --recursive --only-show-errors --region "$AWS_REGION"
test -s "$temporary_directory/database.dump"
test -s "$temporary_directory/manifest.sha256"
(
  cd "$temporary_directory"
  sha256sum --check --strict manifest.sha256
)

$KUBECTL scale deployment/tinesty-api -n tinesty-app --replicas=0
$KUBECTL wait -n tinesty-app --for=delete pod \
  -l app.kubernetes.io/name=tinesty-api --timeout=180s

cat "$temporary_directory/database.dump" | $KUBECTL exec -i -n tinesty-data \
  statefulset/tinesty-postgres -- sh -ec \
  'exec pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --exit-on-error --single-transaction --no-owner --no-acl -'

echo "Restore completed from postgres/$BACKUP_ID; API remains scaled to zero for validation"
