import * as THREE from 'three';
import { ROOM } from './config';
import horneada from './luz.json';

// Luz ambiente a color calculada por scripts/hornear.mjs. Las paredes, el suelo y el
// techo la leen de un mapa; todo lo demás, de sondas repartidas por el aire.

const W = ROOM.ancho / 2;
const L = ROOM.largo / 2;
const bytes = (datos: string) => Uint8Array.from(atob(datos), (c) => c.charCodeAt(0));

type Iluminable = THREE.MeshLambertMaterial | THREE.MeshStandardMaterial;
const listos = new WeakSet<THREE.Material>();

export function conLuz<M extends Iluminable>(m: M, fuente: 'mapa' | 'vertice') {
  if (listos.has(m)) return m;
  listos.add(m);
  const previo = m.onBeforeCompile;
  const clave = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    previo.call(m, s, r);
    if (fuente === 'vertice') {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 luz;\nvarying vec3 vLuz;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuz = luz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLuz;');
    }
    s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', `
      vec3 luzAmbiente = ${fuente === 'mapa' ? 'texture2D( aoMap, vAoMapUv ).rgb' : 'vLuz'};
      luzAmbiente *= luzAmbiente * 1.5;
      reflectedLight.indirectDiffuse *= luzAmbiente;
      #ifdef STANDARD
        reflectedLight.indirectSpecular *= min( 1.0, luzAmbiente.g * 1.2 );
      #endif`);
  };
  m.customProgramCacheKey = () => `${clave}-luz-${fuente}`;
  return m;
}

export type Superficie = Exclude<keyof typeof horneada, 'sondas'>;
export function mapaDeLuz(nombre: Superficie) {
  const { w, h, datos } = horneada[nombre];
  const t = new THREE.DataTexture(bytes(datos), w, h);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.channel = 1;
  t.needsUpdate = true;
  return t;
}

const [NX, NY, NZ] = horneada.sondas.n;
const TOTAL = NX * NY * NZ;
const sondas = bytes(horneada.sondas.datos);

// Raíz de la luz en un punto, mirando hacia "n", interpolada entre las sondas vecinas.
function leer(p: THREE.Vector3, n: THREE.Vector3, salida: number[]) {
  const c = [
    ((p.x + W) / (2 * W)) * NX - 0.5, (p.y / ROOM.alto) * NY - 0.5, ((p.z + L) / (2 * L + ROOM.fondoPuerta)) * NZ - 0.5,
  ].map((v, i) => THREE.MathUtils.clamp(v, 0, [NX, NY, NZ][i] - 1.001));
  const base = c.map(Math.floor);
  const f = c.map((v, i) => v - base[i]);
  const caras = [n.x, n.y, n.z].map((v, i) => [i * 2 + (v < 0 ? 1 : 0), v * v]);
  salida.fill(0);
  for (let k = 0; k < 8; k++) {
    const [a, b, d] = [k & 1, (k >> 1) & 1, k >> 2];
    const peso = (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (d ? f[2] : 1 - f[2]);
    const i = ((base[2] + d) * NY + base[1] + b) * NX + base[0] + a;
    for (const [cara, q] of caras) for (let j = 0; j < 3; j++) salida[j] += (peso * q * sondas[(cara * TOTAL + i) * 3 + j]) / 255;
  }
}

// Anota en cada vértice la luz que recibe donde está ahora.
export function ambientar(raiz: THREE.Object3D) {
  raiz.updateWorldMatrix(true, true);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const v = [0, 0, 0];
  const hechas = new Map<string, THREE.BufferGeometry>();
  raiz.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || o.material.transparent || o.material.aoMap) return;
    if (!(o.material instanceof THREE.MeshLambertMaterial || o.material instanceof THREE.MeshStandardMaterial)) return;
    conLuz(o.material, 'vertice');
    const clave = o.geometry.uuid + o.matrixWorld.elements.map((e) => e.toFixed(3)).join();
    let g = hechas.get(clave);
    if (!g) {
      g = o.geometry.clone() as THREE.BufferGeometry;
      const luz = new Float32Array(g.attributes.position.count * 3);
      const giro = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < luz.length / 3; i++) {
        p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld);
        n.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(giro).normalize();
        leer(p.addScaledVector(n, 0.06), n, v);
        luz.set(v, i * 3);
      }
      g.setAttribute('luz', new THREE.BufferAttribute(luz, 3));
      hechas.set(clave, g);
    }
    o.geometry = g;
  });
}
