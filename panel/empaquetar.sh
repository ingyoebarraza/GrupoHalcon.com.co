#!/bin/sh
# Compila el panel y crea un solo ZIP con el sitio web y el panel, que se
# extrae en la carpeta principal de cPanel (la que contiene a public_html).
set -e
cd "$(dirname "$0")"
panel="$PWD"
salida="${1:-$panel/grupohalcon-sitio-y-panel.zip}"
(cd fuente && npm ci --no-audit --no-fund && npm run build)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R servidor/public_html servidor/halcon_privado "$tmp/"
rm -rf "$tmp/halcon_privado/datos" "$tmp/halcon_privado/sesiones" "$tmp/halcon_privado/instalar.txt"
(cd .. && cp -R index.html robots.txt sitemap.xml css img js pages "$tmp/public_html/")
rm -f "$salida"
(cd "$tmp" && zip -qr "$salida" public_html halcon_privado)
echo "Listo: $salida"
