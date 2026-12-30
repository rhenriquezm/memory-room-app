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

// Persiana de franjas: tela azul opaca y tela translúcida. Se ven dos capas superpuestas.
export function persiana(franjas: number) {
  const hilo = ruido(128, 91);
  return pintar(512, 1024, (u, v) => {
    const s = (v * franjas) % 1;
    const h = hilo(u, v);
    if (s < 0.555) return [...tono([36, 44, 72], 0.85 + 0.3 * h), 255];
    const hebra = Math.floor(v * 512) % 2 ? 17 : 27;
    return [246, 246, 244, hebra + 5 * h];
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
