import * as THREE from 'three';

// Texturas dibujadas por código: no pesan y no usan fotos.

function azar(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Ruido suave que se repite sin costuras. n = celdas por lado.
function ruido(n: number, semilla: number, ny = n) {
  const r = azar(semilla);
  const g = Array.from({ length: n * ny }, r);
  const suave = (t: number) => t * t * (3 - 2 * t);
  return (u: number, v: number) => {
    const x = u * n;
    const y = v * ny;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = suave(x - x0);
    const fy = suave(y - y0);
    const en = (i: number, j: number) => g[(((j % ny) + ny) % ny) * n + (((i % n) + n) % n)];
    const a = en(x0, y0) * (1 - fx) + en(x0 + 1, y0) * fx;
    const b = en(x0, y0 + 1) * (1 - fx) + en(x0 + 1, y0 + 1) * fx;
    return a * (1 - fy) + b * fy;
  };
}

function pintar(ancho: number, alto: number, f: (u: number, v: number) => number[], color = true) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const c = lienzo.getContext('2d')!;
  const img = c.createImageData(ancho, alto);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const p = f(x / ancho, y / alto);
      const i = (y * ancho + x) * 4;
      img.data[i] = p[0];
      img.data[i + 1] = p[1];
      img.data[i + 2] = p[2];
      img.data[i + 3] = p[3] ?? 255;
    }
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(lienzo);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const tono = (c: number[], k: number) => c.map((x) => Math.max(0, Math.min(255, x * k)));

// "metros": cuánto mide un mosaico. Las UV de las piezas están en metros.
function medir(t: THREE.Texture, metros: number, metrosV = metros) {
  t.repeat.set(1 / metros, 1 / metrosV);
  return t;
}

// Alfombra de mechones: celdas irregulares, cada una un nudo de lana con hebras.
const mechones = (() => {
  let listo: { altura: Float32Array; tinte: Float32Array } | undefined;
  return () => {
    if (listo) return listo;
    const n = 512;
    const celdas = 40;
    const r = azar(17);
    const nudos = Array.from({ length: celdas * celdas }, () => ({
      dx: 0.5 + 0.7 * (r() - 0.5), dy: 0.5 + 0.7 * (r() - 0.5), a: r() * Math.PI, tono: r(), alto: 0.75 + 0.25 * r(),
    }));
    const altura = new Float32Array(n * n);
    const tinte = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (x / n) * celdas;
      const v = (y / n) * celdas;
      let mejor = 9;
      let h = 0;
      let t = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = Math.floor(u) + i;
        const cy = Math.floor(v) + j;
        const k = nudos[((cy + celdas) % celdas) * celdas + ((cx + celdas) % celdas)];
        const px = u - cx - k.dx;
        const py = v - cy - k.dy;
        const largo = px * Math.cos(k.a) + py * Math.sin(k.a);
        const ancho = -px * Math.sin(k.a) + py * Math.cos(k.a);
        const d = Math.hypot(largo * 0.8, ancho * 1.25);
        if (d >= mejor) continue;
        mejor = d;
        const hebra = 0.5 + 0.5 * Math.sin((ancho * 5 + largo * 1.6) * Math.PI * 2);
        h = Math.max(0, 1 - d * d * 1.9) * k.alto * (0.86 + 0.14 * hebra);
        t = k.tono * 0.7 + hebra * 0.3;
      }
      altura[y * n + x] = h;
      tinte[y * n + x] = t;
    }
    listo = { altura, tinte };
    return listo;
  };
})();
const indice = (u: number, v: number) => Math.round(v * 512) * 512 + Math.round(u * 512);

export function alfombra() {
  const { altura, tinte } = mechones();
  return medir(pintar(512, 512, (u, v) => {
    const i = indice(u, v);
    return tono([214, 209, 199], 0.62 + 0.36 * altura[i] + 0.16 * tinte[i]);
  }), 0.42);
}

export function relieveAlfombra() {
  const { altura } = mechones();
  return medir(pintar(512, 512, (u, v) => Array(3).fill(255 * altura[indice(u, v)]), false), 0.42);
}

// Tejido plástico tipo mimbre.
export function mimbre() {
  return medir(pintar(256, 256, (u, v) => {
    const x = u * 8;
    const y = v * 16;
    const fila = Math.floor(y);
    const onda = Math.abs(Math.sin(Math.PI * (x + (fila % 2) * 0.5)));
    const lomo = Math.sin(Math.PI * (y % 1));
    return tono([150, 153, 156], 0.55 + 0.5 * onda * lomo);
  }), 0.12);
}

// Pintura apenas rugosa, como de rodillo.
export function relievePared() {
  const a = ruido(90, 73);
  const b = ruido(200, 74);
  const t = pintar(512, 512, (u, v) => Array(3).fill(255 * (0.6 * a(u, v) + 0.4 * b(u, v))), false);
  t.repeat.set(5, 5);
  return t;
}

export function madera(clara = [205, 168, 122]) {
  const veta = ruido(4, 21, 60);
  const fina = ruido(8, 22, 220);
  const onda = ruido(3, 23);
  return medir(pintar(512, 512, (u, v) => {
    const w = v + 0.05 * onda(u, v);
    return tono(clara, 0.8 + 0.22 * veta(u, w) + 0.12 * fina(u, w));
  }), 0.7, 0.35);
}

export function parquet() {
  const veta = ruido(4, 31, 90);
  const r = azar(32);
  const tablas = Array.from({ length: 8 }, () => 0.8 + 0.35 * r());
  return medir(pintar(256, 512, (u, v) => {
    const t = v * 8;
    const junta = t % 1 < 0.04 ? 0.5 : 1;
    return tono([98, 52, 38], tablas[Math.floor(t)] * junta * (0.8 + 0.35 * veta(u, v)));
  }), 0.7);
}

// Colcha: rombos ondulados con arrugas entre costuras.
export function colcha() {
  const arruga = ruido(26, 41);
  const arruga2 = ruido(60, 42);
  const altura = (u: number, v: number) => {
    const x = u + 0.018 * Math.sin(v * Math.PI * 12);
    const y = v + 0.018 * Math.sin(u * Math.PI * 12);
    const a = Math.abs(Math.sin(Math.PI * 3 * (x + y)));
    const b = Math.abs(Math.sin(Math.PI * 3 * (x - y)));
    const costura = Math.min(1, Math.min(a, b) * 1.5);
    return Math.sqrt(costura) * (0.72 + 0.2 * arruga(u, v) + 0.08 * arruga2(u, v));
  };
  const color = pintar(512, 512, (u, v) => tono([226, 216, 201], 0.86 + 0.17 * altura(u, v)));
  const relieve = pintar(512, 512, (u, v) => Array(3).fill(255 * altura(u, v)), false);
  return { color: medir(color, 0.42), relieve: medir(relieve, 0.42) };
}

export function colchon() {
  return medir(pintar(256, 256, (u, v) => {
    const a = Math.abs(Math.sin(Math.PI * 4 * (u + v)));
    const b = Math.abs(Math.sin(Math.PI * 4 * (u - v)));
    return tono([192, 193, 198], 0.84 + 0.18 * Math.min(1, Math.min(a, b) * 2.5));
  }), 0.28);
}

export function telaRayada() {
  const hilo = ruido(120, 51);
  return pintar(512, 256, (u, v) => {
    const s = (u * 9) % 1;
    const base = s < 0.22 ? [196, 194, 178] : s > 0.55 && s < 0.6 ? [208, 203, 190] : [238, 233, 224];
    return tono(base, 0.93 + 0.1 * hilo(u, v));
  });
}

export function telaAzul() {
  const mancha = ruido(9, 61);
  const hilo = ruido(120, 62);
  return pintar(256, 256, (u, v) => {
    const m = mancha(u, v);
    const base = m > 0.68 ? [214, 206, 178] : m > 0.55 ? [96, 128, 160] : [58, 82, 122];
    return tono(base, 0.92 + 0.12 * hilo(u, v));
  });
}

// Pared con las esquinas y bordes apenas más oscuros, como en una pieza real.
export function pared() {
  const mancha = ruido(5, 71);
  const grano = ruido(128, 72);
  return pintar(256, 256, (u, v) => {
    const borde = (d: number) => 1 - 0.04 * Math.exp(-d * 13);
    return tono([241, 237, 229],
      borde(u) * borde(1 - u) * borde(v) * borde(1 - v) * (0.965 + 0.025 * mancha(u, v) + 0.015 * grano(u, v)));
  });
}

export function vistaExterior() {
  const nube = ruido(5, 81);
  const nube2 = ruido(14, 82);
  const cerro = ruido(6, 83, 1);
  const hoja = ruido(50, 84);
  return pintar(512, 512, (u, v) => {
    if (v > 0.8 - 0.06 * hoja(u, 0.5)) return tono([104, 122, 78], 0.7 + 0.6 * hoja(u, v));
    if (v > 0.72 - 0.16 * cerro(u, 0)) return tono([150, 160, 166], 0.95 + 0.08 * hoja(u, v));
    const n = THREE.MathUtils.smoothstep(0.65 * nube(u, v * 2) + 0.35 * nube2(u, v * 2), 0.5, 0.75);
    const cielo = [130 + 80 * v, 178 + 50 * v, 226 + 18 * v];
    return cielo.map((c) => c + (250 - c) * n);
  });
}

// Persiana de franjas: tela azul opaca y tela translúcida.
export function persiana(franjas: number) {
  const hilo = ruido(128, 91);
  return pintar(512, 1024, (u, v) => {
    const s = (v * franjas) % 1;
    const h = hilo(u, v);
    if (s < 0.54) return [...tono([36, 44, 72], 0.85 + 0.3 * h), 255];
    const hebra = Math.floor(v * 512) % 2 ? 96 : 130;
    return [246, 246, 244, hebra + 20 * h];
  });
}

export function pelo() {
  const r = azar(101);
  return pintar(64, 64, () => Array(3).fill(255 * r()), false);
}

// Mancha redonda y difusa para la sombra de contacto.
export function manchaSuave() {
  return pintar(64, 64, (u, v) => {
    const d = Math.min(1, Math.hypot(u - 0.5, v - 0.5) * 2);
    return [34, 26, 20, 150 * (1 - d) ** 1.5];
  });
}

// Sombra suave de los rincones de un cajón, sobre fondo transparente.
function penumbra(ancho: number, alto: number, fuerza: (x: number, y: number) => number) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const c = lienzo.getContext('2d')!;
  const datos = c.createImageData(ancho, alto);
  for (let i = 0; i < ancho * alto; i++) {
    datos.data.set([62, 44, 28, 255 * fuerza((i % ancho) / (ancho - 1), Math.floor(i / ancho) / (alto - 1))], i * 4);
  }
  c.putImageData(datos, 0, 0);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}
const cerca = (d: number, alcance: number) => Math.exp(-d / alcance);
export const penumbraPiso = () => penumbra(128, 128, (x, y) =>
  0.07 + 0.3 * Math.max(cerca(x, 0.09), cerca(1 - x, 0.09), cerca(y, 0.07), cerca(1 - y, 0.07)));
export const penumbraPared = () => penumbra(64, 32, (x, y) =>
  0.05 + 0.24 * y ** 2 + 0.12 * Math.max(cerca(x, 0.05), cerca(1 - x, 0.05)));
