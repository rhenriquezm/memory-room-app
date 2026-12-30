import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { abrirCuandoEsteListo } from './carga';
import { crearAlbum } from './album';
import { AUDIOS, HUECO_PUERTA, ROOM } from './config';
import { decorarComoda } from './comoda';
import { COMODA, REPISAS } from './medidas';
import { caballito, gallito, gusanito, koala, leoncito, ranita, triceratops, vaquita } from './peluche';
import { animarIcono, crearIcono } from './icono';
import { crearMusica } from './musica';
import { ambientar, atenuar, luzAlMover, luzDeTele, regularLuz } from './luz';
import { fusionar } from './fusionar';
import { HOJAS_CLOSET, PUERTA_ABIERTA, PUERTA_CERRADA, Pelota, SOL } from './fisica';
import { ahora, alturaSol, calcularCielo } from './cielo';
import { crearChapa, crearClic, crearRoce } from './chapa';
import { crearMarcos } from './marcos';
import { sombrasDeContacto } from './sombras';
import { manchaSuave } from './texturas';
import { disfrazElfo, pelota, prenda, ropaDoblada, sonajero, zapatitos } from './objetos';
import { crearSonajeo } from './sonajeo';
import { ruta } from './ruta';
import { crearControl, crearTele } from './tele';
import { HORA, ponerEntorno, texturasListas } from './materiales';
import { BARRA_CLOSET, REPISA_CLOSET, buildRoom } from './room';

const estado = document.getElementById('estado')!;
// Los avisos se van solos.
let borrarAviso = 0;
new MutationObserver(() => {
  clearTimeout(borrarAviso);
  if (estado.textContent) borrarAviso = window.setTimeout(() => { estado.textContent = ''; }, 5000);
}).observe(estado, { childList: true });
void navigator.xr?.isSessionSupported('immersive-vr').then((hay) => document.body.classList.toggle('con-vr', hay));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.xr.enabled = true;
renderer.xr.setFramebufferScaleFactor(1.2); // más nitidez en el visor
renderer.xr.setFoveation(0.5);
// Las sombras se calculan solo cuando algo cambia de lugar.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
document.body.append(renderer.domElement, VRButton.createButton(renderer));

const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 2.75)); // se reparte según src/luz.ts
// Luz suave que da volumen, sin sombras: de día llega desde la ventana y de noche,
// desde la lámpara.
const relleno = new THREE.DirectionalLight(0xffffff, 0);
scene.add(relleno);
// Sol o luna: solo entra por la ventana, entre las franjas de la persiana.
const astro = new THREE.DirectionalLight(0xffffff, 0);
astro.position.set(-SOL[0] * 5, -SOL[1] * 5, -SOL[2] * 5 + 0.3);
astro.target.position.set(0, 0, 0.3);
astro.castShadow = true;
astro.shadow.mapSize.set(2048, 2048);
Object.assign(astro.shadow.camera, { left: -2.2, right: 2.2, top: 3.9, bottom: -1.8, near: 0.5, far: 11 });
astro.shadow.normalBias = 0.012;
astro.shadow.radius = 5;
scene.add(astro, astro.target);

const { room, suelos, moviles, cajones, puerta, luz, persiana } = buildRoom();
scene.add(room);
room.add(sombrasDeContacto(), crearMarcos((texto) => { estado.textContent = texto; }));

// "rig" es el cuerpo del jugador: se mueve para teletransportarse.
const INICIO = new THREE.Vector3(-0.35, 0, 0.85);
const rig = new THREE.Group();
scene.add(rig);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 20);
camera.rotation.order = 'YXZ';
rig.add(camera);

function vistaPlana() {
  rig.position.set(0, 0, 0);
  rig.rotation.set(0, 0, 0);
  // Para revisar otras vistas: ?x=0&z=0&yaw=90&pitch=-0.3
  const q = new URLSearchParams(location.search);
  camera.position.set(Number(q.get('x') ?? INICIO.x), 1.6, Number(q.get('z') ?? INICIO.z));
  const yaw = Number(q.get('yaw') ?? -10);
  camera.rotation.set(Number(q.get('pitch') ?? -0.3), THREE.MathUtils.degToRad(yaw), 0);
}
vistaPlana();

// Origen de la escena en VR. "local-floor" cambia, y hasta se inclina, cuando se
// centra la vista con el botón Meta. "bounded-floor" sigue fijo al suelo real, así
// que se prefiere ese y la app se encarga de centrar.
const ALTURA_OJOS = 1.5;
let cuadrosParaCentrar = 0;
const pedirCentrado = () => { cuadrosParaCentrar = 3; }; // espera una pose nueva

renderer.xr.addEventListener('sessionstart', async () => {
  const sesion = renderer.xr.getSession()!;
  renderer.xr.getReferenceSpace()?.addEventListener('reset', pedirCentrado);
  try {
    const fijo = await sesion.requestReferenceSpace('bounded-floor');
    if (renderer.xr.getSession() !== sesion) return;
    fijo.addEventListener('reset', pedirCentrado);
    renderer.xr.setReferenceSpace(fijo);
  } catch {
    // Sin límite de habitación configurado en el visor: queda "local-floor".
  }
  pedirCentrado();
});

// Deja al jugador en el punto de inicio, mirando a la ventana y con los ojos a una
// altura razonable aunque el visor tenga mal medido el suelo.
function centrar() {
  const mirada = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  rig.rotation.set(0, -Math.atan2(-mirada.x, -mirada.z), 0);
  const alto = camera.position.y;
  const cuerpo = new THREE.Vector3(camera.position.x, 0, camera.position.z).applyEuler(rig.rotation);
  rig.position.copy(INICIO).sub(cuerpo);
  rig.position.y = alto < 1.2 || alto > 2 ? ALTURA_OJOS - alto : 0;
}
renderer.xr.addEventListener('sessionend', vistaPlana);

// Recuerdos: un objeto y su audio.
const listener = new THREE.AudioListener();
camera.add(listener);

const MANCHA = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const sombraContacto = atenuar(new THREE.MeshBasicMaterial({ map: manchaSuave(), transparent: true, depthWrite: false }), 0);

interface Recuerdo {
  mancha: THREE.Mesh;
  colgado?: boolean;
  url: string;
  enEspera?: boolean; // se tocó antes de que cargara su audio
  objeto: THREE.Group;
  sonido: THREE.PositionalAudio;
  icono?: THREE.Sprite; // solo si tiene audio
  padre: THREE.Object3D;
  casa: THREE.Vector3;
  giro: number;
}

// "padre" es donde vive el objeto: la habitación o un cajón, para moverse con él.
function crearRecuerdo(objeto: THREE.Group, url: string, padre: THREE.Object3D,
  x: number, y: number, z: number, giro: number, suenaSolo = false): Recuerdo {
  // Caja invisible que facilita apuntar a objetos finos o con huecos.
  const caja = new THREE.Box3().setFromObject(objeto);
  const medida = caja.getSize(new THREE.Vector3());
  const zona = new THREE.Mesh(new THREE.BoxGeometry(medida.x, medida.y, medida.z));
  caja.getCenter(zona.position);
  zona.visible = false;
  objeto.add(zona);

  objeto.position.set(x, y, z);
  objeto.rotation.y = giro;
  padre.add(objeto);
  const sonido = new THREE.PositionalAudio(listener);
  sonido.setRefDistance(1);
  objeto.add(sonido);
  let icono: THREE.Sprite | undefined;
  if (url || suenaSolo) {
    icono = crearIcono();
    icono.position.set(zona.position.x, caja.max.y + 0.035, zona.position.z);
    objeto.add(icono);
  }
  if (url) {
    new THREE.AudioLoader().load(ruta(url), (buffer) => {
      sonido.setBuffer(buffer);
      if (r.enEspera) reproducir(r);
    }, undefined, () => { estado.textContent = `No se pudo cargar ${url}`; });
  }
  // Sombra de contacto, que queda en su lugar y se oculta al tomarlo.
  const mancha = new THREE.Mesh(MANCHA, sombraContacto);
  mancha.scale.set(medida.x * 1.5, 1, medida.z * 1.5);
  mancha.position.set(x, y + 0.003, z);
  mancha.rotation.y = giro;
  mancha.raycast = () => {};
  padre.add(mancha);

  const r = { url, icono, mancha, objeto, sonido, padre, casa: objeto.position.clone(), giro } as Recuerdo;
  objeto.userData.recuerdo = r;
  return r;
}

const D = ROOM.ancho / 2;
decorarComoda(room);
const zCloset = ROOM.largo / 2 + ROOM.fondoPuerta / 2;

// Peluches de las repisas, de izquierda a derecha.
const enRepisa = (objeto: THREE.Group, url: string, n: number, dz: number, giro = 0) =>
  crearRecuerdo(objeto, url, room, -D + 0.105, REPISAS[n].y + 0.015, REPISAS[n].z + dz, Math.PI / 2 + giro);

// Agranda un peluche por dentro, sin tocar la escala del objeto que se toma.
function agrandar(o: THREE.Group, k: number) {
  for (const c of o.children) {
    c.scale.multiplyScalar(k);
    c.position.multiplyScalar(k);
  }
  return o;
}

const rSonajero = crearRecuerdo(sonajero(), '', cajones[3], 0.02, 0.005, 0.08, 0.5, true);
const sonajeo = crearSonajeo(listener, rSonajero.objeto, rig);
const disfraz = crearRecuerdo(disfrazElfo(), AUDIOS.disfraz, room, D - 0.7, BARRA_CLOSET - 0.49, zCloset, Math.PI + 0.35);
const rPelota = crearRecuerdo(pelota(), AUDIOS.pelota, room, D - 0.5, 0, zCloset - 0.04, 0);
const recuerdos: Recuerdo[] = [
  enRepisa(vaquita(), AUDIOS.vaquita, 0, 0.255, 0.1),
  enRepisa(caballito(), AUDIOS.caballito, 0, 0.115, -0.1),
  enRepisa(gallito(), AUDIOS.gallito, 0, -0.01, 0.15),
  enRepisa(triceratops(), AUDIOS.triceratops, 0, -0.145),
  enRepisa(gusanito(), AUDIOS.gusanito, 0, -0.265, -0.2),
  enRepisa(agrandar(koala(), 1.4), AUDIOS.koala, 1, 0.215, -0.15),
  enRepisa(agrandar(ranita(), 1.3), AUDIOS.ranita, 1, 0.01),
  enRepisa(agrandar(leoncito(), 1.4), AUDIOS.leoncito, 1, -0.2, 0.1),
  // En los cajones: 0 a 3 la columna de la puerta y 4 a 7 la de la ventana, de abajo hacia arriba.
  rSonajero,
  crearRecuerdo(zapatitos(), AUDIOS.zapatitos, cajones[7], 0.03, 0.005, 0.1, Math.PI / 2),
  disfraz,
  rPelota,
];
// El disfraz cuelga y la pelota lleva su propia sombra.
disfraz.colgado = true;
disfraz.mancha.visible = rPelota.mancha.visible = false;

// La pelota no vuelve a su lugar: se suelta, se lanza y rebota.
const RADIO = 0.09;
const giroPelota = rPelota.objeto.children[0];
const golpe = new THREE.PositionalAudio(listener);
{
  const { sampleRate } = listener.context;
  const buffer = listener.context.createBuffer(1, sampleRate * 0.2, sampleRate);
  const datos = buffer.getChannelData(0);
  for (let i = 0; i < datos.length; i++) {
    const t = i / sampleRate;
    datos[i] = Math.sin(2 * Math.PI * (110 * t + 2.2 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 28) * Math.min(1, t * 900);
  }
  golpe.setBuffer(buffer);
  golpe.setRefDistance(1);
  rPelota.objeto.add(golpe);
}
let ultimoGolpe = 0;
const bola = new Pelota(
  rPelota.casa.clone().setY(RADIO), RADIO,
  () => {
    const cajas = HOJAS_CLOSET.filter((_, i) => moviles[i].cerrado);
    // A medio camino la puerta no estorba.
    const t = puerta.movil.avance;
    if (t < 0.5) cajas.push(PUERTA_ABIERTA);
    else if (t > 0.85) cajas.push(PUERTA_CERRADA);
    return cajas;
  },
  (fuerza) => {
    const ahora = performance.now();
    if (ahora - ultimoGolpe < 70) return;
    ultimoGolpe = ahora;
    if (golpe.isPlaying) golpe.stop();
    golpe.setVolume(Math.min(1, fuerza / 4));
    golpe.play();
  },
);
bola.giro.copy(giroPelota.quaternion);
// Su sombra es una mancha que la sigue, para no recalcular todas las sombras.
giroPelota.traverse((o) => { o.castShadow = false; });
const sombraBola = new THREE.Mesh(
  new THREE.CircleGeometry(0.08, 24).rotateX(-Math.PI / 2),
  atenuar(new THREE.MeshBasicMaterial({ color: 0x1e1814, transparent: true, opacity: 0.35, depthWrite: false }), 0),
);
sombraBola.raycast = () => {};
room.add(sombraBola);

function moverPelota(dt: number) {
  const suelta = rPelota.objeto.parent === room;
  sombraBola.visible = suelta;
  if (!suelta) return;
  bola.actualizar(dt);
  rPelota.objeto.position.copy(bola.centro);
  rPelota.objeto.position.y -= RADIO;
  giroPelota.quaternion.copy(bola.giro);
  const alto = bola.apoyo();
  sombraBola.position.set(bola.centro.x, alto + 0.005, bola.centro.z);
  sombraBola.scale.setScalar(Math.max(0.35, 1 - (bola.centro.y - RADIO - alto) * 0.5));
}

// Ropa de adorno.
function adorno(o: THREE.Object3D, padre: THREE.Object3D, x: number, y: number, z: number, giro = 0) {
  o.position.set(x, y, z);
  o.rotation.y = giro;
  padre.add(o);
}
const ROPA = [
  [0xf3ede0, 0xa9c4d6, 0xe9b9b2], [0x4a4f86, 0xf3ede0, 0xb9c8a8], [0xe8d3a0, 0xf6f2ea, 0xc7b2d6],
  [0xf6f2ea, 0xd8dfe6], [0x9fc3b5, 0xf3ede0, 0xe6a58f], [0xd6cec0, 0x7fa8c9, 0xf6f2ea],
];
adorno(ropaDoblada(ROPA[0]), cajones[7], 0.02, 0.005, -0.13);
[0, 1, 2, 4, 5, 6].forEach((n, i) => {
  adorno(ropaDoblada(ROPA[i]), cajones[n], 0.02, 0.005, -0.14);
  adorno(ropaDoblada(ROPA[(i + 2) % 6]), cajones[n], 0.02, 0.005, 0.1);
});
adorno(prenda(0x4d4b8c, 0x3a3870), room, D - 0.45, BARRA_CLOSET - 0.43, zCloset, Math.PI + 0.35);
adorno(prenda(0xf4efe4, 0xe6dcc8), room, D - 0.2, BARRA_CLOSET - 0.43, zCloset, Math.PI + 0.35);
adorno(ropaDoblada([0xd6cec0, 0xc3cfd8, 0xf3ede0]), room, D - 0.3, REPISA_CLOSET + 0.011, zCloset, 0.1);

const tele = crearTele((texto) => { estado.textContent = texto; });
scene.add(tele.grupo);
function alternarTele() {
  if (tele.alternar()) detenerSonidos();
}
function cambiarVideo(paso: number) {
  detenerSonidos();
  tele.cambiar(paso);
}
// El control remoto descansa sobre la cama.
const remoto = crearControl((tecla) => {
  if (tecla === 'encender') tele.alternarEncendido();
  else if (tecla === 'ambos') alternarTele();
  else cambiarVideo(tecla === 'siguiente' ? 1 : -1);
});
const rControl = crearRecuerdo(remoto.grupo, '', room, D - 0.72, 0.526, 0.12, 0.5);

const album = crearAlbum((texto) => { estado.textContent = texto; });
scene.add(album.grupo);

function detenerSonidos() {
  for (const r of recuerdos) if (r.sonido.isPlaying) r.sonido.stop();
}

function reproducir(r: Recuerdo) {
  void listener.context.resume();
  detenerSonidos();
  tele.pausar();
  for (const otro of recuerdos) otro.enEspera = false;
  if (r.sonido.buffer) r.sonido.play();
  else r.enEspera = Boolean(r.url);
  estado.textContent = r.enEspera ? 'Cargando el audio…' : r.sonido.buffer || r === rPelota || r === rSonajero ? '' : 'Este recuerdo todavía no tiene audio';
}

const raycaster = new THREE.Raycaster();

const musica = crearMusica(listener, (texto) => { estado.textContent = texto; });
adorno(musica.caja, room, -D + 0.42, COMODA.alto, 0.02, Math.PI / 2 - 0.2);
window.addEventListener('pointerdown', musica.permitir, { once: true });
window.addEventListener('keydown', musica.permitir, { once: true });
renderer.xr.addEventListener('sessionstart', musica.permitir);

const PUNTEO = [room, album.grupo, tele.grupo, rControl.objeto, ...recuerdos.map((r) => r.objeto)];

album.grupo.userData.accion = (punto: THREE.Vector3) => album.tocar(punto);
tele.grupo.userData.accion = alternarTele;

// Interruptor: la luz cambia en un instante, pero no de golpe.
// Al entrar está encendida solo si afuera ya oscurece.
let cielo = calcularCielo(alturaSol(ahora()));
let luzEncendida = cielo.altura < 4;
let nivelLuz = luzEncendida ? 1 : 0;
const clicLuz = crearClic(listener, luz.interruptor);
const LUNA = new THREE.Color(0x9db9ff);
const DE_VENTANA = { lugar: new THREE.Vector3(-0.3, 1.6, -1.4), color: new THREE.Color(0xf0f5ff) };
const DE_LAMPARA = { lugar: new THREE.Vector3(0.25, 1.6, 0.35), color: new THREE.Color(0xffe6c2) };
const PENUMBRA = new THREE.Color(0.02, 0.024, 0.034); // nunca queda del todo a oscuras
const FRIO = new THREE.Color(0.72, 0.95, 1.3); // la tela azul enfría lo poco que pasa
const entra = new THREE.Color();
const sobra = new THREE.Color();
function ponerLuz(k: number) {
  nivelLuz = k;
  // Con la cortina cerrada, adentro es casi de noche aunque afuera haya sol.
  const paso = persiana.paso();
  const dia = cielo.dia * Math.min(1, paso);
  entra.copy(cielo.ventana).multiplyScalar(paso);
  if (paso < 1) entra.multiply(sobra.set(1, 1, 1).lerp(FRIO, 1 - paso)).add(sobra.copy(PENUMBRA).multiplyScalar(1 - paso));
  regularLuz(k, entra, dia);
  const [v, l] = [0.55 * dia, 0.42 * k * (1 - 0.7 * dia)];
  relleno.intensity = v + l;
  relleno.position.lerpVectors(DE_VENTANA.lugar, DE_LAMPARA.lugar, l / (v + l || 1));
  relleno.color.lerpColors(DE_VENTANA.color, DE_LAMPARA.color, l / (v + l || 1));
  // El sol se pone antes de que se note la luna: basta una sola luz con sombras.
  astro.color.copy(cielo.sol > 0 ? cielo.colorSol : LUNA);
  astro.intensity = cielo.sol || cielo.luna * THREE.MathUtils.lerp(0.62, 0.1, k);
  HORA.paisajeDia.value = cielo.paisajeDia;
  HORA.tinte.value.copy(cielo.tinte);
  HORA.arrebol.value = cielo.arrebol;
  luz.tecla.rotation.x = luzEncendida ? 0.13 : -0.13;
}
// El cielo cambia lento: basta revisarlo cada tanto.
setInterval(() => {
  cielo = calcularCielo(alturaSol(ahora()));
  ponerLuz(nivelLuz);
}, 15_000);
luz.interruptor.userData.accion = () => {
  luzEncendida = !luzEncendida;
  clicLuz();
};
persiana.grupo.userData.accion = persiana.alternar;
const roce = crearRoce(listener, persiana.grupo, new THREE.Vector3(-0.3, 2.35, -ROOM.largo / 2 + 0.05));
function moverPersiana(dt: number) {
  if (persiana.actualizar(dt)) {
    ponerLuz(nivelLuz);
    renderer.shadowMap.needsUpdate = true;
  }
  roce(persiana.moviendose());
}
function moverLuz(dt: number) {
  const meta = luzEncendida ? 1 : 0;
  if (nivelLuz !== meta) ponerLuz(THREE.MathUtils.clamp(nivelLuz + Math.sign(meta - nivelLuz) * (dt / 0.16), 0, 1));
}
ponerLuz(nivelLuz);

ambientar(scene);
// Todo está en su lugar: une lo que ya no se moverá por separado.
fusionar(room, [...suelos, sombraBola]);
for (const cajon of cajones) {
  cajon.visible = true;
  fusionar(cajon);
  cajon.visible = false;
}
fusionar(tele.grupo);
fusionar(remoto.grupo);
fusionar(puerta.grupo);
const luzPuerta = luzAlMover(puerta.grupo, puerta.girar);
const chapa = crearChapa(listener, puerta.grupo);

// Lo primero que toca el rayo manda: un cajón cerrado tapa lo que guarda.
function apuntar(): { recuerdo?: Recuerdo; accion?: () => void; piso?: THREE.Vector3 } {
  // Con el control en la mano, sus botones van primero.
  if (rControl.objeto.parent !== room) {
    const tecla = raycaster.intersectObjects(remoto.teclas)[0];
    if (tecla) return { accion: tecla.object.userData.pulsar };
  }
  const toque = raycaster.intersectObjects(PUNTEO, true)[0];
  if (!toque) return {};
  for (let o: THREE.Object3D | null = toque.object; o; o = o.parent) {
    const { recuerdo, accion } = o.userData;
    if (recuerdo) return { recuerdo };
    if (accion) return { accion: () => accion(toque.point) };
  }
  return suelos.some((s) => s === toque.object) ? { piso: toque.point } : {};
}

// Controles de VR.
const modelos = new XRControllerModelFactory();
const enMano = new Map<THREE.Object3D, Recuerdo>();
const linea = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1.5)]);

// Últimas posiciones de la mano que lleva la pelota, para saber con qué fuerza se lanza.
const EN_MANO = new THREE.Vector3(0, -0.01, -0.12);
let rastro: { t: number; p: THREE.Vector3 }[] = [];

function seguirMano() {
  for (const [control, r] of enMano) {
    if (r !== rPelota) continue;
    const t = performance.now();
    rastro.push({ t, p: EN_MANO.clone().applyMatrix4(control.matrix) });
    rastro = rastro.filter((m) => t - m.t < 100);
  }
}

function lanzarPelota(control: THREE.Object3D) {
  control.updateWorldMatrix(true, false);
  bola.centro.copy(EN_MANO).applyMatrix4(control.matrixWorld);
  giroPelota.getWorldQuaternion(bola.giro);
  const v = new THREE.Vector3();
  if (rastro.length > 1) {
    const a = rastro[0];
    const b = rastro[rastro.length - 1];
    // Se mide respecto del cuerpo: girar o caminar no cuenta como lanzamiento.
    v.copy(b.p).sub(a.p).multiplyScalar(1000 / Math.max(b.t - a.t, 1)).applyQuaternion(rig.quaternion);
  }
  rastro = [];
  room.add(rPelota.objeto);
  rPelota.objeto.rotation.set(0, 0, 0);
  bola.lanzar(v.multiplyScalar(1.2));
}

// El sonajero suena según cómo se mueve, y cada choque se siente en el control.
function moverSonajero(dt: number) {
  const control = [...enMano].find(([, r]) => r === rSonajero)?.[0];
  const solo = sonajeo.agitandoSolo();
  const fuerza = sonajeo.actualizar(dt, Boolean(control));
  if (solo) {
    rSonajero.mancha.visible = !sonajeo.agitandoSolo();
    renderer.shadowMap.needsUpdate = true;
  }
  if (!control || !fuerza) return;
  const { gamepad } = (control.userData.fuente ?? {}) as XRInputSource;
  void gamepad?.hapticActuators?.[0]?.pulse(Math.min(0.8, 0.1 + fuerza), 15);
}

function soltar(control: THREE.Object3D) {
  const r = enMano.get(control);
  if (!r) return;
  enMano.delete(control);
  if (r.sonido.isPlaying) r.sonido.stop();
  r.enEspera = false;
  if (r === rPelota) {
    lanzarPelota(control);
    renderer.shadowMap.needsUpdate = true;
    return;
  }
  devolver(r);
}

function devolver(r: Recuerdo) {
  if (r === rControl) tele.explicar('');
  else r.objeto.children[0].castShadow = true;
  r.padre.add(r.objeto);
  r.objeto.position.copy(r.casa);
  r.objeto.rotation.set(0, r.giro, 0);
  r.mancha.visible = !r.colgado;
  renderer.shadowMap.needsUpdate = true;
}

// En el computador el control queda delante de la vista, hasta tocarlo de nuevo.
function tomarControl() {
  camera.add(rControl.objeto);
  const borde = 0.3 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  rControl.objeto.position.set(Math.min(0.13, borde * 0.6), -0.12, -0.3);
  rControl.objeto.rotation.set(1.05, 0, 0);
  rControl.mancha.visible = false;
  tele.explicar('Usa los botones del control · tócalo para dejarlo');
}
const controlEnVista = () => rControl.objeto.parent === camera;
renderer.xr.addEventListener('sessionstart', () => { if (controlEnVista()) devolver(rControl); });

// En el visor, con el control en la mano: A o X pasa al siguiente video, B o Y vuelve
// al anterior, el botón de agarre reproduce o pausa y hundir la palanca enciende o apaga.
const BOTONES: [number, () => void][] = [
  [4, () => cambiarVideo(1)], [5, () => cambiarVideo(-1)], [1, alternarTele], [3, () => tele.alternarEncendido()],
];
const pulsados = new Set<number>();
function usarControl() {
  const mano = [...enMano].find(([, r]) => r === rControl)?.[0];
  const { gamepad } = (mano?.userData.fuente ?? {}) as XRInputSource;
  for (const [n, accion] of BOTONES) {
    if (!gamepad?.buttons[n]?.pressed) pulsados.delete(n);
    else if (!pulsados.has(n)) {
      pulsados.add(n);
      accion();
      void gamepad.hapticActuators?.[0]?.pulse(0.3, 20);
    }
  }
}

for (const i of [0, 1]) {
  const control = renderer.xr.getController(i);
  control.add(new THREE.Line(linea));
  const grip = renderer.xr.getControllerGrip(i);
  grip.add(modelos.createControllerModel(grip));
  rig.add(control, grip);

  control.addEventListener('selectstart', () => {
    control.updateMatrixWorld();
    raycaster.setFromXRController(control);
    const { recuerdo: r, accion, piso } = apuntar();
    if (r) {
      // Si está en la otra mano, se libera primero.
      for (const [otra, x] of enMano) if (x === r) enMano.delete(otra);
      enMano.set(control, r);
      control.add(r.objeto);
      r.objeto.position.set(0, -0.1, -0.12);
      r.objeto.rotation.set(0, 0, 0);
      if (r === rSonajero) {
        // Se toma por el mango, con la esfera hacia adelante.
        r.objeto.position.set(0, -0.03, -0.05);
        r.objeto.rotation.set(0.5, Math.PI, 0);
        sonajeo.tomar();
      }
      r.mancha.visible = false;
      if (r === rControl) {
        r.objeto.position.set(0, -0.025, -0.06);
        // Lo que ya venía apretado no cuenta.
        const { gamepad } = (control.userData.fuente ?? {}) as XRInputSource;
        for (const [n] of BOTONES) if (gamepad?.buttons[n]?.pressed) pulsados.add(n);
        tele.explicar('A/X siguiente · B/Y anterior · agarre pausa · palanca apaga');
        return;
      }
      r.objeto.children[0].castShadow = false;
      renderer.shadowMap.needsUpdate = true;
      reproducir(r);
      return;
    }
    if (accion) return accion();
    if (!piso) return;
    const cabeza = camera.getWorldPosition(new THREE.Vector3());
    rig.position.x += piso.x - cabeza.x;
    rig.position.z += piso.z - cabeza.z;
  });
  control.addEventListener('connected', (e) => { control.userData.fuente = e.data; });
  control.addEventListener('selectend', () => soltar(control));
  control.addEventListener('disconnected', () => soltar(control));
}

// Mantiene un punto dentro de la habitación. Al hueco de la puerta solo se
// entra de frente, no a través de la pared.
function limitar(p: THREE.Vector3, xAntes: number) {
  const mx = ROOM.ancho / 2 - 0.15;
  const mz = ROOM.largo / 2 - 0.15;
  p.x = THREE.MathUtils.clamp(p.x, -mx, mx);
  const bordeHueco = -ROOM.ancho / 2 + HUECO_PUERTA - 0.15;
  if (p.z > mz + 0.01 && xAntes <= bordeHueco) p.x = Math.min(p.x, bordeHueco);
  p.z = THREE.MathUtils.clamp(p.z, -mz, p.x <= bordeHueco ? mz + ROOM.fondoPuerta : mz);
}

// Joystick izquierdo: caminar hacia donde se mira. Derecho: girar de a 30
// grados y, hacia arriba o abajo, ajustar la altura.
const VELOCIDAD_VR = 1; // metros por segundo
const ZONA_MUERTA = 0.15;
const cabeza = new THREE.Vector3();
const destino = new THREE.Vector3();
const frente = new THREE.Vector3();
let giroLibre = true;

function usarJoysticks(dt: number) {
  let lado = 0;
  let adelante = 0;
  let giro = 0;
  let altura = 0;
  for (const { handedness, gamepad } of renderer.xr.getSession()?.inputSources ?? []) {
    if (!gamepad) continue;
    // Los controles de Quest usan los ejes 2 y 3; otros, el 0 y el 1.
    const base = gamepad.axes.length >= 4 ? 2 : 0;
    const x = gamepad.axes[base] ?? 0;
    const y = gamepad.axes[base + 1] ?? 0;
    if (handedness === 'left') {
      lado = x;
      adelante = -y;
    } else {
      giro = x;
      altura = Math.abs(y) > 0.7 && Math.abs(y) > Math.abs(x) * 2 ? -y : 0;
    }
  }

  camera.getWorldPosition(cabeza);
  const fuerza = Math.min(1, Math.hypot(lado, adelante));
  if (fuerza > ZONA_MUERTA) {
    camera.getWorldDirection(frente).setY(0).normalize();
    destino.copy(cabeza)
      .addScaledVector(frente, adelante * VELOCIDAD_VR * dt);
    destino.x += -frente.z * lado * VELOCIDAD_VR * dt;
    destino.z += frente.x * lado * VELOCIDAD_VR * dt;
    limitar(destino, cabeza.x);
    rig.position.x += destino.x - cabeza.x;
    rig.position.z += destino.z - cabeza.z;
    cabeza.copy(destino);
  }

  if (altura) {
    const y = THREE.MathUtils.clamp(cabeza.y + altura * 0.4 * dt, 0.7, 2.1);
    rig.position.y += y - cabeza.y;
    cabeza.y = y;
  }

  if (Math.abs(giro) < 0.3) giroLibre = true;
  if (!giroLibre || Math.abs(giro) < 0.7) return;
  giroLibre = false;
  const angulo = -Math.sign(giro) * (Math.PI / 6);
  rig.position.sub(cabeza).applyAxisAngle(THREE.Object3D.DEFAULT_UP, angulo).add(cabeza);
  rig.rotation.y += angulo;
}

// Controles en el computador.
const teclas = new Set<string>();
window.addEventListener('keydown', (e) => teclas.add(e.code));
window.addEventListener('keyup', (e) => teclas.delete(e.code));
window.addEventListener('blur', () => teclas.clear());

let recorrido = 0;
const canvas = renderer.domElement;
const ayuda = document.getElementById('ayuda') as HTMLDetailsElement;
canvas.addEventListener('pointerdown', (e) => { ayuda.open = false; recorrido = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!e.buttons) return;
  recorrido += Math.abs(e.movementX) + Math.abs(e.movementY);
  camera.rotation.y += e.movementX * 0.004;
  camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x + e.movementY * 0.004, -1.4, 1.4);
});
canvas.addEventListener('pointerup', (e) => {
  if (recorrido > 5) return;
  const punto = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(punto, camera);
  const { recuerdo: r, accion } = apuntar();
  accion?.();
  if (!r) return;
  if (r === rControl) {
    if (controlEnVista()) devolver(r);
    else tomarControl();
    return;
  }
  if (r === rPelota) {
    // En el computador, un clic la patea hacia donde se mira.
    void listener.context.resume();
    bola.lanzar(camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(2.2).setY(2.4));
  }
  if (r === rSonajero) sonajeo.agitarSolo();
  if (r.sonido.isPlaying) r.sonido.stop();
  else reproducir(r);
});

function caminar(dt: number) {
  const tecla = (a: string, b: string) => (teclas.has(a) || teclas.has(b) ? 1 : 0);
  const adelante = tecla('KeyW', 'ArrowUp') - tecla('KeyS', 'ArrowDown');
  const lado = tecla('KeyD', 'ArrowRight') - tecla('KeyA', 'ArrowLeft');
  const y = camera.rotation.y;
  const paso = 1.2 * dt;
  const xAntes = camera.position.x;
  camera.position.x += (-Math.sin(y) * adelante + Math.cos(y) * lado) * paso;
  camera.position.z += (-Math.cos(y) * adelante - Math.sin(y) * lado) * paso;
  limitar(camera.position, xAntes);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Los reflejos muestran la propia habitación, con sus texturas ya cargadas.
const entornoListo = texturasListas.then(() => {
  const pmrem = new THREE.PMREMGenerator(renderer);
  ponerEntorno(pmrem.fromScene(scene, 0.01, 0.05, 20, { size: 256, position: new THREE.Vector3(0, 1.3, 0) }).texture);
  pmrem.dispose();
});
// Se dibuja por primera vez con todo cargado, y recién ahí se quita la pantalla de carga.
let abierta = false;
void abrirCuandoEsteListo(entornoListo, async () => {
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  abierta = true;
});

const reloj = new THREE.Timer();
// Si al visor le cuesta (menos de unos 60 cuadros por segundo), baja la nitidez de los bordes.
let ritmo = 0;
function cuidarFluidez(dt: number) {
  ritmo += (dt - ritmo) * 0.02;
  if (ritmo > 1 / 60 && renderer.xr.getFoveation() !== 1) renderer.xr.setFoveation(1);
}

renderer.setAnimationLoop((t) => {
  reloj.update(t);
  if (!abierta) return;
  const dt = Math.min(reloj.getDelta(), 0.1);
  if (renderer.xr.isPresenting) {
    if (cuadrosParaCentrar && --cuadrosParaCentrar === 0) centrar();
    usarJoysticks(dt);
    cuidarFluidez(dt);
  } else {
    caminar(dt);
  }
  album.actualizar(dt);
  usarControl();
  tele.actualizar(dt);
  luzDeTele(tele.luz);
  moverLuz(dt);
  moverPersiana(dt);
  seguirMano();
  moverPelota(dt);
  moverSonajero(dt);
  musica.actualizar(dt, sonajeo.sonando() || recuerdos.some((r) => r.sonido.isPlaying) || tele.reproduciendo());
  for (const r of recuerdos) if (r.icono) animarIcono(r.icono, reloj.getElapsed(), r.sonido.isPlaying || (r === rSonajero && sonajeo.sonando()));
  const antes = puerta.movil.avance;
  for (const m of moviles) if (m.actualizar(dt)) renderer.shadowMap.needsUpdate = true;
  if (puerta.movil.avance !== antes) {
    luzPuerta(THREE.MathUtils.smoothstep(puerta.movil.avance, 0, 1));
    chapa(antes, puerta.movil.avance);
  }
  renderer.render(scene, camera);
});
