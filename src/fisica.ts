import * as THREE from 'three';
import { ALTO_PUERTA, CLOSET, HUECO_PUERTA, ROOM } from './config';
import { COMODA, FONDO_REPISA, REPISAS } from './medidas';

// Física sencilla de una pelota: gravedad, rebotes y rodado contra cajas fijas.

const W = ROOM.ancho / 2;
const L = ROOM.largo / 2;
const F = ROOM.fondoPuerta;
const X_CLOSET = W - CLOSET.ancho;
const X_HUECO = -W + HUECO_PUERTA;

const caja = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));

// Ventana y dirección de los rayos del sol. También los usa scripts/hornear.mjs.
export const VENTANA = { x0: -0.95, x1: 0.35, y0: 1.135, y1: 2.385 };
export const SOL: [number, number, number] = [0.2, -0.72, 0.75];

// Centro de la luz del techo.
export const LAMPARA: [number, number, number] = [0, ROOM.alto - 0.1, 0];

export const FIJAS = [
  caja(W - 0.99, W, 0, 0.52, -L, -L + 1.95), // cama
  caja(-W, -W + COMODA.fondo, 0, COMODA.alto, COMODA.z0, COMODA.z1),
  caja(-W, -W + 0.28, COMODA.alto, COMODA.alto + 0.24, COMODA.z0 + 0.04, COMODA.z1), // lo que hay sobre la cómoda
  ...REPISAS.map(({ z, y, largo }) => caja(-W, -W + FONDO_REPISA, y - 0.015, y + 0.015, z - largo / 2, z + largo / 2)),
  caja(X_HUECO, X_CLOSET, 0, ROOM.alto, L, L + F), // muro entre la puerta y el clóset
  caja(X_CLOSET, W, 0, ROOM.alto, L + F - 0.04, L + F + 0.1), // fondo del clóset
  caja(X_CLOSET, W, CLOSET.alto, ROOM.alto, L, L + F), // sobre el clóset
];
// La hoja de la puerta, abierta y cerrada.
export const PUERTA_ABIERTA = caja(-W, -W + 0.23, 0, ALTO_PUERTA, L + F - HUECO_PUERTA + 0.1, L + F);
export const PUERTA_CERRADA = caja(-W, X_HUECO, 0, ALTO_PUERTA, L + F - 0.017, L + F + 0.023);
export const HOJAS_CLOSET = [
  caja(X_CLOSET, W - CLOSET.ancho / 2, 0, CLOSET.alto, L - 0.02, L + 0.01),
  caja(W - CLOSET.ancho / 2, W, 0, CLOSET.alto, L - 0.02, L + 0.01),
];

const GRAVEDAD = 9.8;
const REBOTE = 0.62;
const VEL_MAX = 6;
const PASO = 1 / 180;

export class Pelota {
  readonly velocidad = new THREE.Vector3();
  readonly giro = new THREE.Quaternion();
  quieta = true;
  private lento = 0;

  constructor(
    readonly centro: THREE.Vector3,
    readonly radio: number,
    private extras: () => THREE.Box3[], // lo que se abre y se cierra
    private alRebotar: (fuerza: number) => void,
  ) {}

  lanzar(v: THREE.Vector3) {
    this.velocidad.copy(v).clampLength(0, VEL_MAX);
    this.quieta = false;
    this.lento = 0;
  }

  private obstaculos() {
    return [...FIJAS, ...this.extras()];
  }

  // Altura de lo que hay justo debajo, para dibujar la sombra.
  apoyo() {
    let y = 0;
    for (const { min, max } of this.obstaculos()) {
      const { x, z } = this.centro;
      if (x > min.x && x < max.x && z > min.z && z < max.z && max.y <= this.centro.y) y = Math.max(y, max.y);
    }
    return y;
  }

  actualizar(dt: number) {
    if (this.quieta) return;
    const cajas = this.obstaculos();
    const pasos = Math.max(1, Math.ceil(dt / PASO));
    for (let i = 0; i < pasos; i++) this.paso(dt / pasos, cajas);
    this.lento = this.velocidad.lengthSq() < 0.0025 ? this.lento + dt : 0;
    if (this.lento > 0.4) {
      this.quieta = true;
      this.velocidad.set(0, 0, 0);
    }
  }

  private paso(h: number, cajas: THREE.Box3[]) {
    const { centro: c, velocidad: v, radio: r } = this;
    v.y -= GRAVEDAD * h;
    c.addScaledVector(v, h);

    for (const b of cajas) {
      const cerca = b.clampPoint(c, new THREE.Vector3());
      const n = c.clone().sub(cerca);
      const d = n.length();
      if (d >= r) continue;
      if (d > 1e-6) {
        this.chocar(n.divideScalar(d), r - d, h);
        continue;
      }
      // El centro quedó dentro: sale por la cara más cercana.
      const salidas: [number, THREE.Vector3][] = [
        [c.x - b.min.x, new THREE.Vector3(-1, 0, 0)], [b.max.x - c.x, new THREE.Vector3(1, 0, 0)],
        [b.max.y - c.y, new THREE.Vector3(0, 1, 0)],
        [c.z - b.min.z, new THREE.Vector3(0, 0, -1)], [b.max.z - c.z, new THREE.Vector3(0, 0, 1)],
      ];
      const [hondo, cara] = salidas.reduce((a, s) => (s[0] < a[0] ? s : a));
      this.chocar(cara, hondo + r, h);
    }

    // Límites de la habitación.
    const limite = (d: number, x: number, y: number, z: number) => {
      if (d < r) this.chocar(new THREE.Vector3(x, y, z), r - d, h);
    };
    limite(c.y, 0, 1, 0);
    limite(ROOM.alto - c.y, 0, -1, 0);
    limite(c.x + W, 1, 0, 0);
    limite(W - c.x, -1, 0, 0);
    limite(c.z + L, 0, 0, 1);
    limite(L + F - c.z, 0, 0, -1);
  }

  private chocar(n: THREE.Vector3, hondo: number, h: number) {
    const { centro, velocidad: v, radio } = this;
    centro.addScaledVector(n, hondo);
    const vn = v.dot(n);
    if (vn < 0) {
      const fuerza = -vn;
      v.addScaledVector(n, fuerza * (fuerza > 0.35 ? 1 + REBOTE : 1));
      if (fuerza > 0.35) this.alRebotar(fuerza);
    }
    // Roce al rodar, y giro que acompaña al movimiento.
    const roce = Math.exp(-0.9 * h);
    const tangente = v.clone().addScaledVector(n, -v.dot(n));
    v.addScaledVector(tangente, roce - 1);
    const rapidez = tangente.length();
    if (rapidez > 1e-4) {
      const eje = n.clone().cross(tangente).normalize();
      this.giro.premultiply(new THREE.Quaternion().setFromAxisAngle(eje, (rapidez * h) / radio)).normalize();
    }
  }
}
