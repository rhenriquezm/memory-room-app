import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MARCOS, ROOM, TELE } from './config';
import { atenuar } from './luz';
import { COMODA, FONDO_REPISA, REPISAS } from './medidas';

// Sombras suaves donde las cosas se apoyan, para que no parezcan flotar. Son
// rectángulos difusos fijos, unidos en una sola malla: casi no le cuestan al visor.

const W = ROOM.ancho / 2;
const L = ROOM.largo / 2;

// Cuarto de mancha: opaca en el centro y transparente en los bordes.
function difusa() {
  const n = 64;
  const datos = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.min(1, Math.hypot(1 - x / (n - 1), 1 - y / (n - 1)));
      datos.set([255, 255, 255, 255 * (1 - d * d * (3 - 2 * d))], (y * n + x) * 4);
    }
  }
  const t = new THREE.DataTexture(datos, n, n);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Rectángulo de w × h con un borde difuso de ancho constante, mirando a z+.
function mancha(w: number, h: number, borde: number, fuerza: number) {
  const b = Math.min(borde, w / 2, h / 2);
  const g = new THREE.PlaneGeometry(1, 1, 3, 3);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const colores = new Float32Array(p.count * 4);
  const xs = [-w / 2 - b, -w / 2 + b, w / 2 - b, w / 2 + b];
  const ys = [h / 2 + b, h / 2 - b, -h / 2 + b, -h / 2 - b];
  for (let i = 0; i < p.count; i++) {
    const [col, fila] = [i % 4, Math.floor(i / 4)];
    p.setXY(i, xs[col], ys[fila]);
    uv.setXY(i, col === 0 || col === 3 ? 0 : 1, fila === 0 || fila === 3 ? 0 : 1);
    colores.set([1, 1, 1, fuerza], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colores, 4));
  return g;
}

export function sombrasDeContacto() {
  const lista: THREE.BufferGeometry[] = [];
  // Apoyada en una superficie horizontal, con centro (x, z) y a la altura y.
  const suelo = (x: number, y: number, z: number, w: number, d: number, borde: number, fuerza: number, giro = 0) =>
    lista.push(mancha(w, d, borde, fuerza).rotateX(-Math.PI / 2).rotateY(giro).translate(x, y, z));
  // En la pared de la cama (x+) o en la de las repisas (x-).
  const muro = (lado: 1 | -1, z: number, y: number, ancho: number, alto: number, borde: number, fuerza: number) =>
    lista.push(mancha(ancho, alto, borde, fuerza).rotateY((-lado * Math.PI) / 2).translate(lado * (W - 0.0015), y, z));

  // Cama y sus patas.
  suelo(W - 0.5, 0.002, -L + 0.985, 1.0, 1.96, 0.2, 0.75);
  for (const x of [-0.4, 0.4]) for (const z of [-0.86, 0.86]) suelo(W - 0.5 + x, 0.003, -L + 0.985 + z, 0.05, 0.05, 0.03, 0.55);
  // Cómoda.
  const zc = (COMODA.z0 + COMODA.z1) / 2;
  suelo(-W + COMODA.fondo / 2, 0.002, zc, COMODA.fondo + 0.05, COMODA.z1 - COMODA.z0 + 0.05, 0.16, 0.85);

  // Lo que hay sobre la cómoda (ver comoda.ts, album.ts y musica.ts).
  const sobre = (x: number, z: number, w: number, d: number, giro = 0, fuerza = 0.75) =>
    suelo(-W + x, COMODA.alto + 0.0015, z, w + 0.014, d + 0.014, 0.036, fuerza, giro);
  sobre(0.17, 0.19, 0.08, 0.12, -0.15); // lápices
  sobre(0.17, -0.005, 0.2, 0.3, 0.02); // canasto
  sobre(0.2, -0.71, 0.085, 0.085, 0, 0.8); // lámpara
  sobre(0.42, -0.5, 0.15, 0.11, 0.35, 0.5); // cuento
  sobre(0.42, 0.02, 0.07, 0.11, -0.2); // cajita de música

  // Repisas: la luz viene de arriba, así que la sombra cae hacia abajo.
  for (const { z, y, largo } of REPISAS) {
    muro(-1, z, y - 0.05, largo, 0.04, 0.06, 0.28);
    for (const k of [-1, 1]) muro(-1, z + k * (largo / 2 - 0.07), y - 0.13, 0.04, 0.19, 0.035, 0.22);
    suelo(-W + FONDO_REPISA / 2, y + 0.0165, z, FONDO_REPISA - 0.08, largo - 0.1, 0.03, 0.16);
  }
  // Televisor, separado unos centímetros de la pared.
  muro(1, TELE.z, TELE.y - 0.035, TELE.ancho, (TELE.ancho * 9) / 16, 0.075, 0.5);

  // Fotos enmarcadas, en la pared del clóset (miran hacia z-).
  for (const { ancho, alto, x, y } of MARCOS) {
    lista.push(mancha(ancho + 0.06, alto + 0.06, 0.03, 0.4).rotateY(Math.PI).translate(x, y - 0.014, L - 0.0015));
  }

  const material = new THREE.MeshBasicMaterial({
    color: 0x2a1f16, map: difusa(), vertexColors: true, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1,
  });
  atenuar(material, 0); // a oscuras, una sombra marrón se vería más clara que el piso
  const malla = new THREE.Mesh(mergeGeometries(lista), material);
  malla.raycast = () => {};
  return malla;
}
