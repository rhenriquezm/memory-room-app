import * as THREE from 'three';
import { COMODA, PARED } from './medidas';
import { pieza } from './room';
import { mimbre } from './texturas';

// Lo que hay sobre la cómoda: lápices, canasto con juguetes y lámpara.

const mat = (color: number) => new THREE.MeshLambertMaterial({ color });

function malla(padre: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  padre.add(o);
  return o;
}

function lampara() {
  const g = new THREE.Group();
  const perfil = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const base = new THREE.MeshPhongMaterial({ color: 0xf1f3ee, specular: 0x444444, shininess: 40 });
  malla(g, perfil([[0, 0], [0.05, 0], [0.054, 0.012], [0.052, 0.03], [0.05, 0.032]]), new THREE.MeshPhongMaterial({ color: 0x8fc9b4, specular: 0x444444, shininess: 40 }));
  malla(g, perfil([[0.05, 0.032], [0.049, 0.11], [0.04, 0.122], [0, 0.124]]), base);
  malla(g, perfil([[0.125, 0.105], [0.127, 0.112], [0.06, 0.2], [0.05, 0.206], [0, 0.207]]),
    new THREE.MeshLambertMaterial({ color: 0xfdfbf5, emissive: 0x2c2820, side: THREE.DoubleSide }));
  malla(g, new THREE.CylinderGeometry(0.03, 0.03, 0.004, 32), mat(0x8fc9b4), 0, 0.208, 0);
  return g;
}

function canasto() {
  const g = new THREE.Group();
  const m = new THREE.MeshPhongMaterial({ map: mimbre(), bumpMap: mimbre(), bumpScale: 2, specular: 0x222222, shininess: 20 });
  const [w, h, d] = [0.3, 0.14, 0.2];
  // Mira hacia x+: el largo va en z.
  for (const s of [-1, 1]) {
    pieza(g, m, 0.01, h, w, s * (d / 2), h / 2, 0, 0.003);
    pieza(g, m, d, h, 0.01, 0, h / 2, s * (w / 2), 0.003);
    pieza(g, mat(0x85888b), 0.016, 0.012, w + 0.016, s * (d / 2), h, 0, 0.005);
    pieza(g, mat(0x85888b), d + 0.016, 0.012, 0.016, 0, h, s * (w / 2), 0.005);
  }
  pieza(g, mat(0x5d6063), d - 0.01, 0.01, w - 0.01, 0, 0.06, 0, 0.002);

  // Libro y pizarra atrás, juguetes de colores adelante.
  pieza(g, mat(0x6fa9cf), 0.012, 0.25, 0.23, -0.078, 0.18, 0.005, 0.003).rotation.z = 0.08;
  pieza(g, mat(0xf0d98a), 0.013, 0.04, 0.15, -0.0745, 0.27, 0.005, 0.002).rotation.z = 0.08;
  pieza(g, mat(0xb8506a), 0.012, 0.2, 0.17, -0.052, 0.165, 0.02, 0.003).rotation.z = 0.08;
  pieza(g, mat(0x2b3140), 0.013, 0.165, 0.145, -0.0505, 0.162, 0.02, 0.002).rotation.z = 0.08;
  const bola = new THREE.SphereGeometry(1, 20, 14);
  const juguetes: [number, number, number, number, number][] = [
    [0xe88f3c, 0.05, 0.135, 0.07, 0.034], [0x8c9096, 0.035, 0.15, -0.005, 0.04], [0x3e6fae, 0.03, 0.152, -0.085, 0.042],
    [0x5aa77c, 0.02, 0.128, 0.115, 0.03], [0xc9434e, 0.07, 0.122, -0.12, 0.024], [0xf0c75a, 0.075, 0.12, 0.025, 0.022],
    [0x7f69b0, -0.005, 0.125, 0.045, 0.034], [0x6d747c, 0.05, 0.182, -0.025, 0.016], [0x6d747c, 0.05, 0.182, 0.018, 0.016],
  ];
  for (const [c, x, y, z, r] of juguetes) malla(g, bola, mat(c), x, y, z).scale.setScalar(r);
  return g;
}

function cajaLapices() {
  const g = new THREE.Group();
  pieza(g, mat(0x9bc04e), 0.08, 0.16, 0.12, 0, 0.08, 0, 0.003);
  const colores = [0xd8473f, 0xee8a3a, 0xf3c944, 0x4fa35a, 0x3f7fc4, 0x7654a8, 0xc75a93];
  for (const [fila, y] of [0.108, 0.055].entries()) {
    pieza(g, mat(0xf6f1e4), 0.002, 0.04, 0.1, 0.0405, y, 0, 0.0005);
    colores.forEach((c, i) => pieza(g, mat(colores[(i + fila * 3) % 7] ?? c), 0.004, 0.034, 0.009, 0.0415, y, -0.036 + i * 0.012, 0.0015));
  }
  pieza(g, mat(0xf0c33c), 0.01, 0.012, 0.07, 0, 0.17, 0, 0.004);
  return g;
}

export function decorarComoda(room: THREE.Object3D) {
  const poner = (o: THREE.Object3D, x: number, z: number, giro = 0) => {
    o.position.set(PARED + x, COMODA.alto, z);
    o.rotation.y = giro;
    room.add(o);
  };
  poner(cajaLapices(), 0.17, 0.19, -0.15);
  poner(canasto(), 0.17, -0.005, 0.02);
  poner(lampara(), 0.2, -0.71);
  // Un cuento sobre la cubierta.
  const cuento = new THREE.Group();
  pieza(cuento, mat(0x3f6b57), 0.15, 0.008, 0.11, 0, 0.004, 0, 0.002);
  pieza(cuento, mat(0xe8dcc0), 0.09, 0.001, 0.06, 0, 0.0088, 0, 0.0004);
  poner(cuento, 0.42, -0.5, 0.35);
}
