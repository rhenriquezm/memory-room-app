import { ROOM } from './config';

// Posición de los muebles junto a la pared de las repisas, calculada de las fotos.
const W = ROOM.ancho / 2;

export const COMODA = { z0: -0.84, z1: 0.26, alto: 0.93, fondo: 0.53 };
export const REPISAS = [
  { z: 0.38, y: 1.645, largo: 0.66 }, // cerca de la puerta
  { z: -0.715, y: 1.745, largo: 0.65 }, // cerca de la ventana
];
export const FONDO_REPISA = 0.22;
export const PARED = -W;
