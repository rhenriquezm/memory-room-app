import { ROOM } from './config';

// Posición de los muebles junto a la pared de las repisas, estimada de las fotos.
const W = ROOM.ancho / 2;

export const COMODA = { z0: -0.87, z1: 0.39, alto: 0.97, fondo: 0.44 };
export const REPISAS = [
  { z: 0.68, y: 1.6, largo: 0.68 }, // cerca de la puerta
  { z: -0.45, y: 1.66, largo: 0.62 }, // cerca de la ventana
];
export const FONDO_REPISA = 0.22;
export const PARED = -W;
