// Medidas en metros. Ancho y largo (de la ventana al clóset) son los reales;
// el resto se calculó a partir de las fotos usando esos dos como referencia.
// fondoPuerta: cuánto más atrás está la puerta respecto del frente del clóset.
export const ROOM = { ancho: 2.5, largo: 3.0, alto: 2.5, fondoPuerta: 0.45 };

// Ancho del hueco de la puerta, junto a la pared de la repisa.
export const HUECO_PUERTA = 0.79;
export const ALTO_PUERTA = 2.4; // casi hasta el techo
export const CLOSET = { ancho: 0.9, alto: 2.41 };

// Qué audio reproduce cada recuerdo. Los que tienen uno llevan un icono de nota musical.
export const AUDIOS = {
  caballito: '/media/audio/IMG_6730.m4a',
  vaquita: '/media/audio/7823a46f-5d99-4f0c-836d-8df5dfa8bd99.m4a',
  gallito: '/media/audio/IMG_7246.m4a',
  triceratops: '',
  gusanito: '',
  koala: '',
  ranita: '',
  leoncito: '',
  // Escondidos en los cajones y el clóset. Vacío = todavía sin audio.
  // El sonajero no usa grabación: suena según cómo se mueve (src/sonajeo.ts).
  zapatitos: '',
  disfraz: '',
  pelota: '',
};

// Música de fondo. "fondo" es el volumen normal y "bajo" cuando suena un recuerdo o video.
export const MUSICA = { archivo: '/sonidos/musica.m4a', fondo: 0.08, bajo: 0.012 };

// true: sin tablero, cajas ni bolso de viaje. false: tal como en las fotos.
export const ORDENADA = true;

// Cuadros sobre la cama. "z" es la posición en la pared, negativo hacia la ventana,
// e "y" la altura del centro.
export const CUADROS = [
  {
    video: '/media/videos/visor/IMG_7017.mp4',
    portada: '/media/videos/visor/IMG_7017.jpg',
    ancho: 0.6, alto: 0.8, z: -0.45, y: 1.5,
  },
  {
    video: '/media/videos/visor/173ccb7c.mp4',
    portada: '/media/videos/visor/173ccb7c.jpg',
    ancho: 0.36, alto: 0.48, z: -1.11, y: 1.5,
  },
  {
    video: '/media/videos/visor/IMG_6646.mp4',
    portada: '/media/videos/visor/IMG_6646.jpg',
    ancho: 0.56, alto: 0.42, z: 0.29, y: 1.79,
  },
  {
    video: '/media/videos/visor/IMG_6805.mp4',
    portada: '/media/videos/visor/IMG_6805.jpg',
    ancho: 0.56, alto: 0.42, z: 0.29, y: 1.21,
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
    '0F035EBE-D0A6-4BC4-8513-D3951C537028_1_105_c.jpeg',
    '62318886-4982-4318-83DF-697FDCCB4D56_1_105_c.jpeg',
    '270D423A-AF1A-4322-BDD4-C8D0D13FA60E_1_105_c.jpeg',
    '213CDC4E-BC2A-45CA-8941-590D2F2F1F65_1_105_c.jpeg',
    '026DCF8C-E2FC-42D0-AF3E-765AB20DCAD6_1_105_c.jpeg',
    '0E8B5B39-3F14-40D8-9D99-9D2089AE6500_1_105_c.jpeg',
    '91E2B777-D542-46D6-A044-EEA1AE3101A7_1_105_c.jpeg',
    'CE210996-60EE-43A1-8389-8236FCFCB455_1_105_c.jpeg',
    '256F9AA3-EA81-4B8B-B266-C6ACFE0DD466_4_5005_c.jpeg',
    'AC07FD3C-1BA9-45CB-BD7A-E0900A194B70_4_5005_c.jpeg',
    'C44D13AA-62CF-4D10-A91A-7D1E9AE3C7BC_4_5005_c.jpeg',
    '26BDE98C-6558-4513-AED5-0A060777F3F8_4_5005_c.jpeg',
    'CDB544F7-8E46-4F12-975F-C8CA718F038C_4_5005_c.jpeg',
    '246AC26B-67FC-47A1-BC1A-8806062AABC7_1_105_c.jpeg',
    'E2222354-E96A-4A4C-ACC5-62F9EEDD6ED6_1_105_c.jpeg',
  ].map((nombre) => `/media/images/${nombre}`),
};
