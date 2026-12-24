#!/bin/sh
# Sube dist/ al hosting por SFTP. No toca media/ ni .htaccess: solo escribe los
# archivos de la app y borra versiones viejas de assets/.
set -eu
: "${FTP_SERVIDOR:?Falta FTP_SERVIDOR}" "${FTP_USUARIO:?Falta FTP_USUARIO}"
: "${FTP_CARPETA:?Falta FTP_CARPETA, por ejemplo public_html/recuerdos}"
: "${FTP_HUELLA:?Falta FTP_HUELLA: la línea del servidor en known_hosts}"
[ -n "${SSH_LLAVE:-}${FTP_CLAVE:-}" ] || { echo "Falta FTP_CLAVE o SSH_LLAVE."; exit 1; }
[ -f dist/index.html ] || { echo "Falta dist/index.html: compila primero."; exit 1; }
[ ! -e dist/media ] || { echo "dist/ contiene media/: no se publica."; exit 1; }

umask 077
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
printf '%s\n' "$FTP_HUELLA" > "$tmp/known_hosts"
set -- -q -P "${FTP_PUERTO:-22}" -o BatchMode=no -o StrictHostKeyChecking=yes \
  -o UserKnownHostsFile="$tmp/known_hosts" -o NumberOfPasswordPrompts=1 -o ConnectTimeout=30
if [ -n "${SSH_LLAVE:-}" ]; then
  printf '%s\n' "$SSH_LLAVE" > "$tmp/llave"
  set -- "$@" -i "$tmp/llave" -o IdentitiesOnly=yes -o PasswordAuthentication=no
else
  # ssh pide la clave a este ayudante, que la lee del entorno.
  printf '#!/bin/sh\nprintf "%%s\\n" "$FTP_CLAVE"\n' > "$tmp/clave"
  chmod 700 "$tmp/clave"
  export FTP_CLAVE SSH_ASKPASS="$tmp/clave" SSH_ASKPASS_REQUIRE=force
  set -- "$@" -o PubkeyAuthentication=no
fi
enviar() { orden="$1"; shift; sftp "$@" -b "$orden" "$FTP_USUARIO@$FTP_SERVIDOR"; }

# index.html se reemplaza al final y de una vez: nunca queda a medio subir.
{
  echo "cd \"$FTP_CARPETA\""
  (cd dist && find . -mindepth 1 -type d | sort | sed 's|^\./||; s|.*|-mkdir "&"|')
  (cd dist && find . -type f ! -path ./index.html ! -name '.*' | sort | sed 's|^\./||; s|.*|put "dist/&" "&"|')
  echo 'put dist/index.html index.html.nuevo'
  echo 'chmod 644 index.html.nuevo'
  echo 'rename index.html.nuevo index.html'
  echo 'ls -1 assets'
} > "$tmp/subir"
enviar "$tmp/subir" "$@" > "$tmp/salida" || { cat "$tmp/salida"; echo "No se pudo publicar."; exit 1; }

grep -v '^sftp>' "$tmp/salida" | sed -nE 's|^(assets/)?(index-[A-Za-z0-9_-]+\.(js\|css))[[:space:]]*$|\2|p' |
  while read -r nombre; do
    [ -e "dist/assets/$nombre" ] || echo "rm \"assets/$nombre\""
  done > "$tmp/viejos"
if [ -s "$tmp/viejos" ]; then
  { echo "cd \"$FTP_CARPETA\""; cat "$tmp/viejos"; } > "$tmp/borrar"
  enviar "$tmp/borrar" "$@" > /dev/null
  echo "Versiones anteriores borradas: $(grep -c . "$tmp/viejos")"
fi
echo "Publicado."
