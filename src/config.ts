// Medidas en metros. Son estimadas a partir de las fotos: cambiar por las reales.
// fondoPuerta: cuánto más atrás está la puerta respecto del frente del clóset.
export const ROOM = { ancho: 2.4, largo: 2.8, alto: 2.4, fondoPuerta: 0.5 };

// Ancho del hueco de la puerta, junto a la pared de la repisa.
export const HUECO_PUERTA = 0.85;

// Qué audio reproduce cada recuerdo.
export const AUDIOS = {
  caballito: '/media/audio/IMG_6730.m4a',
  vaquita: '/media/audio/7823a46f-5d99-4f0c-836d-8df5dfa8bd99.m4a',
  gallito: '',
  triceratops: '',
  gusanito: '',
  koala: '',
  ranita: '',
  leoncito: '',
  // Escondidos en los cajones y el clóset. Vacío = todavía sin audio.
  // El del sonajero es sintético y va en public/, no en media/.
  sonajero: '/sonidos/sonajero.m4a',
  zapatitos: '',
  disfraz: '',
  pelota: '',
};

// Música de fondo. "fondo" es el volumen normal y "bajo" cuando suena un recuerdo o video.
export const MUSICA = { archivo: '/sonidos/musica.m4a', fondo: 0.08, bajo: 0.012 };

// true: sin tablero, cajas ni bolso de viaje. false: tal como en las fotos.
export const ORDENADA = true;

// Cuadros sobre la cama. "z" es la posición en la pared: negativo hacia la ventana.
export const CUADROS = [
  {
    video: '/media/videos/visor/IMG_7017.mp4',
    portada: '/media/videos/visor/IMG_7017.jpg',
    ancho: 0.6, alto: 0.8, z: -0.45,
  },
  {
    video: '/media/videos/visor/173ccb7c.mp4',
    portada: '/media/videos/visor/173ccb7c.jpg',
    ancho: 0.36, alto: 0.48, z: 0.25,
  },
];

// Álbum sobre la cómoda. Las fotos aparecen en este orden y se recortan a 3:4.
export const ALBUM = {
  titulo: 'Nuestros recuerdos',
  fotos: [
    'D17F2985-22CA-406A-866F-2A301C9AAD56_4_5005_c.jpeg',
    '0EE01DAA-AC93-4014-8831-2007154E82BF_1_105_c.jpeg',
    '85B13B75-99C7-48DB-BAFD-DB53B16E9BD3_1_105_c.jpeg',
    'C831A56E-DAD7-4731-B191-8547E4661D3F_4_5005_c.jpeg',
    '778D1601-5792-4D5B-8277-0B967BC0C934_4_5005_c.jpeg',
    '1CBDA6AE-20EC-47C9-9A82-6A52B421BB3E.png',
    '2E9004FE-92C6-430A-B63F-E397B41676E9_4_5005_c.jpeg',
    'AF9CD2DE-84F7-4728-BAE7-D730AC624716_4_5005_c.jpeg',
    'C001FA5D-D1C1-4069-AB66-4A8010337439_4_5005_c.jpeg',
  ].map((nombre) => `/media/images/${nombre}`),
};
