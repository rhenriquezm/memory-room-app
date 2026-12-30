import * as THREE from 'three';
import { ALBUM, ROOM } from './config';
import { atenuar } from './luz';
import { MADERA, real } from './materiales';
import { pieza } from './room';
import { COMODA } from './medidas';
import { ruta } from './ruta';

const ANCHO = 0.26;
const ALTO = 0.34;
const DURACION = 0.7; // segundos que tarda en girar una hoja

// Dibuja una página: papel, y encima la foto recortada a 3:4 o el título.
function crearPagina(url: string | undefined, avisar: (texto: string) => void) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 780;
  lienzo.height = 1020;
  const c = lienzo.getContext('2d')!;
  c.fillStyle = '#f7f1e4';
  c.fillRect(0, 0, lienzo.width, lienzo.height);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 4;

  if (url) {
    const foto = new Image();
    const gestor = THREE.DefaultLoadingManager; // la pantalla de carga espera también al álbum
    gestor.itemStart(url);
    foto.onload = () => {
      const w = 690;
      const h = 920;
      const escala = Math.max(w / foto.width, h / foto.height);
      const sw = w / escala;
      const sh = h / escala;
      c.fillStyle = '#ffffff';
      c.fillRect(33, 38, w + 24, h + 24);
      c.drawImage(foto, (foto.width - sw) / 2, (foto.height - sh) / 2, sw, sh, 45, 50, w, h);
      textura.needsUpdate = true;
      gestor.itemEnd(url);
    };
    foto.onerror = () => {
      avisar(`No se pudo cargar ${url}`);
      gestor.itemEnd(url);
    };
    foto.src = ruta(url);
  }
  return { textura, c };
}

export function crearAlbum(avisar: (texto: string) => void) {
  const { textura: portada, c } = crearPagina(undefined, avisar);
  const fuente = "500 72px 'Google Sans'";
  // Un lienzo no espera a la fuente: el título se escribe cuando ya cargó.
  void document.fonts.load(fuente, ALBUM.titulo).catch(() => {}).then(() => {
    c.fillStyle = '#7a5a3c';
    c.textAlign = 'center';
    c.font = `${fuente}, system-ui, sans-serif`;
    c.fillText(ALBUM.titulo, 390, 520, 700);
    portada.needsUpdate = true;
  });

  // Se ven de a dos: 0-1, 2-3, 4-5...
  // Son muchas fotos: cada página se prepara cuando está por verse.
  const total = ALBUM.fotos.length + 1;
  const listas = new Map<number, THREE.Texture>([[0, portada]]);
  const pagina = (n: number) => {
    if (!listas.has(n)) listas.set(n, crearPagina(ALBUM.fotos[n - 1], avisar).textura);
    return listas.get(n)!;
  };
  const ultimo = Math.ceil(total / 2) - 1;
  const preparar = (centro: number) => {
    for (let n = centro * 2 - 2; n <= centro * 2 + 5; n++) if (n > 0 && n < total) pagina(n);
  };
  preparar(0);

  const grupo = new THREE.Group();
  grupo.position.set(-ROOM.ancho / 2 + 0.2, COMODA.alto + 0.154, -0.375);
  grupo.scale.setScalar(0.76);
  grupo.rotation.set(-0.5, Math.PI / 2, 0, 'YXZ');

  // Tapa de cuero, bloque de hojas y atril.
  const cuero = real({ color: 0x7c4432, roughness: 0.5 });
  pieza(grupo, cuero, ANCHO * 2 + 0.03, ALTO + 0.03, 0.01, 0, 0, -0.018, 0.004);
  pieza(grupo, new THREE.MeshLambertMaterial({ color: 0xe9e0cd }), ANCHO * 2, ALTO, 0.012, 0, 0, -0.0075, 0.001);
  pieza(grupo, MADERA, 0.36, 0.3, 0.012, 0, -0.01, -0.03);
  pieza(grupo, MADERA, 0.36, 0.014, 0.05, 0, -ALTO / 2 - 0.022, -0.008);

  const geometria = new THREE.PlaneGeometry(ANCHO, ALTO);
  const cara = (padre: THREE.Object3D, x: number, z: number) => {
    const material = new THREE.MeshBasicMaterial({ toneMapped: false });
    atenuar(material);
    const malla = new THREE.Mesh(geometria, material);
    malla.position.set(x, 0, z);
    padre.add(malla);
    return { malla, material };
  };
  const izquierda = cara(grupo, -ANCHO / 2, 0);
  const derecha = cara(grupo, ANCHO / 2, 0);

  // Hoja que gira sobre el lomo: 0 = a la derecha, -PI = a la izquierda.
  const hoja = new THREE.Group();
  hoja.position.z = 0.002;
  hoja.visible = false;
  grupo.add(hoja);
  const frente = cara(hoja, ANCHO / 2, 0.0005);
  const reverso = cara(hoja, ANCHO / 2, -0.0005);
  reverso.malla.rotation.y = Math.PI;

  let actual = 0;
  let sentido = 0;
  let avance = 0;
  izquierda.material.map = pagina(0);
  derecha.material.map = pagina(1);

  return {
    grupo,
    // Página derecha avanza, página izquierda retrocede.
    tocar(punto: THREE.Vector3) {
      if (sentido) return;
      const s = grupo.worldToLocal(punto.clone()).x > 0 ? 1 : -1;
      const nuevo = actual + s;
      if (nuevo < 0 || nuevo > ultimo) return;
      const menor = Math.min(actual, nuevo);
      frente.material.map = pagina(menor * 2 + 1);
      reverso.material.map = pagina(menor * 2 + 2);
      if (s > 0) derecha.material.map = pagina(nuevo * 2 + 1);
      else izquierda.material.map = pagina(nuevo * 2);
      actual = nuevo;
      preparar(nuevo);
      sentido = s;
      avance = 0;
      hoja.rotation.y = s > 0 ? 0 : -Math.PI;
      hoja.visible = true;
    },
    actualizar(dt: number) {
      if (!sentido) return;
      avance = Math.min(avance + dt / DURACION, 1);
      const suave = THREE.MathUtils.smoothstep(avance, 0, 1);
      hoja.rotation.y = -Math.PI * (sentido > 0 ? suave : 1 - suave);
      if (avance < 1) return;
      izquierda.material.map = pagina(actual * 2);
      derecha.material.map = pagina(actual * 2 + 1);
      hoja.visible = false;
      sentido = 0;
    },
  };
}
