import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { crearAlbum } from './album';
import { AUDIOS, CUADROS, HUECO_PUERTA, ROOM } from './config';
import { crearCuadro } from './cuadro';
import { caballito, osito } from './peluche';
import { crearMusica } from './musica';
import { disfrazElfo, pelota, prenda, ropaDoblada, sonajero, zapatitos } from './objetos';
import { BARRA_CLOSET, REPISA_CLOSET, buildRoom } from './room';

const estado = document.getElementById('estado')!;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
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
scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e1d7, 2.7));
const sol = new THREE.DirectionalLight(0xfff1dc, 1.1);
sol.position.set(0.7, 2.8, -1.1);
sol.target.position.set(-0.1, 0, 0.2);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.1, far: 6 });
sol.shadow.normalBias = 0.015;
sol.shadow.radius = 4;
scene.add(sol, sol.target);

const { room, suelos, moviles, cajones } = buildRoom();
scene.add(room);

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
renderer.xr.addEventListener('sessionstart', () => rig.position.copy(INICIO));
renderer.xr.addEventListener('sessionend', vistaPlana);

// Recuerdos: un objeto y su audio.
const listener = new THREE.AudioListener();
camera.add(listener);

interface Recuerdo {
  objeto: THREE.Group;
  sonido: THREE.PositionalAudio;
  padre: THREE.Object3D;
  casa: THREE.Vector3;
  giro: number;
}

// "padre" es donde vive el objeto: la habitación o un cajón, para moverse con él.
function crearRecuerdo(objeto: THREE.Group, url: string, padre: THREE.Object3D,
  x: number, y: number, z: number, giro: number): Recuerdo {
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
  if (url) {
    new THREE.AudioLoader().load(url, (buffer) => sonido.setBuffer(buffer), undefined,
      () => { estado.textContent = `No se pudo cargar ${url}`; });
  }
  const r = { objeto, sonido, padre, casa: objeto.position.clone(), giro };
  objeto.userData.recuerdo = r;
  return r;
}

const [cajonBajo, cajonMedio, cajonAlto] = cajones;
const D = ROOM.ancho / 2;
const zCloset = ROOM.largo / 2 + ROOM.fondoPuerta / 2;
const recuerdos: Recuerdo[] = [
  crearRecuerdo(caballito(), AUDIOS.caballito, room, -D + 0.11, 1.415, 0.15, Math.PI / 2),
  crearRecuerdo(osito(), AUDIOS.osito, room, D - 0.5, 0.518, -0.05, -Math.PI / 2),
  crearRecuerdo(sonajero(), AUDIOS.sonajero, cajonAlto, 0.02, 0, 0.1, 0.5),
  crearRecuerdo(zapatitos(), AUDIOS.zapatitos, cajonMedio, 0.03, 0, -0.12, Math.PI / 2),
  crearRecuerdo(disfrazElfo(), AUDIOS.disfraz, room, D - 0.8, BARRA_CLOSET - 0.49, zCloset, Math.PI + 0.35),
  crearRecuerdo(pelota(), AUDIOS.pelota, room, D - 0.62, 0, zCloset - 0.04, 0),
];

// Ropa de adorno.
function adorno(o: THREE.Object3D, padre: THREE.Object3D, x: number, y: number, z: number, giro = 0) {
  o.position.set(x, y, z);
  o.rotation.y = giro;
  padre.add(o);
}
adorno(ropaDoblada([0xf3ede0, 0xa9c4d6, 0xe9b9b2]), cajonMedio, 0.07, 0, 0.14);
adorno(ropaDoblada([0x4a4f86, 0xf3ede0, 0xb9c8a8, 0xe8d3a0]), cajonBajo, 0.07, 0, -0.16);
adorno(ropaDoblada([0xf6f2ea, 0xf6f2ea, 0xd8dfe6]), cajonBajo, 0.07, 0, 0.14);
adorno(prenda(0x4d4b8c, 0x3a3870), room, D - 0.5, BARRA_CLOSET - 0.43, zCloset, Math.PI + 0.35);
adorno(prenda(0xf4efe4, 0xe6dcc8), room, D - 0.22, BARRA_CLOSET - 0.43, zCloset, Math.PI + 0.35);
adorno(ropaDoblada([0xd6cec0, 0xc3cfd8, 0xf3ede0]), room, D - 0.3, REPISA_CLOSET + 0.011, zCloset, 0.1);

const cuadros = CUADROS.map((datos) => crearCuadro(datos, (texto) => { estado.textContent = texto; }));
for (const c of cuadros) scene.add(c.grupo);

const album = crearAlbum((texto) => { estado.textContent = texto; });
scene.add(album.grupo);

function detenerSonidos() {
  for (const r of recuerdos) if (r.sonido.isPlaying) r.sonido.stop();
}

function reproducir(r: Recuerdo) {
  void listener.context.resume();
  detenerSonidos();
  for (const c of cuadros) c.pausar();
  if (r.sonido.buffer) r.sonido.play();
  estado.textContent = r.sonido.buffer ? '' : 'Este recuerdo todavía no tiene audio';
}

const raycaster = new THREE.Raycaster();

const musica = crearMusica(listener, (texto) => { estado.textContent = texto; });
adorno(musica.caja, room, -D + 0.11, 1.415, -0.08, Math.PI / 2 - 0.2);
window.addEventListener('pointerdown', musica.permitir, { once: true });
window.addEventListener('keydown', musica.permitir, { once: true });
renderer.xr.addEventListener('sessionstart', musica.permitir);

const PUNTEO = [room, album.grupo, ...cuadros.map((c) => c.grupo), ...recuerdos.map((r) => r.objeto)];

album.grupo.userData.accion = (punto: THREE.Vector3) => album.tocar(punto);
for (const cuadro of cuadros) {
  cuadro.grupo.userData.accion = () => {
    if (!cuadro.alternar()) return;
    detenerSonidos();
    for (const c of cuadros) if (c !== cuadro) c.pausar();
  };
}

// Lo primero que toca el rayo manda: un cajón cerrado tapa lo que guarda.
function apuntar(): { recuerdo?: Recuerdo; accion?: () => void; piso?: THREE.Vector3 } {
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

function soltar(control: THREE.Object3D) {
  const r = enMano.get(control);
  if (!r) return;
  enMano.delete(control);
  if (r.sonido.isPlaying) r.sonido.stop();
  r.padre.add(r.objeto);
  r.objeto.position.copy(r.casa);
  r.objeto.rotation.set(0, r.giro, 0);
  r.objeto.children[0].castShadow = true;
  renderer.shadowMap.needsUpdate = true;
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
  control.addEventListener('selectend', () => soltar(control));
  control.addEventListener('disconnected', () => soltar(control));
}

// Giro de 30 grados con el joystick.
let joystickLibre = true;
function girarConJoystick() {
  let x = 0;
  for (const s of renderer.xr.getSession()?.inputSources ?? []) {
    const eje = s.gamepad?.axes[2] ?? 0;
    if (Math.abs(eje) > Math.abs(x)) x = eje;
  }
  if (Math.abs(x) < 0.3) joystickLibre = true;
  if (!joystickLibre || Math.abs(x) < 0.7) return;
  joystickLibre = false;
  const angulo = -Math.sign(x) * (Math.PI / 6);
  const cabeza = camera.getWorldPosition(new THREE.Vector3());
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
canvas.addEventListener('pointerdown', (e) => { recorrido = 0; canvas.setPointerCapture(e.pointerId); });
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
  const mx = ROOM.ancho / 2 - 0.15;
  const mz = ROOM.largo / 2 - 0.15;
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -mx, mx);
  // Al hueco de la puerta solo se entra de frente, no a través de la pared.
  const bordeHueco = -ROOM.ancho / 2 + HUECO_PUERTA - 0.15;
  if (camera.position.z > mz + 0.01 && xAntes <= bordeHueco) camera.position.x = Math.min(camera.position.x, bordeHueco);
  const enHueco = camera.position.x <= bordeHueco;
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -mz, enHueco ? mz + ROOM.fondoPuerta : mz);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const reloj = new THREE.Timer();
renderer.setAnimationLoop((t) => {
  reloj.update(t);
  const dt = Math.min(reloj.getDelta(), 0.1);
  if (renderer.xr.isPresenting) girarConJoystick();
  else caminar(dt);
  album.actualizar(dt);
  musica.actualizar(dt, recuerdos.some((r) => r.sonido.isPlaying) || cuadros.some((c) => c.reproduciendo()));
  for (const m of moviles) if (m.actualizar(dt)) renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
});
