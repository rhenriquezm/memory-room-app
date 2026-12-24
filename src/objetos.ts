import * as THREE from 'three';
import { pieza } from './room';

// Recuerdos y ropa hechos por código. Todos se apoyan en y = 0 y miran hacia z+.

const mat = (color: number) => new THREE.MeshLambertMaterial({ color });
const plastico = (color: number) => new THREE.MeshPhongMaterial({ color, specular: 0x555555, shininess: 60 });

function malla(padre: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  padre.add(o);
  return o;
}

export function sonajero() {
  const g = new THREE.Group();
  const cuerpo = new THREE.Group();
  cuerpo.rotation.x = Math.PI / 2;
  cuerpo.position.y = 0.032;
  g.add(cuerpo);
  malla(cuerpo, new THREE.SphereGeometry(0.032, 28, 20), plastico(0xf2b8c6), 0, 0.055, 0);
  malla(cuerpo, new THREE.TorusGeometry(0.032, 0.005, 12, 32), plastico(0xffe08a), 0, 0.055, 0).rotation.x = Math.PI / 2;
  malla(cuerpo, new THREE.CylinderGeometry(0.007, 0.007, 0.07, 16), plastico(0xffffff), 0, -0.005, 0);
  malla(cuerpo, new THREE.TorusGeometry(0.024, 0.007, 14, 32), plastico(0x8ec9d6), 0, -0.06, 0);
  return g;
}

export function zapatitos() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const z = new THREE.Group();
    z.position.x = s * 0.034;
    z.rotation.y = s * 0.12;
    g.add(z);
    pieza(z, mat(0xf4efe6), 0.05, 0.012, 0.1, 0, 0.006, 0, 0.006);
    malla(z, new THREE.SphereGeometry(1, 24, 16), mat(0x7fa8c9), 0, 0.018, 0.018).scale.set(0.024, 0.022, 0.032);
    malla(z, new THREE.CylinderGeometry(0.021, 0.024, 0.045, 24, 1, true),
      new THREE.MeshLambertMaterial({ color: 0x7fa8c9, side: THREE.DoubleSide }), 0, 0.034, -0.022);
    malla(z, new THREE.TorusGeometry(0.021, 0.004, 10, 28), mat(0xf4efe6), 0, 0.057, -0.022).rotation.x = Math.PI / 2;
    for (const k of [0, 1]) pieza(z, mat(0xffffff), 0.026, 0.003, 0.004, 0, 0.041 - k * 0.003, 0.008 + k * 0.011, 0.001);
  }
  return g;
}

export function pelota() {
  const g = new THREE.Group();
  const colores = [0xe8705f, 0xf7f1e4, 0xf2c14e, 0xf7f1e4, 0x5b9fbf, 0xf7f1e4];
  const giro = new THREE.Group();
  giro.position.y = 0.09;
  giro.rotation.set(0.5, 0, 0.35);
  g.add(giro);
  colores.forEach((c, i) => malla(giro,
    new THREE.SphereGeometry(0.09, 10, 24, (i * Math.PI) / 3, Math.PI / 3), plastico(c)));
  return g;
}

type Punto = [number, number];

function tela(padre: THREE.Object3D, color: number, puntos: Punto[], grosor: number, z = 0) {
  const forma = new THREE.Shape(puntos.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: grosor, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 3,
  });
  return malla(padre, geo, mat(color), 0, 0, z - grosor / 2);
}

const espejo = (p: Punto[]): Punto[] => [...p, ...p.map(([x, y]): Punto => [-x, y]).reverse()];

function percha(padre: THREE.Object3D, y: number) {
  const m = plastico(0xf7f7f5);
  for (const s of [-1, 1]) {
    pieza(padre, m, 0.12, 0.007, 0.007, s * 0.055, y - 0.018, 0, 0.003).rotation.z = -s * 0.32;
  }
  malla(padre, new THREE.TorusGeometry(0.016, 0.0025, 8, 20, Math.PI * 1.4), m, 0, y + 0.03, 0).rotation.z = -0.6;
}

// Prenda de bebé colgada en su percha.
export function prenda(color: number, puno: number) {
  const g = new THREE.Group();
  tela(g, color, espejo([[0.03, 0.36], [0.075, 0.35], [0.15, 0.25], [0.115, 0.215], [0.08, 0.255], [0.085, 0.1], [0.045, 0.05]]), 0.02);
  for (const s of [-1, 1]) pieza(g, mat(puno), 0.05, 0.016, 0.042, s * 0.136, 0.232, 0, 0.005).rotation.z = s * 0.75;
  malla(g, new THREE.TorusGeometry(0.03, 0.006, 10, 24), mat(puno), 0, 0.358, 0).scale.set(1, 0.5, 1);
  percha(g, 0.385);
  return g;
}

// Disfraz de elfo, como el de las fotos.
export function disfrazElfo() {
  const VERDE = 0x159447;
  const ROJO = 0xc8202f;
  const g = new THREE.Group();
  tela(g, VERDE, espejo([[0.03, 0.42], [0.075, 0.41], [0.155, 0.31], [0.12, 0.275], [0.082, 0.31], [0.088, 0.17]]), 0.022);
  tela(g, VERDE, espejo([[0.086, 0.18], [0.095, 0.03], [0.02, 0.03], [0.008, 0.11]]), 0.02);
  for (const s of [-1, 1]) {
    pieza(g, mat(ROJO), 0.056, 0.022, 0.046, s * 0.14, 0.292, 0, 0.006).rotation.z = s * 0.77;
    pieza(g, mat(ROJO), 0.088, 0.024, 0.044, s * 0.058, 0.022, 0, 0.006);
  }
  // Cuello en picos, cinturón con hebilla y botones.
  const cuello: Punto[] = [[-0.075, 0.415]];
  for (let i = 0; i < 5; i++) cuello.push([-0.066 + i * 0.033, 0.37], [-0.045 + i * 0.03, 0.392]);
  cuello.push([0.075, 0.415]);
  tela(g, ROJO, cuello, 0.034);
  pieza(g, mat(0x1c1a1a), 0.192, 0.026, 0.046, 0, 0.205, 0, 0.005);
  pieza(g, plastico(0xd8b04a), 0.036, 0.034, 0.004, 0, 0.205, 0.025, 0.002);
  pieza(g, mat(0x1c1a1a), 0.022, 0.02, 0.005, 0, 0.205, 0.026, 0.002);
  for (const y of [0.35, 0.315, 0.28]) malla(g, new THREE.SphereGeometry(0.008, 14, 10), mat(ROJO), 0, y, 0.021);
  percha(g, 0.445);
  return g;
}

export function ropaDoblada(colores: number[]) {
  const g = new THREE.Group();
  colores.forEach((c, i) => {
    pieza(g, mat(c), 0.17, 0.022, 0.2, 0, 0.011 + i * 0.022, 0, 0.01).rotation.y = (i % 2 ? 1 : -1) * 0.03;
  });
  return g;
}
