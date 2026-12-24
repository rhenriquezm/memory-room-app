import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pelo } from './texturas';

type V3 = [number, number, number];
interface Parte { color: number; pos: V3; tam: V3; giro?: V3 }

const CAPAS = 7;
const LARGO_PELO = 0.0065;
const texturaPelo = pelo();
texturaPelo.repeat.set(4, 2);

const base = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xb8b8b8 });
// Capas cada vez más ralas y claras: juntas se ven como pelaje.
const capas = Array.from({ length: CAPAS }, (_, i) => {
  const k = (i + 1) / CAPAS;
  return new THREE.MeshLambertMaterial({
    vertexColors: true,
    color: new THREE.Color().setScalar(0.72 + 0.4 * k),
    alphaMap: texturaPelo,
    alphaTest: 0.25 + 0.5 * k,
  });
});
const brillante = new THREE.MeshPhongMaterial({ color: 0x15100e, specular: 0xffffff, shininess: 120 });

function geometria(partes: Parte[], extra: number) {
  return mergeGeometries(partes.map(({ color, pos, tam, giro = [0, 0, 0] }) => {
    const g = new THREE.SphereGeometry(1, 24, 16);
    g.scale(tam[0] + extra, tam[1] + extra, tam[2] + extra);
    g.rotateX(giro[0]).rotateY(giro[1]).rotateZ(giro[2]);
    g.translate(...pos);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const colores = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colores.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colores, 3));
    return g;
  }));
}

function armar(partes: Parte[], duras: Omit<Parte, 'color'>[]) {
  const grupo = new THREE.Group();
  const cuerpo = new THREE.Mesh(geometria(partes, 0), base);
  cuerpo.castShadow = true;
  grupo.add(cuerpo);
  capas.forEach((m, i) => grupo.add(new THREE.Mesh(geometria(partes, (LARGO_PELO * (i + 1)) / CAPAS), m)));
  grupo.add(new THREE.Mesh(geometria(duras.map((d) => ({ ...d, color: 0 })), 0), brillante));
  return grupo;
}

const par = (f: (s: number) => Parte) => [f(-1), f(1)];

export function caballito() {
  const CAFE = 0x7d4022;
  const BLANCO = 0xf2ece1;
  const NEGRO = 0x211c1b;
  const crin: Parte[] = Array.from({ length: 6 }, (_, i) => {
    const a = -0.35 + i * 0.42;
    return { color: 0x8f4a26, pos: [0, 0.2 + 0.058 * Math.cos(a), -0.002 - 0.058 * Math.sin(a)], tam: [0.014, 0.02, 0.018], giro: [-a, 0, 0] };
  });
  return armar([
    { color: BLANCO, pos: [0, 0.078, -0.005], tam: [0.064, 0.074, 0.056] },
    { color: NEGRO, pos: [-0.034, 0.088, 0.012], tam: [0.038, 0.042, 0.042] },
    { color: CAFE, pos: [0, 0.2, 0], tam: [0.05, 0.052, 0.052] },
    { color: BLANCO, pos: [0, 0.182, 0.045], tam: [0.036, 0.034, 0.042], giro: [0.25, 0, 0] },
    { color: BLANCO, pos: [0, 0.215, 0.03], tam: [0.018, 0.034, 0.026] },
    ...par((s) => ({ color: NEGRO, pos: [s * 0.034, 0.256, -0.004], tam: [0.012, 0.024, 0.009], giro: [0, 0, -s * 0.3] })),
    ...par((s) => ({ color: s < 0 ? NEGRO : BLANCO, pos: [s * 0.062, 0.095, 0.03], tam: [0.021, 0.042, 0.022], giro: [-0.6, 0, s * 0.3] })),
    ...par((s) => ({ color: CAFE, pos: [s * 0.045, 0.028, 0.06], tam: [0.027, 0.027, 0.046], giro: [0, s * 0.3, 0] })),
    ...par((s) => ({ color: 0x4d2716, pos: [s * 0.056, 0.03, 0.1], tam: [0.026, 0.028, 0.012], giro: [0, s * 0.3, 0] })),
    ...crin,
  ], [-1, 1].flatMap((s): Omit<Parte, 'color'>[] => [
    { pos: [s * 0.037, 0.214, 0.039], tam: [0.0085, 0.0095, 0.0085] },
    { pos: [s * 0.013, 0.188, 0.0935], tam: [0.0035, 0.003, 0.003] },
  ]));
}

export function osito() {
  const MIEL = 0xc08e55;
  const CREMA = 0xf0dcb8;
  return armar([
    { color: MIEL, pos: [0, 0.08, 0], tam: [0.066, 0.075, 0.058] },
    { color: CREMA, pos: [0, 0.078, 0.022], tam: [0.046, 0.054, 0.042] },
    { color: MIEL, pos: [0, 0.196, 0.004], tam: [0.06, 0.054, 0.054] },
    { color: CREMA, pos: [0, 0.182, 0.05], tam: [0.028, 0.022, 0.024] },
    ...par((s) => ({ color: MIEL, pos: [s * 0.048, 0.242, 0], tam: [0.022, 0.022, 0.012] })),
    ...par((s) => ({ color: CREMA, pos: [s * 0.048, 0.241, 0.009], tam: [0.013, 0.013, 0.007] })),
    ...par((s) => ({ color: MIEL, pos: [s * 0.07, 0.1, 0.026], tam: [0.022, 0.044, 0.023], giro: [-0.7, 0, s * 0.35] })),
    ...par((s) => ({ color: MIEL, pos: [s * 0.047, 0.03, 0.055], tam: [0.03, 0.03, 0.045], giro: [0, s * 0.3, 0] })),
    ...par((s) => ({ color: CREMA, pos: [s * 0.06, 0.032, 0.096], tam: [0.02, 0.021, 0.008], giro: [0, s * 0.3, 0] })),
  ], [
    { pos: [-0.023, 0.21, 0.055], tam: [0.008, 0.009, 0.007] },
    { pos: [0.023, 0.21, 0.055], tam: [0.008, 0.009, 0.007] },
    { pos: [0, 0.193, 0.078], tam: [0.01, 0.007, 0.006] },
  ]);
}
