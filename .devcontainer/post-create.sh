#!/usr/bin/env bash
set -euo pipefail

# The macOS bind mount keeps the host owner's UID. Trust only this explicit
# authoritative workspace path inside the isolated development container.
git config --global --add safe.directory /workspaces/tinesty

readonly lockfile="package-lock.json"
readonly marker="${HOME}/.npm/tinesty-package-lock.sha256"
readonly legacy_marker="node_modules/.tinesty-package-lock.sha256"

if [[ ! -f "${lockfile}" ]]; then
  echo "Missing ${lockfile}; cannot perform a reproducible install." >&2
  exit 1
fi

expected_npm="$(node -p "require('./package.json').packageManager.split('@').at(-1)")"
actual_npm="$(npm --version)"
if [[ "${actual_npm}" != "${expected_npm}" ]]; then
  echo "Expected npm ${expected_npm}, found ${actual_npm}. Rebuild the devcontainer." >&2
  exit 1
fi

lock_hash="$(sha256sum "${lockfile}" | cut -d ' ' -f 1)"
installed_hash=""
if [[ -f "${marker}" ]]; then
  installed_hash="$(<"${marker}")"
elif [[ -f "${legacy_marker}" ]]; then
  installed_hash="$(<"${legacy_marker}")"
fi

if [[ "${installed_hash}" == "${lock_hash}" \
  && -f "node_modules/.package-lock.json" \
  && -f "node_modules/next/package.json" ]]; then
  printf '%s\n' "${lock_hash}" > "${marker}"
  echo "Dependencies already match ${lockfile}; skipping npm ci."
  exit 0
fi

echo "Installing dependencies for ${lockfile} with npm ${actual_npm}."
npm ci --no-audit --no-fund
printf '%s\n' "${lock_hash}" > "${marker}"
