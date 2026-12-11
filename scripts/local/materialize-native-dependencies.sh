#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd "${script_dir}/../.." && pwd)"
compose_file="${repo_root}/.devcontainer/docker-compose.yml"
target_parent="${repo_root}/node_modules"
capacitor_target="${target_parent}/@capacitor"
community_target="${target_parent}/@capacitor-community"
aparajita_target="${target_parent}/@aparajita"
stage="$(mktemp -d)"

cleanup() {
  rm -rf "${stage}"
}
trap cleanup EXIT

mkdir -p "${target_parent}"
docker compose -f "${compose_file}" cp \
  workspace:/workspaces/word-shuffle/node_modules/@capacitor \
  "${stage}/"
docker compose -f "${compose_file}" cp \
  workspace:/workspaces/word-shuffle/node_modules/@capacitor-community \
  "${stage}/"
docker compose -f "${compose_file}" cp \
  workspace:/workspaces/word-shuffle/node_modules/@aparajita \
  "${stage}/"

if [[ ! -f "${stage}/@capacitor/android/package.json" \
  || ! -f "${stage}/@capacitor/ios/package.json" \
  || ! -f "${stage}/@capacitor-community/sqlite/package.json" \
  || ! -f "${stage}/@aparajita/capacitor-secure-storage/package.json" ]]; then
  echo "The devcontainer did not provide complete Capacitor native packages." >&2
  exit 1
fi

# node_modules is ignored generated state. Replace only the scoped Capacitor
# packages required by Gradle and CocoaPods; the full dependency tree remains
# in fast Docker volumes.
rm -rf "${capacitor_target}" "${community_target}" "${aparajita_target}"
mv "${stage}/@capacitor" "${capacitor_target}"
mv "${stage}/@capacitor-community" "${community_target}"
mv "${stage}/@aparajita" "${aparajita_target}"

echo "Materialized Capacitor native packages in ${target_parent}."
