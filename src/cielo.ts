import * as THREE from 'three';
import { LUGAR } from './config';

// Cómo está el cielo ahora mismo en LUGAR, según la altura real del sol. No usa
// internet: la posición del sol se calcula con la fecha y la hora del dispositivo.

const RAD = Math.PI / 180;
const { smoothstep, lerp } = THREE.MathUtils;

// Altura del sol sobre el horizonte, en grados (negativa de noche).
export function alturaSol(fecha: Date) {
  const d = fecha.getTime() / 86_400_000 - 10957.5; // días desde el año 2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = 23.439 * RAD;
  const declinacion = Math.asin(Math.sin(e) * Math.sin(l));
  const ascension = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const sidereo = (18.697374558 + 24.06570982441908 * d) * 15 * RAD;
  const hora = sidereo + LUGAR.longitud * RAD - ascension;
  const lat = LUGAR.latitud * RAD;
  return Math.asin(Math.sin(lat) * Math.sin(declinacion) + Math.cos(lat) * Math.cos(declinacion) * Math.cos(hora)) / RAD;
}

// Para revisar otras horas: ?hora=20:45, en la hora de LUGAR.
const pedida = new URLSearchParams(location.search).get('hora')?.match(/^(\d{1,2}):(\d{2})$/);
export function ahora() {
  const fecha = new Date();
  if (!pedida) return fecha;
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: LUGAR.zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(fecha).split(':').map(Number);
  return new Date(fecha.getTime() + ((Number(pedida[1]) - partes[0]) * 60 + Number(pedida[2]) - partes[1]) * 60_000);
}

export interface Cielo {
  altura: number;
  dia: number; // 0 de noche, 1 de día
  ventana: THREE.Color; // luz que entra repartida por la ventana
  sol: number; // intensidad del sol directo
  luna: number;
  colorSol: THREE.Color;
  paisajeDia: number; // cuánto se ve el paisaje de día sobre el de noche
  tinte: THREE.Color; // color del paisaje de día
  arrebol: number; // resplandor naranja del atardecer y el amanecer
}

const NOCHE = new THREE.Color(0.06, 0.074, 0.105);
const BLANCO = new THREE.Color(1, 1, 1);
const OCASO = new THREE.Color(1, 0.66, 0.44);
const SOL_BAJO = new THREE.Color(0xff9a58);
const SOL_ALTO = new THREE.Color(0xffe0b4);

export function calcularCielo(altura: number): Cielo {
  const dia = smoothstep(altura, -5, 14);
  const ocaso = Math.exp(-(((altura - 1) / 6) ** 2));
  const tono = BLANCO.clone().lerp(OCASO, ocaso * 0.8);
  return {
    altura,
    dia,
    ventana: tono.clone().multiplyScalar(dia).add(NOCHE.clone().multiplyScalar(1 - dia)),
    sol: 2.9 * smoothstep(altura, 0, 12),
    luna: smoothstep(-altura, 5, 11),
    colorSol: SOL_BAJO.clone().lerp(SOL_ALTO, smoothstep(altura, 2, 24)),
    paisajeDia: smoothstep(altura, -10, 1),
    tinte: tono.multiplyScalar(lerp(0.16, 1, dia)),
    arrebol: 0.95 * Math.exp(-(((altura + 0.5) / 4.5) ** 2)),
  };
}
