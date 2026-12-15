#!/usr/bin/env bash
set -e

PB_VERSION="0.25.2"

echo "=== 1. Membuat Swap 1GB sebagai pengaman RAM VPS ==="
if [ ! -f /swapfile ]; then
    fallocate -l 1G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' | tee -a /etc/fstab
fi

echo "=== 2. Install Caddy Reverse Proxy ==="
apt-get update && apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl unzip
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt-get update && apt-get install -y caddy

echo "=== 3. Download PocketBase v${PB_VERSION} ==="
curl -fL "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip" -o pb.zip
unzip -o pb.zip pocketbase
rm pb.zip
chmod +x pocketbase

echo "=== 4. Membuat Systemd Service PocketBase ==="
APP_DIR="$(pwd)"
cat <<EOF > /etc/systemd/system/pocketbase.service
[Unit]
Description=SIZISNUR PocketBase Service
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=${APP_DIR}
EnvironmentFile=${APP_DIR}/.env
ExecStart=${APP_DIR}/pocketbase serve --http=127.0.0.1:8090
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable pocketbase
echo "Setup selesai! Salin .env.example ke .env, isi kredensial, lalu jalankan: systemctl start pocketbase"
