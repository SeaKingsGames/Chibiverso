#!/usr/bin/env bash
# Prepara el droplet para que GitHub lo actualice solo cada vez que cambie el servidor.
# Crea una llave que SOLO puede ejecutar la actualización (no da acceso a la consola)
# y la muestra para pegarla en GitHub como secreto.
#
# Uso, dentro de la carpeta servidor del repo:
#   sudo bash preparar-auto-actualizacion.sh chibiverso.duckdns.org
set -euo pipefail

DOMINIO="${1:?Escribe el dominio, por ejemplo: sudo bash preparar-auto-actualizacion.sh chibiverso.duckdns.org}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
LLAVE="$(mktemp -d)/chibiverso_deploy"
AUTORIZADAS="$HOME/.ssh/authorized_keys"

mkdir -p "$HOME/.ssh" && chmod 700 "$HOME/.ssh"
touch "$AUTORIZADAS" && chmod 600 "$AUTORIZADAS"

ssh-keygen -q -t ed25519 -N "" -C "github-chibiverso" -f "$LLAVE"
sed -i '/github-chibiverso/d' "$AUTORIZADAS"   # quita una llave anterior de este mismo uso
# deja el código igual que en GitHub (servidor/datos no se toca: no está en git)
echo "command=\"cd $REPO && git fetch -q origin main && git reset -q --hard origin/main && bash servidor/instalar-droplet.sh $DOMINIO\",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty $(cat "$LLAVE.pub")" >> "$AUTORIZADAS"

echo
echo "================ COPIA DESDE AQUÍ ================"
cat "$LLAVE"
echo "================ HASTA AQUÍ ======================"
rm -rf "$(dirname "$LLAVE")"
echo
echo "Copia todo el bloque de arriba, incluidas las líneas -----BEGIN y -----END."
echo "En GitHub: repo Chibiverso › Settings › Secrets and variables › Actions › New repository secret"
echo "  Name:   DROPLET_SSH_KEY"
echo "  Secret: (pega el bloque)"
echo
echo "Esta llave solo sirve para actualizar el juego. Si algún día quieres cambiarla, vuelve a correr este script."
