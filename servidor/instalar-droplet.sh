#!/usr/bin/env bash
# Instala (o actualiza) el servidor de Chibiverso en un droplet Ubuntu de DigitalOcean.
# Deja el juego corriendo con pm2 y con HTTPS automático (Caddy), para que el
# cliente en Vercel pueda conectarse por wss://.
#
# Uso, dentro de la carpeta servidor del repo:
#   sudo bash instalar-droplet.sh juego.seakingsstudios.com
set -euo pipefail

DOMINIO="${1:?Escribe el dominio, por ejemplo: sudo bash instalar-droplet.sh juego.seakingsstudios.com}"
PUERTO="${PORT:-2567}"
DIR="$(cd "$(dirname "$0")" && pwd)"

echo "== Node.js (22.13 o más nuevo, trae SQLite incluido)"
if ! command -v node >/dev/null || [ "$(node -p 'const [a,b]=process.versions.node.split(".").map(Number); (a>22||(a===22&&b>=13))?1:0')" != 1 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node -v

echo "== Dependencias del servidor"
cd "$DIR"
# npm ci instala exactamente lo del package-lock.json sin reescribirlo (así git pull nunca choca)
npm ci --omit=dev || npm install --omit=dev --no-save

echo "== pm2 (mantiene el servidor prendido y lo reinicia si el droplet se reinicia)"
command -v pm2 >/dev/null || npm install -g pm2
# se vuelve a crear para que tome siempre las opciones actuales; el progreso
# de los jugadores vive en servidor/datos y no se toca
pm2 delete chibiverso >/dev/null 2>&1 || true
PORT="$PUERTO" pm2 start src/index.js --name chibiverso --node-args="--disable-warning=ExperimentalWarning" --kill-timeout 8000
pm2 save
pm2 startup systemd -u "$(whoami)" --hp "$HOME" >/dev/null 2>&1 || true

echo "== Caddy (HTTPS automático)"
OCUPADO="$(ss -ltnpH 2>/dev/null | grep -E ':(80|443)\s' | grep -v caddy || true)"
if [ -n "$OCUPADO" ]; then
  echo "Ojo: otro programa ya usa el puerto 80 o 443 (por ejemplo nginx)."
  echo "El juego ya corre en el puerto $PUERTO; agrega un proxy hacia él en ese programa (ver LEEME)."
  exit 0
fi
if ! command -v caddy >/dev/null; then
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi
if ! grep -q "^$DOMINIO" /etc/caddy/Caddyfile 2>/dev/null; then
  printf '\n%s {\n\treverse_proxy localhost:%s\n}\n' "$DOMINIO" "$PUERTO" >> /etc/caddy/Caddyfile
fi
systemctl reload caddy 2>/dev/null || systemctl restart caddy

if command -v ufw >/dev/null && ufw status | grep -q active; then
  ufw allow 80/tcp >/dev/null
  ufw allow 443/tcp >/dev/null
fi

echo
echo "Listo. El servidor del juego queda en: wss://$DOMINIO"
echo "En Vercel pon la variable VITE_SERVIDOR=wss://$DOMINIO y vuelve a desplegar."
