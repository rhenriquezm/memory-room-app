import * as THREE from 'three';
import { CUADROS, ROOM } from './config';
import { MADERA } from './materiales';
import { pieza } from './room';
import { ruta } from './ruta';

type Cuadro = (typeof CUADROS)[number];

export function crearCuadro(datos: Cuadro, avisar: (texto: string) => void) {
  const grupo = new THREE.Group();
  grupo.position.set(ROOM.ancho / 2 - 0.015, datos.y, datos.z);
  grupo.rotation.y = -Math.PI / 2;

  // Marco de madera con paspartú blanco.
  const borde = 0.035;
  const w = datos.ancho + borde * 2;
  const h = datos.alto + borde * 2;
  pieza(grupo, new THREE.MeshLambertMaterial({ color: 0xfbfaf6 }), w, h, 0.012, 0, 0, -0.004);
  for (const s of [-1, 1]) {
    pieza(grupo, MADERA, 0.024, h + 0.048, 0.034, s * (w / 2 + 0.012), 0, 0.004);
    pieza(grupo, MADERA, w, 0.024, 0.034, 0, s * (h / 2 + 0.012), 0.004);
  }
  const material = new THREE.MeshBasicMaterial({ toneMapped: false });
  const imagen = new THREE.Mesh(new THREE.PlaneGeometry(datos.ancho, datos.alto), material);
  imagen.position.z = 0.004;
  grupo.add(imagen);

  grupo.traverse((o) => { o.castShadow = false; });

  material.color.set(0xd9d2c6); // hasta que cargue la foto
  const portada = new THREE.TextureLoader().load(ruta(datos.portada), () => {
    if (!material.map) mostrar(portada);
  }, undefined,
    () => avisar('No se pudo cargar la portada del cuadro'));
  portada.colorSpace = THREE.SRGBColorSpace;

  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'metadata'; // son varios: cada uno se descarga al tocarlo
  video.src = ruta(datos.video);
  const pelicula = new THREE.VideoTexture(video);
  pelicula.colorSpace = THREE.SRGBColorSpace;
  // Foto y video decodifican el color distinto: sin recompilar, el video se ve lavado.
  const mostrar = (textura: THREE.Texture) => {
    if (material.map === textura) return;
    material.map = textura;
    material.color.set(0xffffff);
    material.needsUpdate = true;
  };
  video.addEventListener('playing', () => mostrar(pelicula));
  video.addEventListener('ended', () => mostrar(portada));

  return {
    grupo,
    pausar: () => video.pause(),
    reproduciendo: () => !video.paused,
    // Devuelve true si el video empieza a reproducirse.
    alternar() {
      if (!video.paused) {
        video.pause();
        return false;
      }
      video.play().catch(() => avisar('No se pudo reproducir el video del cuadro'));
      return true;
    },
  };
}
