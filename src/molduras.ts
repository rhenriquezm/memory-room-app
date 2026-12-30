import * as THREE from 'three';

// Molduras continuas, con las esquinas cortadas a 45° (a inglete), y piezas de madera
// que calzan entre sí.

export type Punto = [number, number];

// Lleva un perfil a lo largo de un camino. El camino va en el plano XZ con la pieza a
// la izquierda de la pared: cada punto del perfil es [distancia a la pared, altura], y
// el perfil se recorre dejando su cara visible a la derecha.
export function moldura(perfil: Punto[], camino: Punto[], cerrado = false) {
  const posiciones: number[] = [];
  const normales: number[] = [];
  const uvs: number[] = [];
  const n = camino.length;
  const tramos = cerrado ? n : n - 1;
  const direccion = (i: number): Punto => {
    const [a, b] = [camino[(i + n) % n], camino[(i + 1 + n) % n]];
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo];
  };
  const haciaAdentro = ([x, z]: Punto): Punto => [-z, x];
  // En cada esquina, hacia dónde y cuánto se corre el perfil por metro de ancho.
  const inglete = camino.map((_, i): Punto => {
    const antes = haciaAdentro(direccion(cerrado || i > 0 ? i - 1 : 0));
    const despues = haciaAdentro(direccion(cerrado || i < n - 1 ? i : n - 2));
    const k = 1 + antes[0] * despues[0] + antes[1] * despues[1];
    return [(antes[0] + despues[0]) / k, (antes[1] + despues[1]) / k];
  });

  // Normales del perfil: suaves en las curvas y marcadas en los cantos.
  const caras = perfil.slice(1).map(([d, y], i): Punto => {
    const [dd, dy] = [d - perfil[i][0], y - perfil[i][1]];
    const largo = Math.hypot(dd, dy);
    return [dy / largo, -dd / largo];
  });
  const normal = (cara: number, vecina: number): Punto => {
    const [a, b] = [caras[cara], caras[vecina]];
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.75) return a;
    const largo = Math.hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / largo, (a[1] + b[1]) / largo];
  };
  const recorrido = perfil.map((_, i) => perfil.slice(1, i + 1)
    .reduce((t, [d, y], j) => t + Math.hypot(d - perfil[j][0], y - perfil[j][1]), 0));

  for (let i = 0; i < tramos; i++) {
    const j = (i + 1) % n;
    const [a, b] = [camino[i], camino[j]];
    const t = direccion(i);
    const adentro = haciaAdentro(t);
    // Se divide a lo largo para que la luz varíe como en la pared.
    const partes = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2));
    const punto = (k: number, [d, y]: Punto) => {
      const f = k / partes;
      const x0 = a[0] + inglete[i][0] * d;
      const z0 = a[1] + inglete[i][1] * d;
      return [x0 + (b[0] + inglete[j][0] * d - x0) * f, y, z0 + (b[1] + inglete[j][1] * d - z0) * f];
    };
    for (let c = 0; c < caras.length; c++) {
      const normalEn = ([nd, ny]: Punto) => [adentro[0] * nd, ny, adentro[1] * nd];
      const [n0, n1] = [normalEn(normal(c, c - 1)), normalEn(normal(c, c + 1))];
      for (let k = 0; k < partes; k++) {
        const v = [punto(k, perfil[c]), punto(k + 1, perfil[c]), punto(k + 1, perfil[c + 1]), punto(k, perfil[c + 1])];
        for (const q of [0, 1, 2, 0, 2, 3]) {
          posiciones.push(...v[q]);
          normales.push(...(q < 2 ? n0 : n1));
          uvs.push(recorrido[q < 2 ? c : c + 1], v[q][0] * t[0] + v[q][2] * t[1]);
        }
      }
    }
  }
  // Tapas en las puntas.
  if (!cerrado) {
    const forma = perfil.map(([d, y]) => new THREE.Vector2(d, y));
    const triangulos = THREE.ShapeUtils.triangulateShape(forma, []);
    for (const [i, s] of [[0, -1], [n - 1, 1]]) {
      const t = direccion(i ? n - 2 : 0);
      for (const tri of triangulos) {
        const p = tri.map((q) => [camino[i][0] + inglete[i][0] * perfil[q][0], perfil[q][1], camino[i][1] + inglete[i][1] * perfil[q][0]]);
        const [u, w] = [1, 2].map((q) => new THREE.Vector3(...p[q].map((x, e) => x - p[0][e]) as [number, number, number]));
        if (u.cross(w).dot(new THREE.Vector3(t[0] * s, 0, t[1] * s)) < 0) p.reverse();
        for (const x of p) {
          posiciones.push(...x);
          normales.push(t[0] * s, 0, t[1] * s);
          uvs.push(x[1], x[0] + x[2]);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(posiciones, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

// Marco rectangular de w × h por fuera, mirando a z+, con la veta a lo largo de cada
// lado. "ancho" es el de la tabla y "fondo" su grosor.
export function marco(w: number, h: number, ancho: number, fondo: number) {
  const c = Math.min(0.0025, ancho / 5); // canto apenas rebajado
  const perfil: Punto[] = [[ancho, 0], [ancho, fondo - c], [ancho - c, fondo], [c, fondo], [0, fondo - c], [0, 0]];
  return moldura(perfil, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], true).rotateX(Math.PI / 2);
}

// Tabla diagonal entre un poste (cara en x = 0) y un travesaño (cara de abajo en y = 0),
// con las dos puntas cortadas al ras de lo que toca. "lado" es dónde llega en cada uno.
export function diagonal(lado: number, ancho: number, grosor: number) {
  const a = ancho / Math.SQRT2;
  const c = 0.0012;
  const forma = new THREE.Shape([[0, -lado - a], [lado + a, 0], [lado - a, 0], [0, -lado + a]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(forma, { depth: grosor - 2 * c, bevelEnabled: true, bevelSize: 0, bevelThickness: c, bevelSegments: 1 });
  g.translate(0, 0, -grosor / 2 + c);
  const p = g.attributes.position;
  const nn = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const largo = (p.getX(i) + p.getY(i)) / Math.SQRT2;
    const cruzado = (p.getX(i) - p.getY(i)) / Math.SQRT2;
    g.attributes.uv.setXY(i, Math.abs(nn.getZ(i)) > 0.7 ? cruzado : p.getZ(i), largo);
  }
  return g;
}

// Achica la veta en piezas delgadas, que de cerca se verían borrosas.
export function vetaFina(g: THREE.BufferGeometry, k: number, corrida = 0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k + corrida, uv.getY(i) * k + corrida * 1.7);
  return g;
}
