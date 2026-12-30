import * as THREE from 'three';
import { ROOM } from './config';
import { VENTANA } from './fisica';
import { atenuar } from './luz';
import { persiana } from './texturas';

// Cortina roller de franjas (día y noche). Es una sola tela que baja por delante, da la
// vuelta en el riel y sube por detrás. Al recogerla, el riel sube "u" y la capa de adelante
// corre el doble: así las franjas opacas se cruzan y tapan la luz, o la cortina se enrolla.

const FRANJAS = 8;
const MOSAICO = 1.2; // metros que cubren las franjas de la textura
const ANCHO = 1.32;
const X = (VENTANA.x0 + VENTANA.x1) / 2;
const Z = -ROOM.largo / 2 + 0.05;
const ARRIBA = 2.38; // donde la tela entra al cajón
const ABAJO = 1.11; // riel con la cortina abajo, casi apoyado en el alféizar
const LARGO = ARRIBA - ABAJO;

const CERRADA = 0;
const ABIERTA = MOSAICO / FRANJAS / 4; // las franjas de las dos capas coinciden
const SUBIDA = LARGO - 0.02;
// Cada toque pasa a la siguiente: franjas abiertas, cerrada y arriba.
const POSICIONES = [ABIERTA, CERRADA, SUBIDA];

// Luz que entra respecto de la cortina con las franjas abiertas.
const LUZ_CERRADA = 0.1;
const LUZ_SUBIDA = 1.35;

export function crearPersiana(riel: THREE.Mesh) {
  const grupo = new THREE.Group();
  const textura = persiana(FRANJAS);
  const capas = [0, 1].map((n) => {
    const map = textura.clone();
    map.wrapT = THREE.RepeatWrapping;
    const material = atenuar(new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, emissive: 0x1c1c1e }));
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO, 1), material);
    // Solo las franjas opacas dan sombra: la proyecta una copia que no se ve, porque el
    // cálculo de sombras usa el alphaTest del material y aquí borraría la tela translúcida.
    const sombra = new THREE.Mesh(malla.geometry, new THREE.MeshBasicMaterial({
      map, alphaTest: 0.5, colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide,
    }));
    sombra.castShadow = true;
    sombra.raycast = () => {};
    malla.add(sombra);
    malla.position.set(X, 0, Z - 0.003 * (1 - n));
    malla.renderOrder = n - 2; // antes que las demás transparencias, y la de atrás primero
    malla.raycast = () => {};
    grupo.add(malla);
    return { malla, map };
  });
  riel.position.set(X, ABAJO, Z);
  grupo.add(riel);
  // Toda la ventana responde, también con la cortina arriba.
  const zona = new THREE.Mesh(new THREE.BoxGeometry(1.46, 1.38, 0.03));
  zona.position.set(X, ABAJO + 0.67, Z + 0.015);
  zona.visible = false;
  grupo.add(zona);

  let u = ABIERTA;
  let velocidad = 0;
  let destino = 0;
  const poner = () => {
    const largo = LARGO - u;
    capas.forEach(({ malla, map }, n) => {
      malla.scale.y = largo;
      malla.position.y = ARRIBA - largo / 2;
      map.repeat.y = largo / MOSAICO;
      map.offset.y = 1 - (largo + n * 2 * (u - ABIERTA)) / MOSAICO;
    });
    riel.position.y = ABAJO + u;
  };
  poner();

  return {
    grupo,
    alternar() { destino = (destino + 1) % POSICIONES.length; },
    // Devuelve si se movió.
    actualizar(dt: number) {
      const falta = POSICIONES[destino] - u;
      if (!falta) return false;
      // Parte y frena con suavidad; con poco recorrido va lento.
      velocidad = Math.min(velocidad + 0.9 * dt, 0.55, 0.05 + Math.abs(falta) * 3);
      const paso = velocidad * dt;
      if (paso >= Math.abs(falta)) {
        u = POSICIONES[destino];
        velocidad = 0;
      } else u += Math.sign(falta) * paso;
      poner();
      return true;
    },
    moviendose: () => u !== POSICIONES[destino],
    // Cuánta luz deja entrar: 1 con las franjas abiertas.
    paso() {
      if (u < ABIERTA) return THREE.MathUtils.lerp(LUZ_CERRADA, 1, u / ABIERTA);
      return THREE.MathUtils.lerp(1, LUZ_SUBIDA, (u - ABIERTA) / (SUBIDA - ABIERTA));
    },
  };
}
