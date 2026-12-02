#!/usr/bin/env bash
# Instala o actualiza el backend de InspectaApp en una instancia EC2 con Amazon Linux 2023.
# Se ejecuta EN EL SERVIDOR, después de copiar backend.tar.gz a /tmp:
#   sudo bash /tmp/instalar-servidor.sh
# La base de datos (data/) y las fotos (uploads/) se conservan entre actualizaciones.
set -euo pipefail

APP_DIR=/opt/inspecta/backend
PAQUETE=/tmp/backend.tar.gz
CARNE="${CARNE:-0858}"

# 1. Node.js 24 (incluye node:sqlite)
if ! node --version 2>/dev/null | grep -q '^v24'; then
  dnf install -y nodejs24 nodejs24-npm
  alternatives --set node /usr/bin/node-24 2>/dev/null || true
fi

# 2. Usuario de sistema sin login para ejecutar la API
id inspecta &>/dev/null || useradd --system --home-dir /opt/inspecta --shell /sbin/nologin inspecta

# 3. Código: se reemplaza src/ y package*.json, se conservan data/, uploads/ y .env
mkdir -p "$APP_DIR"
tar -xzf "$PAQUETE" -C "$APP_DIR"
mkdir -p "$APP_DIR/data" "$APP_DIR/uploads"

# 4. .env solo la primera vez (secreto JWT aleatorio)
if [ ! -f "$APP_DIR/.env" ]; then
  cat > "$APP_DIR/.env" <<EOF
PORT=80
JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRACION=8h
CARNE=${CARNE}
EOF
  chmod 600 "$APP_DIR/.env"
fi

# 5. Dependencias de producción
cd "$APP_DIR"
npm ci --omit=dev --no-audit --no-fund

chown -R inspecta:inspecta /opt/inspecta

# 6. Servicio systemd
cp "$APP_DIR/deploy/inspecta-backend.service" /etc/systemd/system/inspecta-backend.service
systemctl daemon-reload
systemctl enable inspecta-backend
systemctl restart inspecta-backend
sleep 2
systemctl --no-pager --lines=8 status inspecta-backend
