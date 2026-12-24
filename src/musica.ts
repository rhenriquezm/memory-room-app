import * as THREE from 'three';
import { MUSICA } from './config';
import { MADERA, pieza } from './room';
import { ruta } from './ruta';

// Música de fondo en bucle, con una cajita de madera que la enciende y apaga.
export function crearMusica(listener: THREE.AudioListener, avisar: (texto: string) => void) {
  const musica = new THREE.Audio(listener);
  musica.setLoop(true);
  musica.setVolume(0);
  let activa = true;
  let permitida = false;
  let volumen = 0;

  // El navegador solo deja sonar después de un clic, una tecla o entrar a VR.
  const intentar = () => {
    if (permitida && activa && musica.buffer && !musica.isPlaying) musica.play();
  };
  new THREE.AudioLoader().load(ruta(MUSICA.archivo), (buffer) => {
    musica.setBuffer(buffer);
    intentar();
  }, undefined, () => avisar('No se pudo cargar la música'));

  const boton = document.getElementById('musica') as HTMLButtonElement;
  const alternar = () => {
    activa = !activa;
    boton.textContent = activa ? '♪ Música: sí' : '♪ Música: no';
    boton.setAttribute('aria-pressed', String(activa));
    intentar();
  };
  boton.addEventListener('click', alternar);

  const caja = new THREE.Group();
  pieza(caja, MADERA, 0.1, 0.055, 0.075, 0, 0.0275, 0, 0.005);
  const metal = new THREE.MeshPhongMaterial({ color: 0xd8b45a, specular: 0xffffff, shininess: 90 });
  const manivela = new THREE.Group();
  manivela.position.set(0.05, 0.03, 0);
  pieza(manivela, metal, 0.016, 0.005, 0.005, 0.008, 0, 0, 0.002);
  pieza(manivela, metal, 0.005, 0.03, 0.005, 0.016, 0.013, 0, 0.002);
  pieza(manivela, metal, 0.016, 0.008, 0.008, 0.024, 0.026, 0, 0.003);
  caja.add(manivela);
  // Corchea dorada en el frente.
  for (const x of [-0.012, 0.012]) {
    const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 14, 10), metal);
    cabeza.scale.set(1, 0.8, 0.3);
    cabeza.position.set(x - 0.005, 0.016, 0.038);
    caja.add(cabeza);
    pieza(caja, metal, 0.002, 0.026, 0.002, x, 0.029, 0.038, 0.0005);
  }
  pieza(caja, metal, 0.026, 0.005, 0.002, 0, 0.041, 0.038, 0.0005);
  caja.userData.accion = alternar;

  return {
    caja,
    permitir() {
      permitida = true;
      void listener.context.resume();
      intentar();
    },
    // Sube y baja el volumen de a poco.
    actualizar(dt: number, hayOtroSonido: boolean) {
      if (!musica.isPlaying) return;
      const meta = !activa ? 0 : hayOtroSonido ? MUSICA.bajo : MUSICA.fondo;
      volumen += (meta - volumen) * Math.min(1, dt * 3);
      musica.setVolume(volumen);
      if (!activa && volumen < 0.002) musica.pause();
      if (activa) manivela.rotation.x += dt * 2.5;
    },
  };
}
