import * as THREE from 'three';

// Nota musical en un círculo: marca los recuerdos que tienen audio.
function dibujar() {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 128;
  const c = lienzo.getContext('2d')!;
  c.fillStyle = '#fffaf0';
  c.beginPath();
  c.arc(64, 64, 60, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = c.fillStyle = '#d9785f';
  c.stroke();
  // Dos corcheas unidas.
  for (const [x, y] of [[44, 88], [80, 80]]) {
    c.beginPath();
    c.ellipse(x, y, 12, 9, -0.35, 0, Math.PI * 2);
    c.fill();
    c.fillRect(x + 6, y - 46, 6, 46);
  }
  c.beginPath();
  c.moveTo(50, 40);
  c.lineTo(92, 31);
  c.lineTo(92, 45);
  c.lineTo(50, 54);
  c.fill();
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

const TAMANO = 0.045;
let material: THREE.SpriteMaterial | undefined;

export function crearIcono() {
  material ??= new THREE.SpriteMaterial({ map: dibujar(), transparent: true, depthWrite: false });
  const icono = new THREE.Sprite(material);
  icono.scale.setScalar(TAMANO);
  icono.raycast = () => {}; // no tapa al recuerdo al apuntar
  return icono;
}

// Late mientras suena su audio.
export function animarIcono(icono: THREE.Sprite, segundos: number, sonando: boolean) {
  icono.scale.setScalar(TAMANO * (sonando ? 1.25 + 0.2 * Math.sin(segundos * 7) : 1));
}
