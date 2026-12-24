import * as THREE from 'three';

// Pantalla de carga: tapa la habitación hasta que todo está listo.
const pantalla = document.getElementById('carga')!;
const barra = pantalla.querySelector('progress')!;
const texto = pantalla.querySelector('p')!;
const LIMITE = 30_000; // con una conexión muy lenta se entra igual y lo que falte aparece después

const fallo = () => {
  barra.hidden = true;
  texto.textContent = 'No se pudo abrir la habitación. Recarga la página.';
};
window.addEventListener('error', fallo);

const cuentas = new Map<THREE.LoadingManager, [number, number]>();
export function seguir(gestor: THREE.LoadingManager) {
  return new Promise<void>((listo) => {
    gestor.onLoad = listo;
    gestor.onProgress = (_, hechos, total) => {
      cuentas.set(gestor, [hechos, total]);
      const suma = (i: 0 | 1) => [...cuentas.values()].reduce((t, c) => t + c[i], 0);
      // El total crece mientras se piden archivos: la barra nunca retrocede.
      barra.value = Math.max(barra.value, suma(0) / suma(1));
    };
  });
}

// Fotos, portadas y audios. Las texturas de los materiales van en su propio gestor.
const recuerdosListos = seguir(THREE.DefaultLoadingManager);

export async function abrirCuandoEsteListo(materiales: Promise<unknown>, preparar: () => Promise<unknown>) {
  try {
    await Promise.race([Promise.all([materiales, recuerdosListos]), new Promise((r) => setTimeout(r, LIMITE))]);
    await preparar();
  } catch (e) {
    fallo();
    throw e;
  }
  window.removeEventListener('error', fallo);
  barra.value = 1;
  document.body.classList.remove('cargando');
  setTimeout(() => pantalla.remove(), 700);
}
