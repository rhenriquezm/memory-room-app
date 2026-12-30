import * as THREE from 'three';
import { MARCOS, ROOM } from './config';
import { atenuar } from './luz';
import { MADERA } from './materiales';
import { marco, vetaFina } from './molduras';
import { pieza } from './room';
import { ruta } from './ruta';

// Fotos enmarcadas entre la puerta y el clóset.
export function crearMarcos(avisar: (texto: string) => void) {
  const todos = new THREE.Group();
  for (const { foto, ancho, alto, x, y } of MARCOS) {
    const grupo = new THREE.Group();
    grupo.position.set(x, y, ROOM.largo / 2 - 0.013);
    grupo.rotation.y = Math.PI;
    todos.add(grupo);
    const w = ancho + 0.044;
    const h = alto + 0.044;
    pieza(grupo, new THREE.MeshLambertMaterial({ color: 0xfbfaf6 }), w, h, 0.012, 0, 0, -0.005);
    const madera = new THREE.Mesh(vetaFina(marco(w + 0.032, h + 0.032, 0.017, 0.026), 1.5, x), MADERA);
    madera.position.z = -0.013;
    madera.receiveShadow = true;
    grupo.add(madera);
    grupo.traverse((o) => { o.castShadow = false; });
    const textura = new THREE.TextureLoader().load(ruta(foto), ({ image }) => {
      // Recorta los bordes que sobran, sin deformar.
      const k = image.width / image.height / (ancho / alto);
      textura.repeat.set(Math.min(1, 1 / k), Math.min(1, k));
      textura.offset.set((1 - textura.repeat.x) / 2, (1 - textura.repeat.y) / 2);
    }, undefined, () => avisar('No se pudo cargar una foto enmarcada'));
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 8;
    const imagen = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto),
      atenuar(new THREE.MeshBasicMaterial({ map: textura, toneMapped: false })));
    imagen.position.z = 0.0025;
    grupo.add(imagen);
  }
  return todos;
}
