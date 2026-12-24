// Calcula cómo se reparte la luz de la ventana (con rebotes) y la guarda en
// src/luz.json. Hay que repetirlo si cambian las medidas o los muebles grandes:
//   npm run hornear
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { rolldown } from 'rolldown';

const raiz = resolve(import.meta.dirname, '..');
const paquete = await rolldown({ input: join(raiz, 'src/fisica.ts'), platform: 'node' });
const { output } = await paquete.generate({ format: 'esm' });
const { FIJAS, HOJAS_CLOSET, SOL, VENTANA } = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
const config = await import('../src/config.ts');

const W = config.ROOM.ancho / 2;
const L = config.ROOM.largo / 2;
const F = config.ROOM.fondoPuerta;
const H = config.ROOM.alto;
// La hoja de la puerta es solo una caja aproximada: no se usa para la luz.
const solidos = [...FIJAS.slice(0, -1), ...HOJAS_CLOSET].map((b) => [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]);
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

function solDirecto(p, eje, s) {
  const cos = sol[eje] * s;
  if (cos <= 0) return 0;
  const [t, e, , deCuarto] = trazar(p, sol);
  return deCuarto && e === 2 && sol[2] < 0 && enVentana(punto(p, sol, t)) ? 3 * cos * PASA : 0;
}

function luz(p, eje, s) {
  let suma = 0;
  let k = 1;
  for (let n = 0; n < 6; n++) {
    const d = rebote(eje, s);
    const [t, e, signo, deCuarto] = trazar(p, d);
    p = punto(p, d, t);
    p[e] += signo * 1e-4;
    if (deCuarto && e === 2 && d[2] < 0 && enVentana(p)) return suma + k * PASA;
    k *= deCuarto ? (e === 1 && signo > 0 ? 0.42 : 0.84) : 0.7;
    suma += k * solDirecto(p, e, signo);
    eje = e;
    s = signo;
  }
  return suma;
}

const e = 0.002;
const [a, b] = [-L, L + F];
const lerp = (x, y, t) => x + (y - x) * t;
// Cada superficie: tamaño, posición según (u, v) y hacia dónde mira.
const superficies = {
  suelo: [72, 100, (u, v) => [lerp(-W, W, u), e, lerp(a, b, v)], 1, 1],
  techo: [36, 48, (u, v) => [lerp(-W, W, u), H - e, lerp(a, b, v)], 1, -1],
  norte: [48, 48, (u, v) => [lerp(-W, W, u), v * H, a + e], 2, 1],
  sur: [48, 48, (u, v) => [lerp(-W, W, u), v * H, L - e], 2, -1],
  oeste: [80, 64, (u, v) => [-W + e, v * H, lerp(a, b, u)], 0, 1],
  este: [56, 48, (u, v) => [W - e, v * H, lerp(a, b, u)], 0, -1],
  cama: [32, 56, (u, v) => [lerp(FIJAS[0].min.x, FIJAS[0].max.x, u), 0.522, lerp(FIJAS[0].min.z, FIJAS[0].max.z, v)], 1, 1],
};
const dentro = (p) => solidos.some((q) => [0, 1, 2].every((i) => p[i] > q[i] && p[i] < q[i + 3]));
const MUESTRAS = 500;
const crudo = {};
for (const [nombre, [w, h, donde, eje, s]] of Object.entries(superficies)) {
  let m = new Float32Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let suma = 0;
      let n = 0;
      for (let i = 0; i < MUESTRAS; i++) {
        const p = donde((x + Math.random()) / w, (y + Math.random()) / h);
        if (dentro(p)) continue;
        suma += luz(p, eje, s);
        n++;
      }
      if (n > MUESTRAS * 0.1) m[y * w + x] = suma / n;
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
  m = m.map((v, i) => (v < 0 ? v : vecinos(m, i % w, Math.floor(i / w))));
  for (let k = 0; k < 60 && m.includes(-1); k++) m = m.map((v, i) => (v >= 0 ? v : vecinos(m, i % w, Math.floor(i / w))));
  crudo[nombre] = { w, h, m };
}
const todos = Object.values(crudo).flatMap(({ m }) => [...m]).filter((v) => v >= 0).sort((x, y) => x - y);
const maximo = todos[Math.floor(todos.length * 0.93)];
const salida = {};
for (const [nombre, { w, h, m }] of Object.entries(crudo)) {
  const bytes = Uint8Array.from(m, (v) => Math.round(255 * (0.3 + 0.7 * Math.min(1, Math.max(0, v) / maximo) ** 0.6)));
  const orden = [...bytes].sort((x, y) => x - y);
  console.log(nombre.padEnd(6), 'min', orden[0], 'media', orden[orden.length >> 1], 'max', orden.at(-1));
  salida[nombre] = { w, h, datos: Buffer.from(bytes).toString('base64') };
}
writeFileSync(join(raiz, 'src/luz.json'), `${JSON.stringify(salida)}\n`);
