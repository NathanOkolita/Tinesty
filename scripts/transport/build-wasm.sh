#!/bin/sh
set -eu

repository_root="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
api_root="$repository_root/apps/api"
asset_root="$repository_root/apps/web/public/transport"

mkdir -p "$asset_root"
cd "$api_root"
GOOS=js GOARCH=wasm go build -trimpath -o "$asset_root/transport-engine.wasm" ./cmd/transport-wasm
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" "$asset_root/wasm_exec.js"

echo "Built Transport Tinesty WebAssembly assets in $asset_root"
