import * as THREE from 'three';
import { conLuz } from './luz';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const liso = conLuz(new THREE.MeshLambertMaterial({ vertexColors: true }), 'vertice');

// Une en pocas mallas las piezas que no se mueven por separado: el visor dibuja
// todo dos veces por cuadro, y cada malla cuesta. No toca lo que se puede usar
// (userData.accion o userData.recuerdo), ni lo transparente, ni lo de "aparte".
export function fusionar(raiz: THREE.Object3D, aparte: THREE.Object3D[] = []) {
  raiz.updateWorldMatrix(true, true);
  const inversa = raiz.matrixWorld.clone().invert();
  const grupos = new Map<string, THREE.Mesh[]>();

  const visitar = (o: THREE.Object3D) => {
    if (aparte.includes(o) || (o !== raiz && (o.userData.accion || o.userData.recuerdo)) || !o.visible) return;
    if (o instanceof THREE.Mesh && !Array.isArray(o.material) && !o.material.transparent) {
      const m = o.material as THREE.MeshLambertMaterial;
      const simple = m.type === 'MeshLambertMaterial' && !m.map && !m.aoMap && !m.vertexColors && !m.emissive.getHex() && m.side === THREE.FrontSide;
      const clave = [simple ? 'liso' : m.uuid, o.castShadow, o.receiveShadow, Object.hasOwn(o, 'raycast')].join();
      grupos.set(clave, [...(grupos.get(clave) ?? []), o]);
    }
    o.children.forEach(visitar);
  };
  visitar(raiz);

  for (const [clave, mallas] of grupos) {
    if (mallas.length < 2) continue;
    const simple = clave.startsWith('liso');
    const conLuz = mallas.every((m) => m.geometry.hasAttribute('uv1'));
    const geometrias = mallas.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const n of Object.keys(g.attributes)) {
        if (!['position', 'normal', 'uv', 'ventana', 'lampara', 'tele'].includes(n) && !(n === 'uv1' && conLuz)) g.deleteAttribute(n);
      }
      if (simple) {
        const { r, g: v, b } = (m.material as THREE.MeshLambertMaterial).color;
        const colores = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < colores.length; i += 3) colores.set([r, v, b], i);
        g.setAttribute('color', new THREE.BufferAttribute(colores, 3));
      }
      return g.applyMatrix4(inversa.clone().multiply(m.matrixWorld));
    });
    const unida = new THREE.Mesh(mergeGeometries(geometrias), simple ? liso : mallas[0].material);
    unida.castShadow = mallas[0].castShadow;
    unida.receiveShadow = mallas[0].receiveShadow;
    if (Object.hasOwn(mallas[0], 'raycast')) unida.raycast = () => {};
    for (const m of mallas) {
      // Conserva los hijos que no se unieron.
      for (const h of [...m.children]) m.parent!.attach(h);
      m.removeFromParent();
    }
    raiz.add(unida);
  }
}
