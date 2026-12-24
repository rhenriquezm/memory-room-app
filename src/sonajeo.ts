import * as THREE from 'three';

// Sonajero que responde a la mano: unas bolitas simuladas chocan dentro de la
// esfera, y cada choque suena más o menos fuerte según el golpe.

const CENTRO = new THREE.Vector3(0, 0.032, 0.055); // la esfera, en coordenadas del objeto
const HUECO = 0.026; // radio que recorren las bolitas
const BOLITAS = 6;
const GRAVEDAD = 9.8;
const MINIMO = 0.18; // choques más lentos (m/s) no se oyen
const PASO = 1 / 400;
const DURACION = 1.5; // segundos de la sacudida en el computador

function granos(ctx: BaseAudioContext) {
  return Array.from({ length: 5 }, (_, n) => {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    const tono = 2300 + n * 430;
    for (let i = 0; i < datos.length; i++) {
      const t = i / ctx.sampleRate;
      const cuerpo = Math.sin(2 * Math.PI * tono * t) * Math.exp(-t * 95) + 0.5 * Math.sin(2 * Math.PI * tono * 1.83 * t) * Math.exp(-t * 130);
      datos[i] = 0.5 * cuerpo + 0.5 * (Math.random() * 2 - 1) * Math.exp(-t * 170);
    }
    return buffer;
  });
}

export function crearSonajeo(listener: THREE.AudioListener, objeto: THREE.Object3D, rig: THREE.Object3D) {
  const ctx = listener.context;
  const sonidos = granos(ctx);
  const salida = new THREE.PositionalAudio(listener);
  salida.setRefDistance(1);
  salida.position.copy(CENTRO);
  // Varios granos suenan a la vez, así que se conectan a mano al panner.
  (salida as { hasPlaybackControl: boolean }).hasPlaybackControl = false;
  salida.panner.connect(salida.gain);
  objeto.add(salida);

  const bolitas = Array.from({ length: BOLITAS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3() }));
  const antes = new THREE.Vector3();
  const ahora = new THREE.Vector3();
  const c = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const n = new THREE.Vector3();
  let listo = false;
  let ultimo = -1;
  let sacudida = 0;
  const casa = new THREE.Vector3();
  let giroCasa = 0;

  function sonar(fuerza: number, retraso: number) {
    const fuente = ctx.createBufferSource();
    fuente.buffer = sonidos[Math.floor(Math.random() * sonidos.length)];
    fuente.playbackRate.value = 0.9 + Math.random() * 0.25;
    const ganancia = ctx.createGain();
    ganancia.gain.value = 0.55 * fuerza ** 1.3;
    fuente.connect(ganancia).connect(salida.panner);
    fuente.onended = () => ganancia.disconnect();
    fuente.start(ctx.currentTime + retraso);
    ultimo = ctx.currentTime;
  }

  return {
    sonando: () => ultimo >= 0 && ctx.currentTime - ultimo < 0.25,
    // Al tomarlo las bolitas saltan, para que responda de inmediato.
    tomar() {
      listo = false;
      sacudida = 0;
      for (const b of bolitas) {
        b.p.randomDirection().multiplyScalar(HUECO * 0.5);
        b.v.randomDirection().multiplyScalar(1.4);
      }
    },
    // En el computador no hay mano: se levanta y se agita solo.
    agitarSolo() {
      if (sacudida) return;
      this.tomar();
      casa.copy(objeto.position);
      giroCasa = objeto.rotation.y;
      sacudida = DURACION;
    },
    agitandoSolo: () => sacudida > 0,
    // Devuelve la fuerza del choque más fuerte, de 0 a 1.
    actualizar(dt: number, enMano: boolean) {
      if (sacudida > 0) {
        sacudida = Math.max(0, sacudida - dt);
        const t = DURACION - sacudida;
        const k = Math.sin((Math.PI * t) / DURACION) ** 0.6;
        const vaiven = Math.sin(t * 2 * Math.PI * 5) * k;
        objeto.position.set(casa.x, casa.y + 0.14 * k, casa.z + 0.045 * vaiven);
        objeto.rotation.set(0, giroCasa, 0.5 * vaiven);
        if (!sacudida) {
          objeto.position.copy(casa);
          objeto.rotation.set(0, giroCasa, 0);
        }
      } else if (!enMano) {
        listo = false;
        return 0;
      }

      // Se mide respecto del cuerpo: caminar o girar con el joystick no lo agita.
      objeto.updateWorldMatrix(true, false);
      rig.worldToLocal(objeto.localToWorld(ahora.copy(CENTRO)));
      if (!listo || dt <= 0 || ahora.distanceTo(antes) > 0.4) {
        antes.copy(ahora);
        for (const b of bolitas) b.p.clampLength(0, HUECO).add(ahora);
        listo = dt > 0;
        return 0;
      }
      const pasos = Math.max(1, Math.ceil(dt / PASO));
      const h = dt / pasos;
      vc.copy(ahora).sub(antes).divideScalar(dt);
      let mayor = 0;
      let sonidosAhora = 0;
      for (let i = 1; i <= pasos; i++) {
        c.lerpVectors(antes, ahora, i / pasos);
        for (const b of bolitas) {
          b.v.y -= GRAVEDAD * h;
          b.p.addScaledVector(b.v, h);
          n.copy(b.p).sub(c);
          const d = n.length();
          if (d <= HUECO) continue;
          n.divideScalar(d);
          b.p.copy(c).addScaledVector(n, HUECO);
          const golpe = b.v.dot(n) - vc.dot(n);
          if (golpe > 0) b.v.addScaledVector(n, -golpe * 1.35);
          b.v.lerp(vc, 1 - Math.exp(-12 * h)); // roce con la pared: se aquietan al dejar de moverlo
          if (golpe < MINIMO) continue;
          const fuerza = Math.min(1, golpe / 2.5);
          mayor = Math.max(mayor, fuerza);
          if (sonidosAhora++ < 4) sonar(fuerza, i * h + Math.random() * 0.014); // sin apilarse
        }
      }
      antes.copy(ahora);
      return mayor;
    },
  };
}
