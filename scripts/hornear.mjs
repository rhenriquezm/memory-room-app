// Calcula cómo se reparten la luz de la ventana, la de la lámpara del techo y la del
// televisor (con rebotes) y las guarda en src/luz.json, src/luz-lampara.json y
// src/luz-tele.json. Hay que repetirlo si cambian las medidas o los muebles grandes:
//   npm run hornear              las tres
//   npm run hornear -- tele      solo una (ventana, lampara o tele)
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { rolldown } from 'rolldown';

const raiz = resolve(import.meta.dirname, '..');
const paquete = await rolldown({ input: join(raiz, 'src/fisica.ts'), platform: 'node' });
const { output } = await paquete.generate({ format: 'esm' });
const { FIJAS, HOJAS_CLOSET, LAMPARA, SOL, VENTANA } = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
const config = await import('../src/config.ts');

const W = config.ROOM.ancho / 2;
const L = config.ROOM.largo / 2;
const F = config.ROOM.fondoPuerta;
const H = config.ROOM.alto;
// La puerta no está en la lista: se mueve y no se usa para la luz.
const solidos = [...FIJAS, ...HOJAS_CLOSET].map((b) => [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]);
const cuarto = [-W, 0, -L, W, H, L + F];
const PASA = 0.5; // luz que deja pasar la persiana
const sol = SOL.map((v) => -v / Math.hypot(...SOL)); // hacia el sol

// Choque más cercano: [distancia, eje, sentido, es cuarto].
function trazar(o, d) {
  let t = Infinity;
  let eje = 0;
  for (let a = 0; a < 3; a++) {
    if (!d[a]) continue;
    const k = ((d[a] > 0 ? cuarto[a + 3] : cuarto[a]) - o[a]) / d[a];
    if (k < t) { t = k; eje = a; }
  }
  let deCuarto = true;
  for (const b of solidos) {
    let t0 = 1e-5;
    let t1 = t;
    let e = -1;
    for (let a = 0; a < 3; a++) {
      const inv = 1 / (d[a] || 1e-12);
      let n = (b[a] - o[a]) * inv;
      let f = (b[a + 3] - o[a]) * inv;
      if (n > f) [n, f] = [f, n];
      if (n > t0) { t0 = n; e = a; }
      if (f < t1) t1 = f;
      if (t0 >= t1) { e = -1; break; }
    }
    if (e >= 0) { t = t0; eje = e; deCuarto = false; }
  }
  return [t, eje, d[eje] > 0 ? -1 : 1, deCuarto];
}
const enVentana = (p) => p[0] > VENTANA.x0 && p[0] < VENTANA.x1 && p[1] > VENTANA.y0 && p[1] < VENTANA.y1;
const punto = (o, d, t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];

function rebote(eje, s) {
  const r = Math.sqrt(Math.random());
  const f = 2 * Math.PI * Math.random();
  const d = [0, 0, 0];
  d[eje] = s * Math.sqrt(1 - r * r);
  d[(eje + 1) % 3] = r * Math.cos(f);
  d[(eje + 2) % 3] = r * Math.sin(f);
  return d;
}

// Colores de la luz y de lo que la rebota.
const CIELO = [0.93, 1, 1.09].map((v) => v * PASA);
const COLOR_SOL = [1.12, 0.97, 0.76].map((v) => v * 2 * PASA);
const PINTURA = [0.84, 0.825, 0.795];
const PISO = [0.46, 0.43, 0.39];
const MUEBLE = [0.69, 0.66, 0.61];
const PERSIANA = [0.22, 0.24, 0.32];

function solDirecto(p, eje, s) {
  const cos = sol[eje] * s;
  if (cos <= 0) return 0;
  const [t, e, , deCuarto] = trazar(p, sol);
  return deCuarto && e === 2 && sol[2] < 0 && enVentana(punto(p, sol, t)) ? cos : 0;
}

// Luz directa de la lámpara: una esfera difusa bajo el techo, con sombras suaves.
const COLOR_LAMPARA = [1.13, 1, 0.8];
function lamparaDirecta(p, eje, s) {
  const o = LAMPARA.map((v) => v + (Math.random() - 0.5) * 0.2);
  o[1] = Math.min(o[1], H - 0.02);
  const d = o.map((v, i) => v - p[i]);
  const largo = Math.hypot(...d);
  const dir = d.map((v) => v / largo);
  const cos = dir[eje] * s;
  if (cos <= 0 || trazar(p, dir)[0] < largo) return 0;
  return cos / Math.max(largo * largo, 0.06);
}

// Luz directa de la pantalla: sale de un punto al azar y alumbra hacia adelante.
const { TELE } = config;
function teleDirecta(p, eje, s) {
  const o = [W - 0.05, TELE.y + (Math.random() - 0.5) * TELE.ancho * (9 / 16), TELE.z + (Math.random() - 0.5) * TELE.ancho];
  const d = o.map((v, i) => v - p[i]);
  const largo = Math.hypot(...d);
  const dir = d.map((v) => v / largo);
  const cos = dir[eje] * s;
  if (cos <= 0 || dir[0] <= 0 || trazar(p, dir)[0] < largo) return 0;
  return (cos * dir[0]) / Math.max(largo * largo, 0.06);
}

let modo = 'ventana';
// Suma en "total" la luz (r, g, b) que llega a un punto por un camino al azar.
function luz(p, eje, s, total) {
  const k = [1, 1, 1];
  if (modo !== 'ventana') {
    const [directa, tono] = modo === 'tele' ? [teleDirecta, [1, 1, 1]] : [lamparaDirecta, COLOR_LAMPARA];
    for (let n = 0; n < 5; n++) {
      const directo = directa(p, eje, s);
      for (let c = 0; c < 3; c++) total[c] += k[c] * directo * tono[c];
      const d = rebote(eje, s);
      const [t, e, signo, deCuarto] = trazar(p, d);
      p = punto(p, d, t);
      p[e] += signo * 1e-4;
      const color = deCuarto ? (e === 1 && signo > 0 ? PISO : e === 2 && d[2] < 0 && enVentana(p) ? PERSIANA : PINTURA) : MUEBLE;
      for (let c = 0; c < 3; c++) k[c] *= color[c];
      eje = e;
      s = signo;
    }
    return;
  }
  for (let n = 0; n < 6; n++) {
    const d = rebote(eje, s);
    const [t, e, signo, deCuarto] = trazar(p, d);
    p = punto(p, d, t);
    p[e] += signo * 1e-4;
    if (deCuarto && e === 2 && d[2] < 0 && enVentana(p)) {
      for (let c = 0; c < 3; c++) total[c] += k[c] * CIELO[c];
      return;
    }
    const color = deCuarto ? (e === 1 && signo > 0 ? PISO : PINTURA) : MUEBLE;
    const directo = solDirecto(p, e, signo);
    for (let c = 0; c < 3; c++) {
      k[c] *= color[c];
      total[c] += k[c] * directo * COLOR_SOL[c];
    }
    eje = e;
    s = signo;
  }
}

const e = 0.002;
const [a, b] = [-L, L + F];
const lerp = (x, y, t) => x + (y - x) * t;
// Cada superficie: tamaño, posición según (u, v) y hacia dónde mira.
const superficies = {
  suelo: [72, 100, (u, v) => [lerp(-W, W, u), e, lerp(a, b, v)], 1, 1],
  techo: [40, 50, (u, v) => [lerp(-W, W, u), H - e, lerp(a, b, v)], 1, -1],
  norte: [64, 64, (u, v) => [lerp(-W, W, u), v * H, a + e], 2, 1],
  sur: [48, 48, (u, v) => [lerp(-W, W, u), v * H, L - e], 2, -1],
  oeste: [120, 96, (u, v) => [-W + e, v * H, lerp(a, b, u)], 0, 1],
  este: [64, 56, (u, v) => [W - e, v * H, lerp(a, b, u)], 0, -1],
};
// Sondas repartidas por el aire: luz que llega desde cada lado (x+, x-, y+, y-, z+, z-).
// Con ellas se iluminan los muebles y los peluches.
const SONDAS = [14, 11, 16];
const enSonda = (i) => [
  lerp(-W, W, ((i % SONDAS[0]) + 0.5) / SONDAS[0]),
  lerp(0, H, ((Math.floor(i / SONDAS[0]) % SONDAS[1]) + 0.5) / SONDAS[1]),
  lerp(a, b, (Math.floor(i / SONDAS[0] / SONDAS[1]) + 0.5) / SONDAS[2]),
];
const dentro = (p) => solidos.some((q) => [0, 1, 2].every((i) => p[i] > q[i] && p[i] < q[i + 3]));
const enCloset = (p) => p[2] > L && p[0] > -W + config.HUECO_PUERTA;
const MUESTRAS = 1800;
const POR_SONDA = 900;
const NS = SONDAS[0] * SONDAS[1] * SONDAS[2];
function calcularSondas(c) {
  let m = Array.from({ length: NS }, (_, i) => {
    const p = enSonda(i);
    if (dentro(p) || enCloset(p)) return null;
    const total = [0, 0, 0];
    for (let n = 0; n < POR_SONDA; n++) luz(p, c >> 1, c % 2 ? -1 : 1, total);
    return total.map((v) => v / POR_SONDA);
  });
  while (m.includes(null)) {
    m = m.map((v, i) => {
      if (v) return v;
      const [x, y, z] = [i % SONDAS[0], Math.floor(i / SONDAS[0]) % SONDAS[1], Math.floor(i / SONDAS[0] / SONDAS[1])];
      const cerca = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
        .map(([dx, dy, dz]) => [x + dx, y + dy, z + dz])
        .filter((q) => q.every((k, n) => k >= 0 && k < SONDAS[n]))
        .map(([qx, qy, qz]) => m[(qz * SONDAS[1] + qy) * SONDAS[0] + qx]).filter(Boolean);
      return cerca.length ? [0, 1, 2].map((k) => cerca.reduce((t, q) => t + q[k], 0) / cerca.length) : null;
    });
  }
  return { w: NS, h: 1, canales: [0, 1, 2].map((k) => m.map((v) => v[k])) };
}
function calcularSuperficie(nombre) {
  const [w, h, donde, eje, s] = superficies[nombre];
  const canales = [0, 1, 2].map(() => new Float32Array(w * h).fill(-1));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const total = [0, 0, 0];
      let n = 0;
      for (let i = 0; i < MUESTRAS; i++) {
        const p = donde((x + Math.random()) / w, (y + Math.random()) / h);
        if (dentro(p)) continue;
        luz(p, eje, s, total);
        n++;
      }
      if (n > MUESTRAS * 0.1) canales.forEach((m, c) => { m[y * w + x] = total[c] / n; });
    }
  }
  // Rellena lo tapado por muebles y suaviza el ruido, sin mezclar ambos.
  const vecinos = (g, x, y) => {
    let v = 0;
    let k = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (x + i < 0 || y + j < 0 || x + i >= w || y + j >= h) continue;
      const q = g[(y + j) * w + x + i];
      if (q < 0) continue;
      const peso = (2 - Math.abs(i)) * (2 - Math.abs(j));
      v += q * peso;
      k += peso;
    }
    return k ? v / k : -1;
  };
  return {
    w, h,
    canales: canales.map((m) => {
      for (let k = 0; k < 2; k++) m = m.map((v, i) => (v < 0 ? v : vecinos(m, i % w, Math.floor(i / w))));
      for (let k = 0; k < 60 && m.includes(-1); k++) m = m.map((v, i) => (v >= 0 ? v : vecinos(m, i % w, Math.floor(i / w))));
      return m;
    }),
  };
}

// El cálculo se reparte entre los núcleos, dejando un par libres.
const tareas = ['oeste', 'suelo', 'norte', 'este', 'sur', 'techo', ...[0, 1, 2, 3, 4, 5].map((c) => `sonda${c}`)];
let crudo = {};
if (!isMainThread) {
  parentPort.on('message', ([m, t]) => {
    modo = m;
    parentPort.postMessage([t, t.startsWith('sonda') ? calcularSondas(+t.slice(5)) : calcularSuperficie(t)]);
  });
} else {
  const pedido = process.argv[2];
  for (const m of pedido ? [pedido] : ['ventana', 'lampara', 'tele']) {
    modo = m;
    crudo = {};
    const pendientes = [...tareas];
    await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise((listo, error) => {
      const obrero = new Worker(new URL(import.meta.url));
      const seguir = () => (pendientes.length ? obrero.postMessage([m, pendientes.shift()]) : obrero.terminate().then(listo));
      obrero.on('error', error).on('message', ([t, r]) => { crudo[t] = r; seguir(); });
      seguir();
    })));
    guardar();
  }
}

function guardar() {
  const brillo = ([r, g, b]) => 0.3 * r + 0.55 * g + 0.15 * b;
  const todos = Object.entries(crudo).filter(([n]) => n in superficies)
    .flatMap(([, { canales: [r, g, b] }]) => Array.from(r, (v, i) => brillo([v, g[i], b[i]]))).sort((x, y) => x - y);
  const maximo = todos[Math.floor(todos.length * 0.9)];
  // Balance de blancos: como una cámara, compensa casi todo el tono dominante.
  const medio = [0, 1, 2].map((c) => ['suelo', 'techo', 'norte', 'sur', 'oeste', 'este']
    .reduce((t, n) => t + crudo[n].canales[c].reduce((q, v) => q + v, 0) / crudo[n].canales[c].length, 0));
  const balance = medio.map((v) => (medio[1] / v) ** ({ ventana: 0.8, lampara: 0.55, tele: 0.8 })[modo]); // la lámpara queda más cálida
  // Se guarda la raíz de la luz (de 0 a 1,5) para no perder detalle en lo oscuro.
  const salida = { sondas: { n: SONDAS, datos: '' } };
  const sondas = [];
  for (const nombre of tareas) {
    const { w, h, canales } = crudo[nombre];
    const alfa = nombre in superficies;
    const bytes = [];
    let suma = 0;
    for (let i = 0; i < w * h; i++) {
      const c = canales.map((m, k) => Math.max(0, m[i]) * balance[k]);
      const y = brillo(c) + 1e-6;
      const nuevo = 0.07 + 0.93 * (y / maximo) ** 1.05;
      suma += nuevo;
      bytes.push(...c.map((v) => Math.round(255 * Math.sqrt(Math.min(1, (nuevo * (v + 1e-6)) / y / 1.5)))));
      if (alfa) bytes.push(255);
    }
    console.log(nombre.padEnd(7), 'media', (suma / w / h).toFixed(2));
    if (alfa) salida[nombre] = { w, h, datos: Buffer.from(bytes).toString('base64') };
    else sondas.push(...bytes);
  }
  salida.sondas.datos = Buffer.from(sondas).toString('base64');
  writeFileSync(join(raiz, modo === 'ventana' ? 'src/luz.json' : `src/luz-${modo}.json`), `${JSON.stringify(salida)}\n`);
}
