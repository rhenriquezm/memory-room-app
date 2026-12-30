import * as THREE from 'three';
import { ROOM } from './config';
import horneada from './luz.json';
import horneadaLampara from './luz-lampara.json';
import horneadaTele from './luz-tele.json';

// Luz ambiente a color calculada por scripts/hornear.mjs. Las paredes, el suelo y el
// techo la leen de un mapa; todo lo demás, de sondas repartidas por el aire. Hay
// tres, que se suman: la que entra por la ventana, la de la lámpara y la del televisor.
const FUENTES = { ventana: horneada, lampara: horneadaLampara, tele: horneadaTele };
export type Fuente = keyof typeof FUENTES;
export const LUCES: Record<Fuente, { value: THREE.Color }> = {
  ventana: { value: new THREE.Color(1, 1, 1) }, lampara: { value: new THREE.Color(0, 0, 0) },
  tele: { value: new THREE.Color(0, 0, 0) },
};

const W = ROOM.ancho / 2;
const L = ROOM.largo / 2;
const bytes = (datos: string) => Uint8Array.from(atob(datos), (c) => c.charCodeAt(0));

type Iluminable = THREE.MeshLambertMaterial | THREE.MeshStandardMaterial;
const listos = new WeakSet<THREE.Material>();

const NOMBRES = ['ventana', 'lampara', 'tele'] as const;
const cadaFuente = (f: (n: Fuente) => string) => NOMBRES.map(f).join('\n');

// Con 'mapa' hay que dar los mapas de las tres fuentes; el de la ventana va además en aoMap.
export function conLuz<M extends Iluminable>(m: M, fuente: 'mapa' | 'vertice', mapas?: Record<Fuente, THREE.Texture>) {
  if (listos.has(m)) return m;
  listos.add(m);
  const previo = m.onBeforeCompile;
  const clave = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    previo.call(m, s, r);
    const enMapa = fuente === 'mapa';
    for (const n of NOMBRES) {
      s.uniforms[`color_${n}`] = LUCES[n];
      if (enMapa && n !== 'ventana') s.uniforms[`mapa_${n}`] = { value: mapas![n] };
    }
    if (!enMapa) {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${cadaFuente((n) => `attribute vec3 ${n}; varying vec3 v_${n};`)}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${cadaFuente((n) => `v_${n} = ${n};`)}`);
    }
    const declarar = (n: Fuente) => `uniform vec3 color_${n}; ${!enMapa ? `varying vec3 v_${n};` : n === 'ventana' ? '' : `uniform sampler2D mapa_${n};`}`;
    const valor = (n: Fuente) => (!enMapa ? `v_${n}` : `texture2D( ${n === 'ventana' ? 'aoMap' : `mapa_${n}`}, vAoMapUv ).rgb`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${cadaFuente(declarar)}`)
      .replace('#include <aomap_fragment>', `
      vec3 luzAmbiente = vec3( 0.0 );
      ${cadaFuente((n) => `{ vec3 raiz = ${valor(n)}; luzAmbiente += 1.5 * raiz * raiz * color_${n}; }`)}
      reflectedLight.indirectDiffuse *= luzAmbiente;
      #ifdef STANDARD
        reflectedLight.indirectSpecular *= min( vec3( 1.0 ), luzAmbiente * 1.2 );
      #endif`);
  };
  m.customProgramCacheKey = () => `${clave}-luz-${fuente}`;
  return m;
}

export type Superficie = Exclude<keyof typeof horneada, 'sondas'>;
export function mapaDeLuz(nombre: Superficie, fuente: Fuente) {
  const { w, h, datos } = FUENTES[fuente][nombre];
  const t = new THREE.DataTexture(bytes(datos), w, h);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.channel = 1;
  t.needsUpdate = true;
  return t;
}

const [NX, NY, NZ] = horneada.sondas.n;
const TOTAL = NX * NY * NZ;
const sondas = { ventana: bytes(horneada.sondas.datos), lampara: bytes(horneadaLampara.sondas.datos), tele: bytes(horneadaTele.sondas.datos) };

// Raíz de la luz en un punto, mirando hacia "n", interpolada entre las sondas vecinas.
// Se llama cientos de miles de veces al cargar: no crea objetos.
const celda = (v: number, n: number) => Math.min(Math.max(v * n - 0.5, 0), n - 1.001);
function leer(p: THREE.Vector3, n: THREE.Vector3, fuente: Fuente, salida: number[]) {
  const valores = sondas[fuente];
  const cx = celda((p.x + W) / (2 * W), NX);
  const cy = celda(p.y / ROOM.alto, NY);
  const cz = celda((p.z + L) / (2 * L + ROOM.fondoPuerta), NZ);
  const [bx, by, bz] = [Math.floor(cx), Math.floor(cy), Math.floor(cz)];
  const [fx, fy, fz] = [cx - bx, cy - by, cz - bz];
  salida[0] = salida[1] = salida[2] = 0;
  for (let eje = 0; eje < 3; eje++) {
    const v = eje === 0 ? n.x : eje === 1 ? n.y : n.z;
    const q = (v * v) / 255;
    if (q < 1e-7) continue;
    const cara = (eje * 2 + (v < 0 ? 1 : 0)) * TOTAL;
    for (let k = 0; k < 8; k++) {
      const [a, b, d] = [k & 1, (k >> 1) & 1, k >> 2];
      const peso = q * (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (d ? fz : 1 - fz);
      const i = (cara + ((bz + d) * NY + by + b) * NX + bx + a) * 3;
      salida[0] += peso * valores[i];
      salida[1] += peso * valores[i + 1];
      salida[2] += peso * valores[i + 2];
    }
  }
}

const p = new THREE.Vector3();
const n = new THREE.Vector3();
const v = [0, 0, 0];

function anotar(g: THREE.BufferGeometry, mundo: THREE.Matrix4) {
  for (const nombre of NOMBRES) {
    if (!g.hasAttribute(nombre)) g.setAttribute(nombre, new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  }
  const giro = new THREE.Matrix3().getNormalMatrix(mundo);
  for (let i = 0; i < g.attributes.position.count; i++) {
    p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(mundo);
    n.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(giro).normalize();
    p.addScaledVector(n, 0.06);
    for (const nombre of NOMBRES) {
      leer(p, n, nombre, v);
      g.attributes[nombre].setXYZ(i, v[0], v[1], v[2]);
    }
  }
  for (const nombre of NOMBRES) g.attributes[nombre].needsUpdate = true;
}

// Anota en cada vértice la luz que recibe donde está ahora.
export function ambientar(raiz: THREE.Object3D) {
  raiz.updateWorldMatrix(true, true);
  const hechas = new Map<string, THREE.BufferGeometry>();
  raiz.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || o.material.transparent || o.material.aoMap) return;
    if (!(o.material instanceof THREE.MeshLambertMaterial || o.material instanceof THREE.MeshStandardMaterial)) return;
    conLuz(o.material, 'vertice');
    const clave = o.geometry.uuid + o.matrixWorld.elements.map((e) => e.toFixed(3)).join();
    let g = hechas.get(clave);
    if (!g) {
      g = o.geometry.clone() as THREE.BufferGeometry;
      anotar(g, o.matrixWorld);
      hechas.set(clave, g);
    }
    o.geometry = g;
  });
}

// Para lo que gira mucho, como la puerta: calcula su luz en varias posiciones una sola
// vez, y devuelve una función que mezcla las dos más cercanas. "mover" la pone en k,
// de 0 a 1; al terminar queda en 0.
export function luzAlMover(raiz: THREE.Object3D, mover: (k: number) => void, pasos = 2) {
  const mallas: THREE.Mesh[] = [];
  raiz.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.hasAttribute('lampara')) mallas.push(o); });
  const partes = mallas.flatMap((m) => NOMBRES.map((nombre) => ({
    atributo: m.geometry.attributes[nombre] as THREE.BufferAttribute, poses: [] as Float32Array[],
  })));
  for (let i = 0; i <= pasos; i++) {
    mover(i / pasos);
    raiz.updateWorldMatrix(true, true);
    for (const m of mallas) anotar(m.geometry, m.matrixWorld);
    for (const { atributo, poses } of partes) poses.push(atributo.array.slice() as Float32Array);
  }
  const mezclar = (k: number) => {
    const i = Math.min(Math.floor(k * pasos), pasos - 1);
    const f = k * pasos - i;
    for (const { atributo, poses } of partes) {
      const [a, b, destino] = [poses[i], poses[i + 1], atributo.array];
      for (let j = 0; j < destino.length; j++) destino[j] = a[j] + (b[j] - a[j]) * f;
      atributo.needsUpdate = true;
    }
  };
  mover(0);
  raiz.updateWorldMatrix(true, true);
  mezclar(0);
  return mezclar;
}

// Lo que no usa la luz calculada (fotos, páginas, persiana y pantallas de lámparas) se
// oscurece aparte. "apagada" es cuánto se ve de noche con la luz de la pieza apagada.
// Con "foco", brilla del todo solo cuando la lámpara está encendida.
const atenuados: { color: THREE.Color; base: THREE.Color; apagada: number; foco: boolean }[] = [];
export function atenuar(m: THREE.MeshBasicMaterial | THREE.MeshLambertMaterial, apagada = 0.07, foco = false) {
  if (m instanceof THREE.MeshLambertMaterial) atenuados.push({ color: m.emissive, base: m.emissive.clone(), apagada, foco });
  if (m instanceof THREE.MeshBasicMaterial || m.transparent) atenuados.push({ color: m.color, base: m.color.clone(), apagada, foco });
  return m;
}

let encendido = 1;
let dia = 0;
const pantalla = new THREE.Color(0, 0, 0);
function aplicar() {
  // De día la lámpara apenas suma, y con luz la pantalla casi no se nota: la vista se acostumbra.
  const nivel = Math.max(encendido, dia);
  LUCES.lampara.value.setScalar(encendido * (1 - 0.7 * dia));
  LUCES.tele.value.copy(pantalla).multiplyScalar(THREE.MathUtils.lerp(0.5, 0.12, nivel));
  for (const { color, base, apagada, foco } of atenuados) {
    const k = foco ? Math.max(THREE.MathUtils.lerp(apagada, 1, encendido), 0.55 * dia) : THREE.MathUtils.lerp(apagada, 1, nivel);
    const t = apagada ? 0.22 * (1 - nivel) : 0; // las sombras no se iluminan
    color.setRGB(base.r * (k + t * pantalla.r), base.g * (k + t * pantalla.g), base.b * (k + t * pantalla.b));
  }
}

// k: 0 con la luz de la pieza apagada, 1 encendida. "ventana" es la luz que entra de
// afuera y "nivelDia" va de 0, de noche, a 1, de día.
export function regularLuz(k: number, ventana: THREE.Color, nivelDia: number) {
  encendido = k;
  dia = nivelDia;
  LUCES.ventana.value.copy(ventana);
  aplicar();
}

// Color promedio de lo que se ve en el televisor; negro si está apagado.
export function luzDeTele(color: THREE.Color) {
  if (pantalla.equals(color)) return;
  pantalla.copy(color);
  aplicar();
}
