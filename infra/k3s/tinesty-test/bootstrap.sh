#!/usr/bin/env bash
set -euo pipefail

K3S_VERSION="__K3S_VERSION__"
DATA_VOLUME_ID="__DATA_VOLUME_ID__"
EXPECTED_HOSTNAME="__HOSTNAME__"
DATA_MOUNT="/var/lib/tinesty"

if [[ "$(uname -m)" != "aarch64" ]]; then
  echo "Tinesty K3s bootstrap requires ARM64" >&2
  exit 1
fi

dnf install -y awscli2 curl xfsprogs

volume_serial="${DATA_VOLUME_ID//-/}"
volume_device=""
for _ in $(seq 1 60); do
  for candidate in /dev/disk/by-id/nvme-Amazon_Elastic_Block_Store_*; do
    [[ -e "$candidate" ]] || continue
    if [[ "${candidate##*_}" == "$volume_serial" ]]; then
      volume_device="$(readlink -f "$candidate")"
      break 2
    fi
  done
  sleep 2
done
if [[ -z "$volume_device" ]]; then
  echo "Retained data volume $DATA_VOLUME_ID was not found" >&2
  exit 1
fi

filesystem_type="$(blkid -o value -s TYPE "$volume_device" || true)"
if [[ -z "$filesystem_type" ]]; then
  mkfs.xfs -f "$volume_device"
elif [[ "$filesystem_type" != "xfs" ]]; then
  echo "Refusing unexpected filesystem $filesystem_type on $DATA_VOLUME_ID" >&2
  exit 1
fi

mkdir -p "$DATA_MOUNT"
volume_uuid="$(blkid -o value -s UUID "$volume_device")"
if ! grep -q "^UUID=$volume_uuid " /etc/fstab; then
  printf 'UUID=%s %s xfs defaults,nofail 0 2\n' "$volume_uuid" "$DATA_MOUNT" >> /etc/fstab
fi
mount "$DATA_MOUNT" 2>/dev/null || mount -a
mountpoint -q "$DATA_MOUNT"

install -d -m 0700 -o 999 -g 999 "$DATA_MOUNT/postgres"
install -d -m 0770 -o 65532 -g 65532 "$DATA_MOUNT/traefik"
install -d -m 0750 /etc/rancher/k3s

encoded_version="${K3S_VERSION/+/%2B}"
release_base="https://github.com/k3s-io/k3s/releases/download/$encoded_version"
temporary_directory="$(mktemp -d)"
trap 'rm -rf "$temporary_directory"' EXIT
curl --fail --silent --show-error --location \
  "$release_base/k3s-arm64" -o "$temporary_directory/k3s-arm64"
curl --fail --silent --show-error --location \
  "$release_base/sha256sum-arm64.txt" -o "$temporary_directory/sha256sum-arm64.txt"
(
  cd "$temporary_directory"
  grep ' k3s-arm64$' sha256sum-arm64.txt | sha256sum --check --strict -
)
install -m 0755 "$temporary_directory/k3s-arm64" /usr/local/bin/k3s

cat > /etc/rancher/k3s/config.yaml <<EOF
write-kubeconfig-mode: "0600"
secrets-encryption: true
disable-cloud-controller: true
disable:
  - local-storage
node-label:
  - "tinesty.io/environment=test"
  - "tinesty.io/topology=single-node"
tls-san:
  - "$EXPECTED_HOSTNAME"
EOF

cat > /etc/systemd/system/k3s.service <<'EOF'
[Unit]
Description=Lightweight Kubernetes
Documentation=https://docs.k3s.io
Wants=network-online.target
After=network-online.target

[Service]
Type=notify
ExecStart=/usr/local/bin/k3s server --config /etc/rancher/k3s/config.yaml
KillMode=process
Delegate=yes
LimitNOFILE=1048576
TasksMax=infinity
Restart=always
RestartSec=5s

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now k3s
/usr/local/bin/k3s kubectl wait --for=condition=Ready node --all --timeout=240s
/usr/local/bin/k3s secrets-encrypt status
/usr/local/bin/k3s kubectl get pods --all-namespaces
