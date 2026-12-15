#!/usr/bin/env bash
set -e

PB_VERSION="0.25.2"
GOWA_VERSION="v6.2.1" # Sesuaikan dengan tag rilis terbaru di GitHub aldinokemal/go-whatsapp-web-multidevice

echo "=== 1. Membuat Swap 1GB sebagai pengaman RAM VPS ==="
if [ ! -f /swapfile ]; then
    fallocate -l 1G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' | tee -a /etc/fstab
fi

echo "=== 2. Install Caddy Reverse Proxy ==="
apt-get update && apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl unzip tar
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt-get update && apt-get install -y caddy

APP_DIR="$(pwd)"

echo "=== 3. Download PocketBase v${PB_VERSION} ==="
curl -fL "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip" -o pb.zip
unzip -o pb.zip pocketbase
rm pb.zip
chmod +x pocketbase

echo "=== 4. Download GOWA (WhatsApp Gateway) ==="
mkdir -p "${APP_DIR}/gowa"
curl -fL "https://github.com{GOWA_VERSION}/whatsapp-linux-amd64.tar.gz" -o gowa.tar.gz
tar -xzf gowa.tar.gz -C "${APP_DIR}/gowa"
rm gowa.tar.gz
chmod +x "${APP_DIR}/gowa/whatsapp-linux-amd64"

echo "=== 5. Membuat Systemd Service GOWA ==="
cat <<EOF > /etc/systemd/system/gowa.service
[Unit]
Description=SIZISNUR GOWA WhatsApp Gateway
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=${APP_DIR}/gowa
EnvironmentFile=${APP_DIR}/.env
ExecStart=/bin/sh -c '${APP_DIR}/gowa/whatsapp-linux-amd64 rest --port=3000 --basic-auth=\${GOWA_BASIC_USER}:\${GOWA_BASIC_PASS} --chat-storage=false'
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

echo "=== 6. Membuat Systemd Service PocketBase ==="
cat <<EOF > /etc/systemd/system/pocketbase.service
[Unit]
Description=SIZISNUR PocketBase Service
After=network.target gowa.service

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
systemctl enable gowa pocketbase
echo "Setup selesai! Salin .env.example ke .env, isi kredensial, lalu jalankan: systemctl start gowa pocketbase"
