import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pelo } from './texturas';

type V3 = [number, number, number];
interface Parte { color: number; pos: V3; tam: V3; giro?: V3 }

const CAPAS = 5;
const LARGO_PELO = 0.0055;
const texturaPelo = pelo();
texturaPelo.repeat.set(4, 2);

const base = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xc4c4c4 });
// Capas cada vez más ralas y claras: juntas se ven como pelaje.
const capas = Array.from({ length: CAPAS }, (_, i) => {
  const k = (i + 1) / CAPAS;
  return new THREE.MeshLambertMaterial({
    vertexColors: true,
    color: new THREE.Color().setScalar(0.78 + 0.32 * k),
    alphaMap: texturaPelo,
    alphaTest: 0.22 + 0.48 * k,
  });
});
const satinado = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x555555, shininess: 45 });
const tejido = new THREE.MeshLambertMaterial({ vertexColors: true });
const ojos = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 120 });

function geometria(partes: Parte[], extra: number, fino: boolean) {
  return mergeGeometries(partes.map(({ color, pos, tam, giro = [0, 0, 0] }) => {
    const g = new THREE.SphereGeometry(1, fino ? 28 : 18, fino ? 18 : 12);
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

function armar(tipo: 'pelo' | 'satinado' | 'tejido', partes: Parte[], duras: Parte[]) {
  const grupo = new THREE.Group();
  const conPelo = tipo === 'pelo';
  const cuerpo = new THREE.Mesh(geometria(partes, 0, !conPelo), conPelo ? base : tipo === 'satinado' ? satinado : tejido);
  cuerpo.castShadow = true;
  grupo.add(cuerpo);
  if (conPelo) capas.forEach((m, i) => grupo.add(new THREE.Mesh(geometria(partes, (LARGO_PELO * (i + 1)) / CAPAS, false), m)));
  if (duras.length) grupo.add(new THREE.Mesh(geometria(duras, 0, false), ojos));
  return grupo;
}

const par = (f: (s: number) => Parte) => [f(-1), f(1)];
const OSCURO = 0x15100e;
const dosOjos = (x: number, y: number, z: number, r = 0.008): Parte[] =>
  par((s) => ({ color: OSCURO, pos: [s * x, y, z], tam: [r, r * 1.1, r * 0.8] }));

const BLANCO = 0xf4efe6;
const NEGRO = 0x24201f;

export function vaquita() {
  return armar('pelo', [
    { color: BLANCO, pos: [0, 0.075, 0], tam: [0.06, 0.072, 0.052] },
    { color: 0xe9a9ae, pos: [0, 0.055, 0.03], tam: [0.034, 0.036, 0.03] },
    { color: BLANCO, pos: [0, 0.196, 0.004], tam: [0.052, 0.05, 0.05] },
    { color: NEGRO, pos: [-0.026, 0.21, 0.03], tam: [0.025, 0.024, 0.024] },
    { color: 0xd9bd98, pos: [0, 0.176, 0.042], tam: [0.036, 0.027, 0.03] },
    ...par((s) => ({ color: NEGRO, pos: [s * 0.054, 0.236, -0.002], tam: [0.024, 0.013, 0.01], giro: [0, 0, s * 0.75] })),
    ...par((s) => ({ color: 0xe59aa2, pos: [s * 0.054, 0.234, 0.007], tam: [0.015, 0.007, 0.005], giro: [0, 0, s * 0.75] })),
    ...par((s) => ({ color: s < 0 ? NEGRO : BLANCO, pos: [s * 0.062, 0.1, 0.024], tam: [0.021, 0.042, 0.022], giro: [-0.6, 0, s * 0.35] })),
    ...par((s) => ({ color: s < 0 ? BLANCO : NEGRO, pos: [s * 0.045, 0.028, 0.055], tam: [0.026, 0.026, 0.044], giro: [0, s * 0.3, 0] })),
    ...par((s) => ({ color: 0xa9774c, pos: [s * 0.057, 0.03, 0.094], tam: [0.024, 0.025, 0.012], giro: [0, s * 0.3, 0] })),
  ], [
    ...dosOjos(0.024, 0.212, 0.052),
    ...par((s) => ({ color: 0x8a6446, pos: [s * 0.012, 0.18, 0.073], tam: [0.0035, 0.0045, 0.003] })),
  ]);
}

export function caballito() {
  const CAFE = 0x86482a;
  const crin: Parte[] = Array.from({ length: 5 }, (_, i) => {
    const a = -0.3 + i * 0.42;
    return { color: 0xa65f38, pos: [0, 0.155 + 0.062 * Math.cos(a), -0.002 - 0.06 * Math.sin(a)], tam: [0.017, 0.022, 0.02], giro: [-a, 0, 0] };
  });
  // Recostado, con la cabeza grande hacia adelante.
  return armar('pelo', [
    { color: CAFE, pos: [0, 0.06, -0.012], tam: [0.06, 0.058, 0.05] },
    { color: CAFE, pos: [0, 0.155, 0.006], tam: [0.056, 0.054, 0.05] },
    { color: CAFE, pos: [0, 0.115, 0.042], tam: [0.042, 0.052, 0.036], giro: [-0.35, 0, 0] },
    { color: BLANCO, pos: [0, 0.135, 0.057], tam: [0.016, 0.066, 0.028], giro: [-0.35, 0, 0] },
    { color: BLANCO, pos: [0, 0.082, 0.062], tam: [0.034, 0.024, 0.026] },
    ...par((s) => ({ color: CAFE, pos: [s * 0.044, 0.206, -0.002], tam: [0.014, 0.024, 0.009], giro: [0, 0, -s * 0.5] })),
    ...par((s) => ({ color: CAFE, pos: [s * 0.062, 0.028, 0.045], tam: [0.024, 0.025, 0.044], giro: [0, s * 0.35, 0] })),
    ...par((s) => ({ color: 0x47291c, pos: [s * 0.077, 0.029, 0.084], tam: [0.024, 0.026, 0.013], giro: [0, s * 0.35, 0] })),
    ...crin,
  ], [
    ...dosOjos(0.037, 0.152, 0.049),
    ...par((s) => ({ color: 0x5a3b2c, pos: [s * 0.013, 0.086, 0.0885], tam: [0.004, 0.003, 0.003] })),
  ]);
}

export function gallito() {
  const TEJA = 0xc4672e;
  const ROJO = 0xc92a2f;
  return armar('tejido', [
    { color: TEJA, pos: [0, 0.092, 0], tam: [0.05, 0.075, 0.046] },
    { color: 0xe8d3b0, pos: [0, 0.042, 0.002], tam: [0.053, 0.042, 0.049] },
    { color: ROJO, pos: [0, 0.166, 0.014], tam: [0.01, 0.016, 0.014] },
    { color: ROJO, pos: [0, 0.174, -0.004], tam: [0.01, 0.02, 0.014] },
    { color: ROJO, pos: [0, 0.164, -0.022], tam: [0.01, 0.017, 0.013] },
    { color: ROJO, pos: [0, 0.084, 0.05], tam: [0.008, 0.013, 0.007] },
    ...par((s) => ({ color: 0xa9521f, pos: [s * 0.05, 0.078, -0.004], tam: [0.011, 0.034, 0.026], giro: [0.3, 0, s * 0.15] })),
    ...par((s) => ({ color: 0xffffff, pos: [s * 0.022, 0.12, 0.037], tam: [0.0165, 0.0165, 0.009], giro: [-0.2, s * 0.35, 0] })),
    { color: 0xf0b13a, pos: [0, 0.103, 0.053], tam: [0.011, 0.008, 0.015] },
  ], dosOjos(0.023, 0.12, 0.0455, 0.0075));
}

export function triceratops() {
  const VERDE = 0x9db394;
  const HONDO = 0x5f7d62;
  const golilla: Parte[] = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI * 1.25 - Math.PI * 0.125;
    return { color: HONDO, pos: [0.07 * Math.cos(a), 0.2 + 0.066 * Math.sin(a), -0.022], tam: [0.021, 0.021, 0.012] };
  });
  return armar('pelo', [
    { color: VERDE, pos: [0, 0.078, 0], tam: [0.06, 0.074, 0.052] },
    { color: 0xeceadb, pos: [0, 0.074, 0.02], tam: [0.042, 0.055, 0.04] },
    { color: HONDO, pos: [0, 0.206, -0.02], tam: [0.074, 0.068, 0.017] },
    ...golilla,
    { color: VERDE, pos: [0, 0.192, 0.012], tam: [0.05, 0.047, 0.048] },
    { color: VERDE, pos: [0, 0.176, 0.046], tam: [0.03, 0.026, 0.028] },
    ...par((s) => ({ color: BLANCO, pos: [s * 0.027, 0.24, 0.032], tam: [0.0085, 0.024, 0.0085], giro: [0.45, 0, -s * 0.2] })),
    { color: BLANCO, pos: [0, 0.206, 0.067], tam: [0.0075, 0.016, 0.0075], giro: [0.5, 0, 0] },
    ...par((s) => ({ color: VERDE, pos: [s * 0.064, 0.1, 0.022], tam: [0.021, 0.036, 0.021], giro: [-0.6, 0, s * 0.45] })),
    ...par((s) => ({ color: 0xeceadb, pos: [s * 0.047, 0.03, 0.052], tam: [0.027, 0.028, 0.042], giro: [0, s * 0.3, 0] })),
  ], dosOjos(0.035, 0.2, 0.05, 0.0075));
}

// Gusanito de colores de juguete.
export function gusanito() {
  const colores = [0xd8375a, 0x3f7fc4, 0x2f5f9f, 0x43a366];
  return armar('satinado', [
    ...colores.map((color, i): Parte => ({ color, pos: [i % 2 ? 0.006 : -0.004, 0.024 + i * 0.033, 0], tam: [0.029 - i * 0.0015, 0.023, 0.027] })),
    { color: 0x43a366, pos: [0.002, 0.153, 0.002], tam: [0.028, 0.026, 0.026] },
    ...par((s) => ({ color: 0xffffff, pos: [s * 0.011, 0.16, 0.024], tam: [0.0095, 0.0105, 0.006] })),
    ...par((s) => ({ color: 0xf2c14e, pos: [s * 0.014, 0.187, 0], tam: [0.0055, 0.011, 0.0055] })),
  ], dosOjos(0.011, 0.16, 0.029, 0.005));
}

export function koala() {
  const GRIS = 0x66707b;
  const CLARO = 0xc9cdd2;
  return armar('satinado', [
    { color: GRIS, pos: [0, 0.028, 0.012], tam: [0.075, 0.03, 0.058] },
    { color: GRIS, pos: [0, 0.115, 0], tam: [0.056, 0.074, 0.046] },
    { color: CLARO, pos: [0, 0.112, 0.016], tam: [0.041, 0.056, 0.036] },
    { color: GRIS, pos: [0, 0.236, 0], tam: [0.066, 0.068, 0.054] },
    ...par((s) => ({ color: GRIS, pos: [s * 0.062, 0.29, -0.004], tam: [0.031, 0.033, 0.016] })),
    ...par((s) => ({ color: 0xe48d86, pos: [s * 0.062, 0.289, 0.007], tam: [0.019, 0.021, 0.009] })),
    ...par((s) => ({ color: CLARO, pos: [s * 0.022, 0.208, 0.038], tam: [0.026, 0.022, 0.02] })),
    ...par((s) => ({ color: GRIS, pos: [s * 0.05, 0.122, 0.03], tam: [0.019, 0.044, 0.02], giro: [-0.5, 0, -s * 0.5] })),
    ...par((s) => ({ color: 0x4d5660, pos: [s * 0.045, 0.03, 0.062], tam: [0.025, 0.026, 0.02] })),
  ], [...dosOjos(0.031, 0.248, 0.047), { color: 0x1d1f24, pos: [0, 0.232, 0.056], tam: [0.0135, 0.023, 0.01] }]);
}

// Muñeco original: una ranita con abrigo.
export function ranita() {
  const VERDE = 0x86b85a;
  const ABRIGO = 0xd8a441;
  return armar('tejido', [
    { color: ABRIGO, pos: [0, 0.075, 0], tam: [0.056, 0.078, 0.048] },
    { color: 0xc48f30, pos: [0, 0.138, 0.002], tam: [0.045, 0.014, 0.042] },
    { color: VERDE, pos: [0, 0.182, 0.004], tam: [0.062, 0.043, 0.048] },
    { color: 0xdfe8b8, pos: [0, 0.168, 0.019], tam: [0.049, 0.027, 0.037] },
    ...par((s) => ({ color: VERDE, pos: [s * 0.034, 0.218, 0.012], tam: [0.021, 0.021, 0.02] })),
    ...par((s) => ({ color: 0xffffff, pos: [s * 0.035, 0.221, 0.022], tam: [0.0145, 0.0145, 0.012] })),
    ...par((s) => ({ color: ABRIGO, pos: [s * 0.056, 0.095, 0.018], tam: [0.018, 0.038, 0.019], giro: [-0.5, 0, s * 0.45] })),
    ...par((s) => ({ color: VERDE, pos: [s * 0.067, 0.06, 0.038], tam: [0.013, 0.013, 0.013] })),
    ...par((s) => ({ color: VERDE, pos: [s * 0.034, 0.012, 0.034], tam: [0.026, 0.012, 0.034], giro: [0, s * 0.3, 0] })),
    ...par((s) => ({ color: 0xe89a86, pos: [s * 0.043, 0.175, 0.04], tam: [0.008, 0.006, 0.004] })),
  ], [
    ...dosOjos(0.035, 0.222, 0.0325, 0.0075),
    ...[0.1, 0.072, 0.044].map((y): Parte => ({ color: 0x6b4423, pos: [0, y, 0.0475], tam: [0.005, 0.005, 0.003] })),
  ]);
}

export function leoncito() {
  const ORO = 0xe3bd4e;
  const MELENA = 0xc8693a;
  const melena: Parte[] = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * Math.PI * 2;
    return { color: MELENA, pos: [0.071 * Math.cos(a), 0.205 + 0.069 * Math.sin(a), -0.004], tam: [0.022, 0.022, 0.018] };
  });
  return armar('satinado', [
    ...par((s) => ({ color: 0x4f9a45, pos: [s * 0.04, 0.02, 0.018], tam: [0.045, 0.021, 0.045] })),
    { color: ORO, pos: [0, 0.088, 0], tam: [0.053, 0.06, 0.038] },
    ...melena,
    { color: MELENA, pos: [0, 0.205, -0.01], tam: [0.072, 0.07, 0.022] },
    { color: ORO, pos: [0, 0.204, 0.01], tam: [0.06, 0.058, 0.035] },
    { color: 0xf6e7b4, pos: [0, 0.184, 0.036], tam: [0.028, 0.02, 0.014] },
    ...par((s) => ({ color: ORO, pos: [s * 0.045, 0.254, 0.004], tam: [0.015, 0.015, 0.012] })),
    ...par((s) => ({ color: ORO, pos: [s * 0.058, 0.098, 0.012], tam: [0.017, 0.032, 0.016], giro: [-0.4, 0, s * 0.6] })),
  ], [...dosOjos(0.024, 0.213, 0.041, 0.0065), { color: 0x8a4a2a, pos: [0, 0.195, 0.049], tam: [0.0075, 0.0055, 0.004] }]);
}
