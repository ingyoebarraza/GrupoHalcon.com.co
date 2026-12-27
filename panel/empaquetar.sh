#!/bin/sh
# Compila el panel y crea el ZIP que se extrae en la carpeta principal de cPanel.
set -e
cd "$(dirname "$0")"
salida="${1:-$PWD/panel-halcon-cpanel.zip}"
(cd fuente && npm ci --no-audit --no-fund && npm run build)
rm -f "$salida"
cd servidor
zip -qr "$salida" public_html/panel halcon_privado -x '*/datos/*' '*/sesiones/*' '*/instalar.txt'
echo "Listo: $salida"
