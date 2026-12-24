#!/bin/sh
# Enlaza el visor con el servidor local (puerto 5180), por Wi-Fi o por cable.
#   npm run visor              usa el visor que ya esté conectado
#   npm run visor -- <IP>      reconecta por Wi-Fi
#   npm run visor -- wifi      con el cable puesto, activa el Wi-Fi
set -e
PUERTO=5180
por_usb() { adb devices | awk '$2=="device" && $1 !~ /:/ {print $1; exit}'; }
por_wifi() { adb devices | awk '$2=="device" && $1 ~ /:5555$/ {print $1; exit}'; }

destino="$1"
if [ "$destino" = wifi ]; then
  usb=$(por_usb)
  [ -n "$usb" ] || { echo "Conecta el visor por cable y acepta la depuración."; exit 1; }
  destino=$(adb -s "$usb" shell ip -f inet addr show wlan0 | awk '/inet /{split($2,a,"/"); print a[1]}')
  [ -n "$destino" ] || { echo "El visor no está en una red Wi-Fi."; exit 1; }
  adb -s "$usb" tcpip 5555
  sleep 3
fi
[ -z "$destino" ] || adb connect "$destino:5555"

visor=$(por_wifi)
[ -n "$visor" ] || visor=$(por_usb)
[ -n "$visor" ] || { echo "No hay visor autorizado. Acepta el aviso en el visor y repite."; exit 1; }
adb -s "$visor" reverse tcp:$PUERTO tcp:$PUERTO >/dev/null
adb -s "$visor" shell am start -a android.intent.action.VIEW -d "http://localhost:$PUERTO/" com.oculus.browser >/dev/null
echo "Listo: app abierta en el visor ($visor)."
