import * as THREE from 'three';
import { ROOM, TELE, VIDEOS } from './config';
import { real } from './materiales';
import { pieza } from './room';
import { ruta } from './ruta';

// Televisor sobre la cama y su control remoto.

const [ANCHO, ALTO] = [TELE.ancho, TELE.ancho * (9 / 16)];
const FUENTE = '"Google Sans", system-ui, sans-serif';

function lienzo(ancho: number, alto: number) {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return { c: c.getContext('2d')!, textura };
}

type Simbolo = 'anterior' | 'reproducir' | 'pausa' | 'siguiente' | 'ambos';
function simbolo(c: CanvasRenderingContext2D, s: Simbolo, x: number, y: number, r: number) {
  const triangulo = (cx: number, d: number, k = 1) => {
    c.beginPath();
    c.moveTo(cx - d * r * 0.45 * k, y - r * 0.6 * k);
    c.lineTo(cx - d * r * 0.45 * k, y + r * 0.6 * k);
    c.lineTo(cx + d * r * 0.6 * k, y);
    c.fill();
  };
  const barra = (cx: number, alto = 1.2) => c.fillRect(cx - r * 0.12, y - (r * alto) / 2, r * 0.24, r * alto);
  if (s === 'reproducir') triangulo(x, 1);
  if (s === 'siguiente') { triangulo(x - r * 0.1, 1); barra(x + r * 0.6); }
  if (s === 'anterior') { triangulo(x + r * 0.1, -1); barra(x - r * 0.6); }
  if (s === 'pausa') { barra(x - r * 0.28); barra(x + r * 0.28); }
  if (s === 'ambos') { triangulo(x - r * 0.4, 1, 0.8); barra(x + r * 0.35, 0.96); barra(x + r * 0.8, 0.96); }
}

export function crearTele(avisar: (texto: string) => void) {
  const grupo = new THREE.Group();
  grupo.position.set(ROOM.ancho / 2 - 0.045, TELE.y, TELE.z);
  grupo.rotation.y = -Math.PI / 2;

  // Carcasa delgada, soporte de pared y luz de encendido.
  const negro = real({ color: 0x17181a, roughness: 0.32 });
  pieza(grupo, negro, ANCHO + 0.022, ALTO + 0.03, 0.024, 0, -0.004, -0.013, 0.005);
  pieza(grupo, negro, ANCHO * 0.6, ALTO * 0.6, 0.02, 0, -0.02, -0.034, 0.006);
  grupo.traverse((o) => { o.castShadow = false; });

  const plano = (w: number, h: number, z: number, m: THREE.Material) => {
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    malla.position.z = z;
    grupo.add(malla);
    return malla;
  };
  // Detrás del video, su portada muy difuminada: los verticales no dejan franjas negras.
  const difuso = lienzo(32, 18);
  difuso.c.fillRect(0, 0, 32, 18);
  const fondo = plano(ANCHO, ALTO, 0.0002, new THREE.MeshBasicMaterial({ map: difuso.textura, toneMapped: false, color: 0x8c8c8c }));
  const material = new THREE.MeshBasicMaterial({ toneMapped: false, color: 0x000000 });
  const imagen = plano(1, 1, 0.0015, material);
  // Avisos sobre la imagen: botón de reproducir, número de video y ayuda del control.
  const avisos = lienzo(1024, 576);
  const capa = plano(ANCHO, ALTO, 0.003, new THREE.MeshBasicMaterial({
    map: avisos.textura, transparent: true, toneMapped: false, depthWrite: false,
  }));
  capa.renderOrder = 2;
  // Apagado solo se ve el vidrio negro, con los reflejos de la pieza, y una luz roja.
  const espera = new THREE.Mesh(new THREE.CircleGeometry(0.0025, 16), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  espera.position.set(ANCHO / 2 - 0.03, -ALTO / 2 - 0.0085, 0.0002);
  espera.visible = false;
  grupo.add(espera);
  // Al encender aparece el logo por un momento, como en un televisor de verdad.
  const inicio = lienzo(1024, 576);
  const logo = new Image();
  const dibujarInicio = () => {
    const { c, textura } = inicio;
    const cielo = c.createRadialGradient(512, 250, 40, 512, 288, 620);
    cielo.addColorStop(0, '#fff6e6');
    cielo.addColorStop(1, '#f0cdb4');
    c.fillStyle = cielo;
    c.fillRect(0, 0, 1024, 576);
    if (logo.width) c.drawImage(logo, 407, 112, 210, 210);
    c.fillStyle = '#4a352a';
    c.textAlign = 'center';
    c.font = `500 70px ${FUENTE}`;
    c.fillText('Memory Room TV', 512, 428);
    textura.needsUpdate = true;
  };
  logo.onload = dibujarInicio;
  logo.src = ruta('/favicon.svg');
  void document.fonts.load(`500 70px 'Google Sans'`, 'Memory Room TV').catch(() => {}).then(dibujarInicio);
  const cartel = plano(ANCHO, ALTO, 0.0045, new THREE.MeshBasicMaterial({
    map: inicio.textura, transparent: true, toneMapped: false, depthWrite: false,
  }));
  cartel.renderOrder = 3;
  cartel.visible = false;
  const DURACION = 2.8;
  let arranque = 0; // segundos que le quedan al logo
  let alTerminar: (() => void) | undefined;
  let encendida = true;
  const verImagen = (si: boolean) => { for (const m of [fondo, imagen, capa]) m.visible = si; };
  const encender = (si: boolean) => {
    encendida = si;
    verImagen(si);
    espera.visible = !si;
    arranque = 0;
    cartel.visible = false;
    alTerminar = undefined;
    if (!si) video.pause();
  };
  // Enciende mostrando el logo, y después hace lo pedido.
  const arrancar = (despues?: () => void) => {
    encender(true);
    verImagen(false); // el logo va solo, sobre la pantalla negra
    arranque = DURACION;
    cartel.visible = true;
    (cartel.material as THREE.MeshBasicMaterial).opacity = 0;
    alTerminar = despues;
  };

  let actual = 0;
  let restante = 0; // segundos que quedan del aviso de abajo
  let ayuda = '';

  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'metadata';
  const pelicula = new THREE.VideoTexture(video);
  pelicula.colorSpace = THREE.SRGBColorSpace;

  // Entera dentro de la pantalla, sin recortar.
  const encajar = (w: number, h: number) => {
    const k = Math.min(ANCHO / w, ALTO / h);
    imagen.scale.set(w * k, h * k, 1);
  };
  const mostrar = (textura: THREE.Texture | null, w: number, h: number) => {
    if (w && h) encajar(w, h);
    if (material.map === textura && textura) return;
    material.map = textura;
    material.color.set(textura ? 0xffffff : 0x000000);
    // Foto y video decodifican el color distinto: sin recompilar, el video se ve lavado.
    material.needsUpdate = true;
  };

  const portadas = VIDEOS.map(({ portada }, i) => {
    const t = new THREE.TextureLoader().load(ruta(portada), () => { if (i === actual) verPortada(); },
      undefined, () => avisar('No se pudo cargar la portada de un video'));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  function verPortada() {
    const foto = portadas[actual].image as HTMLImageElement | undefined;
    if (!foto?.width) return mostrar(null, 0, 0);
    mostrar(portadas[actual], foto.width, foto.height);
    // Reducirla a 32 × 18 puntos ya la difumina.
    const k = Math.max(32 / foto.width, 18 / foto.height);
    difuso.c.imageSmoothingQuality = 'high';
    difuso.c.drawImage(foto, (32 - foto.width * k) / 2, (18 - foto.height * k) / 2, foto.width * k, foto.height * k);
    difuso.textura.needsUpdate = true;
  }

  function dibujarAvisos() {
    const { c, textura } = avisos;
    c.clearRect(0, 0, 1024, 576);
    if (video.paused) {
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.arc(512, 288, 58, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fff';
      simbolo(c, 'reproducir', 512, 288, 42);
    }
    if (restante > 0) {
      const sombra = c.createLinearGradient(0, 446, 0, 576);
      sombra.addColorStop(0, 'rgba(0,0,0,0)');
      sombra.addColorStop(1, 'rgba(0,0,0,0.75)');
      c.fillStyle = sombra;
      c.fillRect(0, 446, 1024, 130);
      c.fillStyle = '#fff';
      c.font = `500 34px ${FUENTE}`;
      c.fillText(`${actual + 1} de ${VIDEOS.length}`, 40, 540);
      c.textAlign = 'right';
      c.font = `400 25px ${FUENTE}`;
      c.fillText(ayuda, 984, 538);
      c.textAlign = 'left';
    }
    textura.needsUpdate = true;
  }

  const reproducir = () => {
    video.play().catch((e: DOMException) => {
      if (e.name !== 'AbortError') avisar('No se pudo reproducir el video'); // Abort: se cambió de video
    });
  };
  const elegir = (n: number) => {
    actual = (n + VIDEOS.length) % VIDEOS.length;
    video.pause();
    video.src = ruta(VIDEOS[actual].video);
    verPortada();
  };
  video.addEventListener('playing', () => {
    mostrar(pelicula, video.videoWidth, video.videoHeight);
    dibujarAvisos();
  });
  video.addEventListener('play', dibujarAvisos);
  video.addEventListener('pause', dibujarAvisos);
  video.addEventListener('ended', () => { verPortada(); dibujarAvisos(); });
  elegir(0);
  dibujarAvisos();

  // Color promedio de la pantalla, que alumbra la habitación. Alcanza con mirar una
  // copia de 8 × 8 puntos unas diez veces por segundo.
  const luz = new THREE.Color(0, 0, 0);
  const meta = new THREE.Color(0, 0, 0);
  const LOGO = new THREE.Color(0xf8e2cd);
  const muestra = document.createElement('canvas');
  muestra.width = muestra.height = 8;
  const cm = muestra.getContext('2d', { willReadFrequently: true })!;
  let hastaMuestra = 0;
  const promediar = () => {
    const origen = material.map === pelicula ? video : material.map?.image as HTMLImageElement | undefined;
    if (!origen) return meta.set(0x000000);
    cm.drawImage(origen, 0, 0, 8, 8);
    const { data } = cm.getImageData(0, 0, 8, 8);
    const total = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) total[k] += (data[i + k] / 255) ** 2.2;
    // Los costados difuminados alumbran menos que la imagen.
    const lleno = (imagen.scale.x * imagen.scale.y) / (ANCHO * ALTO);
    const k = (lleno + (1 - lleno) * 0.3) / 64;
    return meta.setRGB(total[0] * k, total[1] * k, total[2] * k);
  };
  const alumbrar = (dt: number) => {
    if (!encendida) meta.set(0x000000);
    else if (arranque > 0) meta.copy(LOGO).multiplyScalar((cartel.material as THREE.MeshBasicMaterial).opacity);
    else if ((hastaMuestra -= dt) <= 0) {
      hastaMuestra = 0.1;
      promediar();
    }
    luz.lerp(meta, 1 - Math.exp(-dt * 10));
    if (Math.abs(luz.r - meta.r) + Math.abs(luz.g - meta.g) + Math.abs(luz.b - meta.b) < 0.002) luz.copy(meta);
  };

  const anunciar = (segundos: number) => { restante = segundos; dibujarAvisos(); };
  return {
    grupo,
    luz,
    pausar() {
      alTerminar = undefined;
      video.pause();
    },
    reproduciendo: () => !video.paused,
    // Devuelve true si el video empieza a reproducirse.
    alternar() {
      if (!video.paused) {
        video.pause();
        return false;
      }
      if (!encendida) arrancar(reproducir);
      else if (arranque > 0) alTerminar = reproducir;
      else reproducir();
      return true;
    },
    // Botón rojo. Al volver a encender queda en el mismo video, en pausa.
    alternarEncendido() {
      if (encendida) encender(false);
      else arrancar(() => anunciar(4));
    },
    // paso: 1 para el siguiente, -1 para el anterior. Al final vuelve al primero.
    cambiar(paso: number) {
      const seguir = () => { reproducir(); anunciar(4); };
      elegir(actual + paso);
      if (!encendida) arrancar(seguir);
      else if (arranque > 0) alTerminar = seguir;
      else seguir();
    },
    // Explica en la pantalla cómo se usa el control mientras se tiene en la mano.
    explicar(texto: string) {
      ayuda = texto;
      anunciar(texto ? 8 : 0);
    },
    actualizar(dt: number) {
      if (arranque > 0) {
        arranque -= dt;
        // Entra y sale con un fundido.
        const t = DURACION - arranque;
        (cartel.material as THREE.MeshBasicMaterial).opacity = Math.min(1, t / 0.35, Math.max(0, arranque) / 0.4);
        if (arranque <= 0) {
          cartel.visible = false;
          verImagen(true);
          alTerminar?.();
          alTerminar = undefined;
        }
      }
      alumbrar(dt);
      if (restante <= 0) return;
      restante -= dt;
      if (restante <= 0) dibujarAvisos();
    },
  };
}

export type Tecla = 'encender' | 'anterior' | 'ambos' | 'siguiente';

// Control remoto: descansa en y = 0, con los botones hacia arriba y la punta hacia z-.
export function crearControl(alPulsar: (tecla: Tecla) => void) {
  const grupo = new THREE.Group();
  pieza(grupo, real({ color: 0x1d1e21, roughness: 0.42 }), 0.048, 0.016, 0.15, 0, 0.008, 0, 0.006);
  pieza(grupo, real({ color: 0x0b0b0d, roughness: 0.12 }), 0.018, 0.005, 0.003, 0, 0.009, -0.0745, 0.001);
  const ALTURA = 0.0155; // apenas asoman 1 mm del cuerpo
  const goma = real({ color: 0x3c3f45, roughness: 0.75 });
  // Botones de adorno, como en un control de verdad.
  const boton = (m: THREE.Material, r: number, x: number, z: number) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, 0.003, 24), m);
    b.position.set(x, ALTURA, z);
    grupo.add(b);
    return b;
  };
  for (let i = 0; i < 9; i++) boton(goma, 0.0042, ((i % 3) - 1) * 0.012, 0.022 + Math.floor(i / 3) * 0.015);
  // Hace que un botón se hunda y actúe, con una zona para apuntar más grande que él.
  const usable = (b: THREE.Mesh, tecla: Tecla, ancho: number, largo: number) => {
    const zona = new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.012, largo));
    zona.position.set(b.position.x, 0.02, b.position.z);
    zona.visible = false;
    zona.userData.pulsar = () => {
      b.position.y = ALTURA - 0.0007;
      setTimeout(() => { b.position.y = ALTURA; }, 140);
      alPulsar(tecla);
    };
    b.userData.accion = zona.userData.pulsar; // también evita que se una al resto
    grupo.add(zona);
    return zona;
  };
  const rojo = boton(real({ color: 0xc23b33, roughness: 0.5 }), 0.0052, -0.012, -0.058);
  const teclas = [usable(rojo, 'encender', 0.018, 0.022)];
  // Los de video, grandes y con su símbolo.
  (['anterior', 'ambos', 'siguiente'] as const).forEach((tecla, i) => {
    const r = tecla === 'ambos' ? 0.0066 : 0.0052;
    const x = (i - 1) * 0.0129;
    const b = boton(goma, r, x, -0.022);
    const { c, textura } = lienzo(64, 64);
    c.fillStyle = '#fff';
    simbolo(c, tecla, 32, 32, 18);
    const dibujo = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false }));
    dibujo.position.y = 0.0018;
    b.add(dibujo);
    teclas.push(usable(b, tecla, 0.0129, 0.03));
  });
  return { grupo, teclas };
}
