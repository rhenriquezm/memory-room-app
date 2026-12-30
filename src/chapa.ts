import * as THREE from 'three';

// El "clac" de la chapa: suena al empezar a abrir y al terminar de cerrar.
export function crearChapa(listener: THREE.AudioListener, puerta: THREE.Object3D) {
  const { sampleRate } = listener.context;
  const buffer = listener.context.createBuffer(1, sampleRate * 0.16, sampleRate);
  const datos = buffer.getChannelData(0);
  // Dos golpes seguidos: el pestillo metálico y la hoja de madera.
  const golpe = (t: number, f: number, caida: number) =>
    (t < 0 ? 0 : Math.sin(2 * Math.PI * f * t) * Math.exp(-t * caida) * Math.min(1, t * 2000));
  for (let i = 0; i < datos.length; i++) {
    const t = i / sampleRate;
    datos[i] = 0.25 * golpe(t, 2300, 240) + 0.6 * golpe(t - 0.018, 170, 42) + 0.2 * golpe(t - 0.018, 1100, 150)
      + (Math.random() - 0.5) * 0.3 * Math.exp(-t * 180);
  }
  const sonido = new THREE.PositionalAudio(listener);
  sonido.setBuffer(buffer);
  sonido.setRefDistance(0.8);
  sonido.position.set(0, 1, -0.6);
  puerta.add(sonido);

  const sonar = (volumen: number) => {
    void listener.context.resume();
    if (sonido.isPlaying) sonido.stop();
    sonido.setVolume(volumen);
    sonido.play();
  };
  // "antes" y "ahora" van de 0 (abierta) a 1 (cerrada).
  return (antes: number, ahora: number) => {
    if (antes === 1) sonar(0.5);
    else if (ahora === 1) sonar(0.9);
  };
}

// Clic corto del interruptor de la luz.
export function crearClic(listener: THREE.AudioListener, padre: THREE.Object3D) {
  const { sampleRate } = listener.context;
  const buffer = listener.context.createBuffer(1, sampleRate * 0.05, sampleRate);
  const datos = buffer.getChannelData(0);
  for (let i = 0; i < datos.length; i++) {
    const t = i / sampleRate;
    datos[i] = 0.5 * Math.sin(2 * Math.PI * 1500 * t) * Math.exp(-t * 320) + (Math.random() - 0.5) * 0.5 * Math.exp(-t * 500);
  }
  const sonido = new THREE.PositionalAudio(listener);
  sonido.setBuffer(buffer);
  sonido.setRefDistance(0.8);
  padre.add(sonido);
  return () => {
    void listener.context.resume();
    if (sonido.isPlaying) sonido.stop();
    sonido.play();
  };
}
