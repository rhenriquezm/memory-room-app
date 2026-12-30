import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ALTO_PUERTA, CLOSET, HUECO_PUERTA, ORDENADA, ROOM } from './config';
import { LAMPARA, VENTANA } from './fisica';
import { COMODA, FONDO_REPISA, REPISAS } from './medidas';
import { atenuar, conLuz, mapaDeLuz, type Superficie } from './luz';
import {
  ALFOMBRA, ARCE, COLCHA, LACA, MADERA, MADERA_H, MADERA_SOMBRA, METAL, MURO, PAISAJE, PISO, copiar, tela,
} from './materiales';
import { diagonal, moldura, vetaFina, type Punto } from './molduras';
import * as tex from './texturas';

// Ejes: x+ es la pared de la cama, z- la ventana, z+ la puerta y el clóset.
const W = ROOM.ancho / 2;
const L = ROOM.largo / 2;
const H = ROOM.alto;

const mat = (color: number) => new THREE.MeshLambertMaterial({ color });
const conMapa = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map });
const LISO = mat(0xeae6de);
const BLANCO = mat(0xf8f7f4);
const RANURA = mat(0xb5b1aa);
// UV en metros según la cara, para que las texturas no se estiren.
function uvMetros(origen: THREE.BufferGeometry) {
  const g = origen.index ? origen.toNonIndexed() : origen;
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const [a, b, c, n] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  for (let i = 0; i < p.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k));
    n.copy(b).sub(a).cross(c.clone().sub(a));
    const [nx, ny, nz] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    [a, b, c].forEach((v, k) => {
      const q = ny >= nx && ny >= nz ? [v.x, v.z] : nx >= nz ? [v.z, v.y] : [v.x, v.y];
      uv.set(q, (i + k) * 2);
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function poner(padre: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material,
  x: number, y: number, z: number, sombra = true) {
  const malla = new THREE.Mesh(g, m);
  malla.position.set(x, y, z);
  malla.castShadow = sombra;
  malla.receiveShadow = true;
  padre.add(malla);
  return malla;
}

// Mueble o pieza con cantos redondeados.
export function pieza(padre: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number,
  x: number, y: number, z: number, radio = 0.006) {
  const r = Math.min(radio, w / 2.01, h / 2.01, d / 2.01);
  return poner(padre, uvMetros(new RoundedBoxGeometry(w, h, d, radio > 0.02 ? 4 : 2, r)), m, x, y, z);
}

// Muro, suelo o cielo.
function plano(padre: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number,
  x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  return poner(padre, uvMetros(g), m, x, y, z);
}

// Superficies con luz precalculada: qué coordenadas del mundo recorre cada mapa.
const F0 = ROOM.fondoPuerta;
const enX = (p: THREE.Vector3) => (p.x + W) / (2 * W);
const enZ = (p: THREE.Vector3) => (p.z + L) / (2 * L + F0);
const enY = (p: THREE.Vector3) => p.y / H;
const RECORRIDO: Record<Superficie, [(p: THREE.Vector3) => number, (p: THREE.Vector3) => number]> = {
  suelo: [enX, enZ], techo: [enX, enZ], norte: [enX, enY], sur: [enX, enY], oeste: [enZ, enY], este: [enZ, enY],
};
const iluminados = new Map<string, THREE.Material>();

// Aplica a una pieza fija la luz calculada por scripts/hornear.mjs.
function iluminar(malla: THREE.Mesh, nombre: Superficie) {
  const original = malla.material as THREE.MeshLambertMaterial | THREE.MeshStandardMaterial;
  const clave = `${nombre}-${original.uuid}`;
  if (!iluminados.has(clave)) {
    const m = original instanceof THREE.MeshStandardMaterial ? copiar(original) : original.clone();
    const mapas = { ventana: mapaDeLuz(nombre, 'ventana'), lampara: mapaDeLuz(nombre, 'lampara'), tele: mapaDeLuz(nombre, 'tele') };
    m.aoMap = mapas.ventana;
    conLuz(m, 'mapa', mapas);
    iluminados.set(clave, m);
  }
  malla.material = iluminados.get(clave)!;
  malla.updateWorldMatrix(true, false);
  const g = malla.geometry;
  const uv = new Float32Array(g.attributes.position.count * 2);
  const p = new THREE.Vector3();
  const [fu, fv] = RECORRIDO[nombre];
  for (let i = 0; i < uv.length / 2; i++) {
    p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(malla.matrixWorld);
    uv.set([fu(p), fv(p)], i * 2);
  }
  g.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
}

// Colcha: una caja muy subdividida, con esquinas blandas, ondas en la caída y el
// borde de abajo irregular.
function colcha() {
  const [w, h, d] = [0.97, 0.34, 1.92];
  let g: THREE.BufferGeometry = new THREE.BoxGeometry(w, h, d, 30, 10, 60);
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const arriba = y > h / 2 - 1e-4;
    // La tela se despliega desde el centro: así la costura sigue de largo al caer.
    const cae = h / 2 - y;
    const lado = Math.abs(Math.abs(x) - w / 2) < 1e-4;
    const pie = Math.abs(Math.abs(z) - d / 2) < 1e-4;
    uv.set([x + (lado ? Math.sign(x) * cae : 0), z + (pie && !lado ? Math.sign(z) * cae : 0)], i * 2);
    // Cantos redondeados: se recorta la caja con un radio.
    const r = 0.055;
    const [cx, cy, cz] = [THREE.MathUtils.clamp(x, -w / 2 + r, w / 2 - r), Math.min(y, h / 2 - r), THREE.MathUtils.clamp(z, -d / 2 + r, d / 2 - r)];
    const n = new THREE.Vector3(x - cx, y - cy, z - cz);
    if (n.lengthSq() > 0) {
      n.setLength(r);
      [x, y, z] = [cx + n.x, cy + n.y, cz + n.z];
    }
    if (arriba) y += 0.005 * Math.sin(x * 9 + 1) * Math.sin(z * 5) + 0.003 * Math.sin(z * 17 + x * 11);
    else {
      const k = (cae / h) ** 1.5;
      const onda = 0.013 * k * (Math.sin(z * 13 + x * 11) + 0.6 * Math.sin(z * 29 - x * 23 + 2));
      if (Math.abs(n.x) > Math.abs(n.z)) x += Math.sign(x) * onda;
      else z += Math.sign(z) * onda;
      y += k * (0.014 * Math.sin(z * 4.2 + x * 6) + 0.006 * Math.sin(z * 15 + x * 13));
    }
    p.setXYZ(i, x, y, z);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // Normales continuas en los bordes de la caja.
  g.computeVertexNormals();
  const suma = new Map<string, THREE.Vector3>();
  const clave = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join();
  const nn = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = suma.get(clave(i)) ?? new THREE.Vector3();
    suma.set(clave(i), v.add(new THREE.Vector3().fromBufferAttribute(nn, i)));
  }
  for (let i = 0; i < p.count; i++) {
    const v = suma.get(clave(i))!.clone().normalize();
    nn.setXYZ(i, v.x, v.y, v.z);
  }
  // Sin la cara de abajo.
  const indices: number[] = [];
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const t = [0, 1, 2].map((k) => idx.getX(i + k));
    if (!t.every((k) => p.getY(k) < -h / 2 + 0.03 && Math.abs(uv[k * 2]) <= w / 2 && Math.abs(uv[k * 2 + 1]) <= d / 2)) indices.push(...t);
  }
  g.setIndex(indices);
  g = g.toNonIndexed();
  return g;
}

function almohada(m: THREE.Material, w: number, d: number, grosor: number) {
  const g = new THREE.SphereGeometry(1, 40, 24);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    // Lleva la esfera a una forma casi rectangular, con bordes finos.
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const plano2 = Math.hypot(x, z) || 1e-6;
    const cuadrado = plano2 / Math.pow(Math.pow(Math.abs(x), 5) + Math.pow(Math.abs(z), 5) + 1e-12, 0.2);
    const px = x * cuadrado;
    const pz = z * cuadrado;
    const arruga = 0.05 * Math.sin(px * 9 + pz * 4) * Math.abs(px) + 0.04 * Math.sin(pz * 11);
    p.setXYZ(i, (px * w) / 2, Math.sign(y) * Math.pow(Math.abs(y), 1.15) * (1 + arruga) * grosor / 2, (pz * d) / 2);
    uv.setXY(i, px / 2 + 0.5, pz / 2 + 0.5);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

// Algo que se abre y se cierra. k va de 0 (cerrado) a 1 (abierto).
export class Movil {
  private abierto = false;
  private t = 0;
  constructor(grupo: THREE.Object3D, private mover: (k: number) => void) {
    grupo.userData.accion = () => { this.abierto = !this.abierto; };
  }
  get cerrado() {
    return this.t < 0.15;
  }
  // 0 en reposo y 1 al final del recorrido.
  get avance() {
    return this.t;
  }
  // Devuelve true mientras se está moviendo.
  actualizar(dt: number) {
    const meta = this.abierto ? 1 : 0;
    if (this.t === meta) return false;
    const paso = dt / 0.7;
    this.t = this.abierto ? Math.min(1, this.t + paso) : Math.max(0, this.t - paso);
    this.mover(THREE.MathUtils.smoothstep(this.t, 0, 1));
    return true;
  }
}

export const REPISA_CLOSET = 1.72;
export const BARRA_CLOSET = 1.6;

export function buildRoom() {
  const room = new THREE.Group();
  const F = ROOM.fondoPuerta;
  const p1 = -W + HUECO_PUERTA;
  const centro = (p1 - W) / 2;
  const fin = L + F;

  // Suelo, cielo y muros. La puerta queda al fondo de un hueco.
  const suelo = plano(room, ALFOMBRA, ROOM.ancho, 0.05, ROOM.largo, 0, -0.025, 0);
  const sueloHueco = plano(room, ALFOMBRA, HUECO_PUERTA, 0.05, F, centro, -0.025, L + F / 2);
  for (const m of [suelo, sueloHueco]) iluminar(m, 'suelo');
  iluminar(plano(room, BLANCO, ROOM.ancho, 0.05, ROOM.largo, 0, H + 0.025, 0), 'techo');
  iluminar(plano(room, BLANCO, HUECO_PUERTA, 0.05, F, centro, H + 0.025, L + F / 2), 'techo');
  // Pared de la ventana, con su abertura para que entre el sol.
  const { x0: v0, x1: v1, y0, y1 } = VENTANA;
  for (const [xa, xb, ya, yb] of [[-W, v0, 0, H], [v1, W, 0, H], [v0, v1, 0, y0], [v0, v1, y1, H]]) {
    iluminar(plano(room, MURO, xb - xa, yb - ya, 0.1, (xa + xb) / 2, (ya + yb) / 2, -L - 0.05), 'norte');
  }
  iluminar(plano(room, MURO, 0.1, H, ROOM.largo + F, -W - 0.05, H / 2, F / 2), 'oeste');
  iluminar(plano(room, MURO, 0.1, H, ROOM.largo, W + 0.05, H / 2, 0), 'este');
  iluminar(plano(room, MURO, W - CLOSET.ancho - p1, H, 0.1, (p1 + W - CLOSET.ancho) / 2, H / 2, L + 0.05), 'sur');
  iluminar(plano(room, LISO, CLOSET.ancho, H - CLOSET.alto, 0.03, W - CLOSET.ancho / 2, (H + CLOSET.alto) / 2, L + 0.015), 'sur');
  plano(room, LISO, 0.1, H, F - 0.002, p1 + 0.0501, H / 2, L + F / 2);

  // Cornisa de una pieza por todo el borde del techo, y guardapolvos entre la puerta y
  // el clóset. Con la pared a la derecha del recorrido.
  const anchoCloset = CLOSET.ancho;
  const muroCloset = W - anchoCloset - p1;
  const curva = Array.from({ length: 7 }, (_, i): Punto => {
    const t = (i / 6) * (Math.PI / 2);
    return [0.032 - 0.024 * Math.cos(t), H - 0.043 + 0.034 * Math.sin(t)];
  });
  const cornisa: Punto[] = [[0, H - 0.049], [0.008, H - 0.049], ...curva, [0.038, H - 0.009], [0.038, H]];
  poner(room, moldura(cornisa, [[-W, -L], [W, -L], [W, L], [p1, L], [p1, fin], [-W, fin]], true), BLANCO, 0, 0, 0, false);
  const guardapolvo: Punto[] = [[0.014, 0], [0.014, 0.058], [0.0125, 0.066], [0.009, 0.072], [0.004, 0.075], [0, 0.075]];
  poner(room, moldura(guardapolvo, [[W - anchoCloset, L], [p1, L], [p1, fin - 0.02]]), BLANCO, 0, 0, 0);
  poner(room, moldura(guardapolvo, [[-W, fin - 0.02], [-W, -L], [W, -L], [W, L - 0.017]]), BLANCO, 0, 0, 0);

  // Marco, dintel, pasillo y puerta.
  for (const x of [-W + 0.03, p1 - 0.03]) pieza(room, LACA, 0.06, ALTO_PUERTA + 0.02, 0.13, x, ALTO_PUERTA / 2 + 0.01, fin + 0.045);
  pieza(room, LACA, HUECO_PUERTA, 0.07, 0.14, centro, ALTO_PUERTA + 0.035, fin + 0.045);
  plano(room, LISO, HUECO_PUERTA, H - ALTO_PUERTA - 0.06, 0.1, centro, (H + ALTO_PUERTA + 0.06) / 2, fin + 0.05);
  plano(room, PISO, 1.4, 0.05, 1, centro, -0.025, fin + 0.5);
  plano(room, MURO, 1.4, H, 0.05, centro, H / 2, fin + 1.02);
  pieza(room, BLANCO, 1.4, 0.08, 0.014, centro, 0.04, fin + 0.985, 0.004);
  for (const lado of [-0.7, 0.7]) plano(room, LISO, 0.05, H, 1.02, centro + lado, H / 2, fin + 0.51);
  plano(room, BLANCO, 1.45, 0.05, 1.06, centro, H + 0.025, fin + 0.52);

  // Plafón del pasillo.
  const plafon = poner(room, new THREE.SphereGeometry(0.15, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6b6458 }), centro, H, fin + 0.6, false);
  plafon.scale.y = -0.4;
  (plafon.material as THREE.Material).side = THREE.DoubleSide;
  atenuar(plafon.material as THREE.MeshLambertMaterial, 0.12, true);

  // Lámpara del techo: base metálica y pantalla de vidrio.
  poner(room, new THREE.CylinderGeometry(0.17, 0.17, 0.018, 40), METAL, LAMPARA[0], H - 0.009, LAMPARA[2], false);
  const vidrio = new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false });
  const pantalla = poner(room, new THREE.SphereGeometry(0.155, 40, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    atenuar(vidrio, 0.09, true), LAMPARA[0], H - 0.017, LAMPARA[2], false);
  pantalla.scale.y = 0.42;

  // Interruptor junto a la puerta. Mira hacia z-.
  const interruptor = new THREE.Group();
  interruptor.position.set(p1 + 0.085, 1.1, L);
  room.add(interruptor);
  pieza(interruptor, LACA, 0.075, 0.115, 0.009, 0, 0, -0.0045, 0.003);
  const tecla = new THREE.Group();
  tecla.position.z = -0.009;
  interruptor.add(tecla);
  pieza(tecla, BLANCO, 0.034, 0.066, 0.009, 0, 0, 0, 0.002);
  // Punto luminoso, para encontrarlo a oscuras.
  const testigo = new THREE.Mesh(new THREE.CircleGeometry(0.0028, 14).rotateY(Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xff9b45, toneMapped: false }));
  testigo.position.set(0, -0.043, -0.0092);
  interruptor.add(testigo);
  // Zona invisible más grande, fácil de apuntar.
  const zonaLuz = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.03));
  zonaLuz.visible = false;
  interruptor.add(zonaLuz);

  // Se abre y se cierra girando sobre sus bisagras. Parte abierta, como en las fotos.
  const ABIERTA = -0.2;
  const CERRADA = -Math.PI / 2;
  const puerta = new THREE.Group();
  puerta.position.set(-W + 0.06, 0, fin + 0.003);
  puerta.rotation.y = ABIERTA;
  room.add(puerta);
  const hojaP = HUECO_PUERTA - 0.123;
  pieza(puerta, LACA, 0.04, ALTO_PUERTA - 0.012, hojaP, 0, ALTO_PUERTA / 2 + 0.002, -hojaP / 2);
  for (const y of [0.45, 0.85, 1.25, 1.65, 2.05]) pieza(puerta, RANURA, 0.041, 0.004, hojaP, 0, y, -hojaP / 2, 0.001);
  for (const s of [-1, 1]) {
    const roseta = poner(puerta, new THREE.CylinderGeometry(0.026, 0.026, 0.01, 24), METAL, s * 0.024, 1, 0.06 - hojaP);
    roseta.rotation.z = Math.PI / 2;
    const cuello = poner(puerta, new THREE.CylinderGeometry(0.011, 0.011, 0.03, 16), METAL, s * 0.038, 1, 0.06 - hojaP);
    cuello.rotation.z = Math.PI / 2;
    poner(puerta, new THREE.SphereGeometry(0.026, 24, 16), METAL, s * 0.062, 1, 0.06 - hojaP).scale.x = 0.8;
  }
  // Chapa en el canto, bisagras y el tope del suelo.
  pieza(puerta, METAL, 0.026, 0.16, 0.002, 0, 1, -hojaP - 0.0005, 0.0005);
  for (const y of [0.25, 1.2, 2.15]) {
    poner(puerta, new THREE.CylinderGeometry(0.007, 0.007, 0.09, 12), METAL, -0.022, y, -0.002);
  }
  const tope = poner(room, new THREE.CylinderGeometry(0.016, 0.02, 0.028, 16), mat(0xd9b23c),
    -W + 0.035, 0.014, fin - 0.62);
  tope.receiveShadow = false;

  // Clóset: interior con repisa y barra, y dos hojas que se abren.
  const moviles: Movil[] = [];
  const x0 = W - anchoCloset;
  const prof = F - 0.04;
  const xc = W - anchoCloset / 2;
  plano(room, LISO, anchoCloset, H, 0.02, xc, H / 2, L + prof + 0.01);
  plano(room, LISO, 0.02, H, prof, x0 + 0.011, H / 2, L + prof / 2);
  plano(room, LISO, 0.02, H, prof, W + 0.01, H / 2, L + prof / 2);
  plano(room, BLANCO, anchoCloset, 0.05, prof, xc, H + 0.025, L + prof / 2);
  plano(room, ALFOMBRA, anchoCloset, 0.05, prof, xc, -0.025, L + prof / 2);
  pieza(room, LACA, anchoCloset - 0.03, 0.022, prof - 0.06, xc, REPISA_CLOSET, L + prof / 2 + 0.03);
  const barra = poner(room, new THREE.CylinderGeometry(0.011, 0.011, anchoCloset - 0.03, 16), METAL, xc, BARRA_CLOSET, L + prof / 2);
  barra.rotation.z = Math.PI / 2;

  pieza(room, LACA, 0.045, CLOSET.alto + 0.01, 0.035, x0 + 0.022, CLOSET.alto / 2 + 0.005, L - 0.002);
  pieza(room, LACA, anchoCloset, 0.045, 0.035, xc, CLOSET.alto - 0.01, L - 0.002);
  const hojaCloset = (anchoCloset - 0.05) / 2;
  for (const s of [1, -1]) {
    const hoja = new THREE.Group();
    hoja.position.set(s > 0 ? x0 + 0.047 : W - 0.004, 0, L - 0.006);
    room.add(hoja);
    pieza(hoja, LACA, hojaCloset - 0.004, CLOSET.alto - 0.06, 0.022, (s * hojaCloset) / 2, CLOSET.alto / 2 - 0.01, 0, 0.004);
    for (const z of [-0.024, 0.024]) {
      poner(hoja, new THREE.SphereGeometry(0.014, 20, 14), METAL, s * (hojaCloset - 0.045), 1.05, z);
    }
    moviles.push(new Movil(hoja, (k) => { hoja.rotation.y = s * k * (s > 0 ? 1.85 : 1.5); }));
  }

  // Ventana: vista, marco corredizo y persiana.
  const vx = (v0 + v1) / 2;
  const vy = (y0 + y1) / 2;
  // Paisaje lejano en arco: se mueve con la vista, como al mirar por una ventana de verdad.
  const arco = 2.3;
  // La imagen mide 5,8 m de alto; más allá se refleja, para que de cerca no se vea dónde termina.
  const cilindro = new THREE.CylinderGeometry(6, 6, 14, 40, 1, true, Math.PI - arco / 2, arco);
  const uvVista = cilindro.attributes.uv;
  for (let i = 0; i < uvVista.count; i++) uvVista.setY(i, 0.5 + (uvVista.getY(i) - 0.5) * (14 / 5.8));
  const vista = new THREE.Mesh(cilindro, PAISAJE);
  vista.position.set(vx, 2.35, -L);
  vista.raycast = () => {};
  room.add(vista);
  for (const s of [-1, 1]) {
    pieza(room, LACA, 0.045, 1.34, 0.035, vx + s * 0.665, vy, -L + 0.017);
    pieza(room, LACA, 1.37, 0.045, 0.035, vx, vy + s * 0.645, -L + 0.017);
  }
  pieza(room, LACA, 0.045, 1.25, 0.02, vx, vy, -L + 0.012);
  pieza(room, LACA, 1.42, 0.025, 0.08, vx, vy - 0.675, -L + 0.04);
  const lienzo = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.2),
    new THREE.MeshLambertMaterial({ map: tex.persiana(8), transparent: true, emissive: 0x1c1c1e }));
  atenuar(lienzo.material);
  lienzo.position.set(vx, vy + 0.02, -L + 0.05);
  room.add(lienzo);
  // Solo proyectan la sombra de las franjas opacas; no se ven.
  const invisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  // Lo mismo para el techo y el exterior: evitan que el sol se cuele al pasillo.
  for (const [w, h, d, x, y, z] of [
    [4, 0.1, 5, 0, H + 0.12, 0.6], [2, H + 0.2, 1.3, centro + 1.75, H / 2, fin + 0.6],
    [0.3, H + 0.2, 1.6, centro - 0.9, H / 2, fin + 0.45],
  ]) {
    const tapa = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), invisible);
    tapa.position.set(x, y, z);
    tapa.castShadow = true;
    tapa.raycast = () => {};
    room.add(tapa);
  }
  for (let i = 0; i < 8; i++) {
    const franja = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.081, 0.004), invisible);
    franja.position.set(vx, vy + 0.62 - (i + 0.27) * 0.15, -L + 0.045);
    franja.castShadow = true;
    franja.raycast = () => {};
    room.add(franja);
  }
  pieza(room, BLANCO, 1.36, 0.075, 0.075, vx, vy + 0.655, -L + 0.045, 0.02);
  pieza(room, BLANCO, 1.32, 0.022, 0.022, vx, vy - 0.585, -L + 0.05, 0.01);
  poner(room, new THREE.CylinderGeometry(0.0018, 0.0018, 1.35, 6), BLANCO, vx + 0.71, vy - 0.05, -L + 0.06);

  // Enchufe bajo la ventana.
  pieza(room, BLANCO, 0.115, 0.075, 0.01, 0.02, 0.32, -L + 0.005);
  for (const s of [-1, 0, 1]) pieza(room, RANURA, 0.006, 0.006, 0.002, 0.02 + s * 0.016, 0.32, -L + 0.011, 0.001);

  // Cama nido, con la cabecera hacia la ventana.
  const cama = new THREE.Group();
  cama.position.set(W - 0.5, 0, -L + 0.985);
  room.add(cama);
  const colchon = conMapa(tex.colchon());
  pieza(cama, mat(0xa9aab0), 0.92, 0.13, 1.88, 0, 0.125, 0, 0.03);
  pieza(cama, colchon, 0.93, 0.15, 1.89, 0, 0.262, 0, 0.04);
  for (const x of [-0.4, 0.4]) for (const z of [-0.86, 0.86]) {
    poner(cama, new THREE.CylinderGeometry(0.02, 0.016, 0.07, 14), mat(0x2b2826), x, 0.035, z);
  }
  poner(cama, colcha(), COLCHA, 0, 0.35, 0);

  const azul = almohada(tela({ map: tex.telaAzul() }, 0.3), 0.66, 0.42, 0.15);
  azul.position.set(-0.02, 0.63, -0.84);
  azul.rotation.set(1.05, 0.05, 0);
  const rayada = almohada(tela({ map: tex.telaRayada() }, 0.3), 0.68, 0.44, 0.17);
  rayada.position.set(0.04, 0.61, -0.67);
  rayada.rotation.set(0.62, -0.08, 0);
  for (const a of [azul, rayada]) {
    a.castShadow = a.receiveShadow = true;
    cama.add(a);
  }

  // Cómoda de madera con ocho cajones blancos, en dos columnas.
  const comoda = new THREE.Group();
  const largoC = COMODA.z1 - COMODA.z0;
  const fondoC = COMODA.fondo - 0.02;
  comoda.position.set(-W + 0.01 + fondoC / 2, 0, (COMODA.z0 + COMODA.z1) / 2);
  room.add(comoda);
  const interior = COMODA.alto - 0.03;
  for (const s of [-1, 0, 1]) pieza(comoda, MADERA, fondoC, interior, 0.022, 0, interior / 2, s * (largoC / 2 - 0.011));
  // Por dentro es más oscura: ahí casi no llega la luz.
  const SOMBRA = mat(0x6b5239);
  pieza(comoda, SOMBRA, 0.012, interior, largoC - 0.03, -fondoC / 2 + 0.006, interior / 2, 0);
  for (const z of [-largoC / 2 + 0.023, -0.012, 0.012, largoC / 2 - 0.023]) {
    pieza(comoda, SOMBRA, fondoC - 0.05, interior - 0.08, 0.002, -0.01, interior / 2 + 0.04, z, 0);
  }
  pieza(comoda, SOMBRA, fondoC - 0.05, 0.002, largoC - 0.03, -0.01, interior - 0.001, 0, 0);
  pieza(comoda, MADERA, fondoC - 0.02, 0.02, largoC - 0.03, -0.005, 0.07, 0);
  pieza(comoda, MADERA_H, 0.018, 0.06, largoC - 0.03, fondoC / 2 - 0.02, 0.035, 0);
  pieza(comoda, MADERA_H, fondoC + 0.015, 0.03, largoC + 0.01, 0.0075, COMODA.alto - 0.015, 0, 0.003);
  const altoFila = (interior - 0.085) / 4;
  const anchoCajon = largoC / 2 - 0.03;
  // Travesaños que se ven en las ranuras, siempre por debajo del piso del cajón.
  for (let i = 1; i <= 4; i++) {
    pieza(comoda, MADERA_SOMBRA, 0.02, 0.036, largoC - 0.03, fondoC / 2 - 0.03, 0.095 + i * altoFila - 0.025, 0, 0.001);
  }
  const ABEDUL = ARCE;
  const ABEDUL_CLARO = mat(0xeee3cf);
  const penumbra = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const penumbraPiso = penumbra(tex.penumbraPiso());
  const penumbraPared = penumbra(tex.penumbraPared());
  // Orden: de abajo hacia arriba, primero la columna de la puerta.
  const cajones = [1, -1].flatMap((lado) => [0, 1, 2, 3].map((fila) => {
    const cajon = new THREE.Group();
    cajon.position.set(0, 0.095 + fila * altoFila, (lado * largoC) / 4);
    comoda.add(cajon);
    const h = altoFila - 0.028;
    pieza(cajon, LACA, 0.018, h + 0.004, anchoCajon, fondoC / 2 - 0.007, h / 2 - 0.006, 0, 0.003);
    // Lo de adentro solo se dibuja con el cajón abierto.
    const dentro = new THREE.Group();
    dentro.visible = false;
    cajon.add(dentro);
    const x0 = -fondoC / 2 + 0.03; // cara trasera
    const x1 = fondoC / 2 - 0.016; // reverso del frente
    const largoD = x1 - x0;
    const medio = (x0 + x1) / 2;
    const anchoD = anchoCajon - 0.03;
    pieza(dentro, ABEDUL, largoD, 0.01, anchoD, medio, 0, 0, 0);
    pieza(dentro, ABEDUL_CLARO, 0.012, 0.13, anchoD, x0 + 0.006, 0.065, 0, 0.002);
    for (const s of [-1, 1]) pieza(dentro, ABEDUL_CLARO, largoD, 0.13, 0.012, medio, 0.065, s * (anchoD / 2 - 0.006), 0.002);
    // Penumbra en los rincones: el piso y las cuatro caras interiores.
    const w = largoD - 0.012;
    const a = anchoD - 0.024;
    const cara = (textura: THREE.Material, ancho: number, alto: number, x: number, y: number, z: number, rx: number, ry: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), textura);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0);
      m.receiveShadow = false;
      m.raycast = () => {};
      dentro.add(m);
    };
    cara(penumbraPiso, w, a, medio + 0.006, 0.0058, 0, -Math.PI / 2, 0);
    cara(penumbraPared, a, 0.128, x0 + 0.0128, 0.068, 0, 0, Math.PI / 2);
    cara(penumbraPared, a, 0.128, x1 - 0.0008, 0.068, 0, 0, -Math.PI / 2);
    cara(penumbraPared, w, 0.128, medio + 0.006, 0.068, -a / 2 + 0.0008, 0, 0);
    cara(penumbraPared, w, 0.128, medio + 0.006, 0.068, a / 2 - 0.0008, 0, Math.PI);
    moviles.push(new Movil(cajon, (k) => {
      cajon.position.x = k * 0.3;
      dentro.visible = k > 0;
    }));
    return dentro;
  }));

  // Repisas de los peluches, con sus soportes de madera.
  for (const { z: zr, y, largo } of REPISAS) {
    pieza(room, LACA, FONDO_REPISA, 0.03, largo, -W + FONDO_REPISA / 2, y, zr);
    for (const z of [zr - largo / 2 + 0.07, zr + largo / 2 - 0.07]) {
      // Poste, travesaño que parte de su cara y diagonal cortada al ras de ambos.
      const veta = (malla: THREE.Mesh, n: number) => vetaFina(malla.geometry, 1.8, z + n * 0.37);
      veta(pieza(room, MADERA, 0.022, 0.2, 0.03, -W + 0.011, y - 0.115, z, 0.0015), 0);
      const travesano = pieza(room, MADERA, 0.022, 0.158, 0.03, -W + 0.101, y - 0.026, z, 0.0015);
      travesano.rotation.z = -Math.PI / 2;
      veta(travesano, 1);
      veta(poner(room, diagonal(0.122, 0.022, 0.026), MADERA, -W + 0.022, y - 0.037, z), 2);
    }
  }

  if (!ORDENADA) {
    pieza(room, COLCHA, 0.46, 1.2, 0.07, p1 + muroCloset / 2, 0.6, L - 0.05, 0.03);
    pieza(room, METAL, 0.42, 1.06, 0.02, p1 + muroCloset / 2 - 0.01, 0.53, L - 0.1);
    pieza(room, mat(0x8a6a48), 0.39, 1.03, 0.022, p1 + muroCloset / 2 - 0.01, 0.53, L - 0.1);
    pieza(room, mat(0x4b3f38), 0.34, 0.75, 0.24, W - 0.22, 0.375, -L + 2.1, 0.08);
    const plastico = new THREE.MeshLambertMaterial({ color: 0xdfe6ea, transparent: true, opacity: 0.8 });
    for (const i of [0, 1]) pieza(room, plastico, 0.62, 0.27, 0.42, -W + 0.4, 0.14 + i * 0.29, -L + 0.25, 0.03);
    pieza(room, mat(0xc0503f), 0.45, 0.1, 0.32, -W + 0.4, 0.62, -L + 0.25);
  }

  // Va al final: las hojas del clóset son las dos primeras de "moviles".
  const girarPuerta = (k: number) => { puerta.rotation.y = THREE.MathUtils.lerp(ABIERTA, CERRADA, k); };
  const movilPuerta = new Movil(puerta, girarPuerta);
  moviles.push(movilPuerta);

  return { room, suelos: [suelo, sueloHueco], moviles, cajones, puerta: { grupo: puerta, movil: movilPuerta, girar: girarPuerta }, luz: { interruptor, tecla } };
}
