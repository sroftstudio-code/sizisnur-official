#!/usr/bin/env bash
set -euo pipefail

PB_VERSION="0.40.6"
GOWA_VERSION="v10.7.0" # Sesuaikan dengan tag rilis terbaru di GitHub aldinokemal/go-whatsapp-web-multidevice

TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT

echo "=== 1. Membuat Swap 1GB sebagai pengaman RAM VPS ==="
if [ ! -f /swapfile ]; then
    fallocate -l 1G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' | tee -a /etc/fstab
fi

echo "=== 2. Install Caddy dengan Modul Rate Limit ==="
apt-get update && apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl unzip tar

# 1. Install paket resmi caddy terlebih dahulu agar systemd service, user 'caddy', dan folder /etc/caddy otomatis terbuat
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt-get update && apt-get install -y caddy

# 2. Deteksi arsitektur CPU (amd64 / arm64)
ARCH=$(dpkg --print-architecture)
case "$ARCH" in
  amd64|arm64) ;;
  *)
    echo "Arsitektur $ARCH tidak didukung otomatis oleh skrip ini."
    exit 1
    ;;
esac

# 3. Unduh binary Caddy kustom dengan modul rate_limit dari server resmi Caddy
DOWNLOAD_URL="https://caddyserver.com/api/download?os=linux&arch=${ARCH}&p=github.com%2Fmholt%2Fcaddy-rate-limit"
curl -fSL "$DOWNLOAD_URL" -o "$TMP_DIR/caddy_custom"

# Cek apakah hasil unduhan berupa tar.gz, zip, atau binary langsung
FILE_TYPE=$(file -b "$TMP_DIR/caddy_custom")
systemctl stop caddy

if echo "$FILE_TYPE" | grep -qi "gzip"; then
  tar -xzf "$TMP_DIR/caddy_custom" -C "$TMP_DIR" caddy
  install -m 0755 "$TMP_DIR/caddy" /usr/bin/caddy
elif echo "$FILE_TYPE" | grep -qi "zip"; then
  unzip -q "$TMP_DIR/caddy_custom" caddy -d "$TMP_DIR"
  install -m 0755 "$TMP_DIR/caddy" /usr/bin/caddy
else
  # Jika server mengembalikan binary langsung
  install -m 0755 "$TMP_DIR/caddy_custom" /usr/bin/caddy
fi

# 4. Pastikan kepemilikan & jalankan ulang layanan Caddy
chown root:root /usr/bin/caddy
systemctl daemon-reload
systemctl start caddy

# 5. Verifikasi versi dan modul rate_limit terpasang
caddy version
caddy list-modules | grep -E "rate_limit|ratelimit" || true

APP_DIR="$(pwd)"

echo "=== 3. Download PocketBase v${PB_VERSION} ==="
PB_URL="https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${ARCH}.zip"
curl -fSL "$PB_URL" -o "$TMP_DIR/pb.zip"
unzip -qo "$TMP_DIR/pb.zip" pocketbase -d "$APP_DIR"
chmod +x "${APP_DIR}/pocketbase"

echo "=== 4. Download GOWA (WhatsApp Gateway) ==="
mkdir -p "${APP_DIR}/gowa"
GOWA_VER_NUM="${GOWA_VERSION#v}"
GOWA_ZIP_URL="https://github.com/aldinokemal/go-whatsapp-web-multidevice/releases/download/${GOWA_VERSION}/whatsapp_${GOWA_VER_NUM}_linux_${ARCH}.zip"
GOWA_TGZ_URL="https://github.com/aldinokemal/go-whatsapp-web-multidevice/releases/download/${GOWA_VERSION}/whatsapp-linux-${ARCH}.tar.gz"

if curl -fsSL "$GOWA_ZIP_URL" -o "$TMP_DIR/gowa.zip"; then
  unzip -qo "$TMP_DIR/gowa.zip" -d "${APP_DIR}/gowa"
elif curl -fsSL "$GOWA_TGZ_URL" -o "$TMP_DIR/gowa.tar.gz"; then
  tar -xzf "$TMP_DIR/gowa.tar.gz" -C "${APP_DIR}/gowa"
else
  echo "Gagal mengunduh aset GOWA untuk versi ${GOWA_VERSION} (${ARCH}). Periksa nama file di halaman Releases GitHub."
  exit 1
fi

GOWA_BIN=$(find "${APP_DIR}/gowa" -maxdepth 1 -type f \( -name "whatsapp*" -o -name "go-whatsapp*" \) ! -name "*.zip" ! -name "*.tar.gz" ! -name "*.db*" | head -n 1)
if [ -z "$GOWA_BIN" ]; then
  echo "Binary GOWA tidak ditemukan di dalam ${APP_DIR}/gowa"
  exit 1
fi
chmod +x "$GOWA_BIN"
ln -sf "$GOWA_BIN" "${APP_DIR}/gowa/whatsapp-linux-amd64"

echo "=== 5. Membuat Systemd Service GOWA ==="
cat <<EOF > /etc/systemd/system/gowa.service
[Unit]
Description=SIZISNUR GOWA WhatsApp Gateway
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=${APP_DIR}/gowa
EnvironmentFile=-${APP_DIR}/.env
ExecStart=${APP_DIR}/gowa/whatsapp-linux-amd64 rest --port=3000 --basic-auth=\${GOWA_BASIC_USER}:\${GOWA_BASIC_PASS} --chat-storage=false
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
Wants=gowa.service

[Service]
Type=simple
User=root
WorkingDirectory=${APP_DIR}
EnvironmentFile=-${APP_DIR}/.env
ExecStart=${APP_DIR}/pocketbase serve --http=127.0.0.1:8090
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable gowa pocketbase
echo "Setup selesai! Pastikan ${APP_DIR}/.env sudah dibuat dan diisi kredensialnya, lalu jalankan: systemctl start gowa pocketbase"
