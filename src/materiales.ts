import * as THREE from 'three';
import { seguir } from './carga';
import alfombra from './materiales/alfombra.webp';
import alfombraN from './materiales/alfombra-n.webp';
import arce from './materiales/arce.webp';
import colcha from './materiales/colcha.webp';
import colchaN from './materiales/colcha-n.webp';
import mimbre from './materiales/mimbre.webp';
import mimbreN from './materiales/mimbre-n.webp';
import muroN from './materiales/muro-n.webp';
import paisajeDia from './materiales/paisaje.webp';
import paisajeNoche from './materiales/paisaje-noche.webp';
import piso from './materiales/piso.webp';
import roble from './materiales/roble.webp';
import robleN from './materiales/roble-n.webp';
import telaN from './materiales/tela-n.webp';

// Materiales con texturas escaneadas (ver materiales/ORIGEN.md) y reflejos de la
// propia habitación.

const gestor = new THREE.LoadingManager();
const cargador = new THREE.TextureLoader(gestor);
export const texturasListas = seguir(gestor);

// "metros": cuánto mide un mosaico. Las UV de las piezas están en metros.
function textura(url: string, metros: number, color = false, metrosV = metros) {
  const t = cargador.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metros, 1 / metrosV);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let entorno: THREE.Texture | null = null;
const reflectantes = new Set<THREE.MeshStandardMaterial>();

// La luz ambiente ya viene calculada, así que del entorno solo se usa el reflejo.
function soloReflejo(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>',
      THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', ''));
  };
  m.customProgramCacheKey = () => 'solo-reflejo';
  m.envMap = entorno;
  reflectantes.add(m);
  return m;
}
export const real = (datos: THREE.MeshStandardMaterialParameters) => soloReflejo(new THREE.MeshStandardMaterial(datos));
export const copiar = (m: THREE.MeshStandardMaterial) => soloReflejo(m.clone());

export function ponerEntorno(t: THREE.Texture) {
  entorno = t;
  for (const m of reflectantes) {
    m.envMap = t;
    m.needsUpdate = true;
  }
}

const relieve = (k: number) => new THREE.Vector2(k, k);
export const MURO = real({ color: 0xeeebe3, roughness: 0.82, normalMap: textura(muroN, 1.6), normalScale: relieve(0.55) });
export const ALFOMBRA = real({
  map: textura(alfombra, 0.62, true), normalMap: textura(alfombraN, 0.62), normalScale: relieve(0.65), roughness: 1, envMapIntensity: 0.4,
});
const VETA = { map: textura(roble, 1.1, true), normalMap: textura(robleN, 1.1), normalScale: relieve(0.8), roughness: 0.46 };
export const MADERA = real(VETA);
// La misma veta, pero a lo largo del eje horizontal.
const acostada = textura(roble, 1.1, true);
acostada.rotation = Math.PI / 2;
export const MADERA_H = real({ ...VETA, map: acostada, normalMap: null });
export const MADERA_SOMBRA = real({ ...VETA, map: acostada, normalMap: null, color: 0x5e5148, envMapIntensity: 0.2 });
export const NOGAL = real({ ...VETA, color: 0x9a6248 });
export const ARCE = real({ map: textura(arce, 0.8, true), roughness: 0.6 });
export const PISO = real({ map: textura(piso, 1.6, true), roughness: 0.3 });
export const MIMBRE = real({ map: textura(mimbre, 0.2, true), normalMap: textura(mimbreN, 0.2), normalScale: relieve(1.3), roughness: 0.55 });
export const COLCHA = real({ map: textura(colcha, 0.55, true), normalMap: textura(colchaN, 0.55), normalScale: relieve(0.9), roughness: 0.62 });
export const LACA = real({ color: 0xf3f3f1, roughness: 0.34 });
export const METAL = real({ color: 0x8d8982, metalness: 1, roughness: 0.28 });
export const tela = (datos: THREE.MeshStandardMaterialParameters, metros = 0.25) =>
  real({ roughness: 0.95, normalMap: textura(telaN, metros), normalScale: relieve(1.2), ...datos });
// Paisaje de noche y, encima, el de día según la hora (ver cielo.ts).
export const HORA = { paisajeDia: { value: 0 }, tinte: { value: new THREE.Color(1, 1, 1) }, arrebol: { value: 0 } };
export const PAISAJE = (() => {
  const [map, dia] = [paisajeNoche, paisajeDia].map((url) => {
    const t = cargador.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapT = THREE.MirroredRepeatWrapping;
    return t;
  });
  const m = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.mapaDia = { value: dia };
    s.uniforms.paisajeDia = HORA.paisajeDia;
    s.uniforms.tinte = HORA.tinte;
    s.uniforms.arrebol = HORA.arrebol;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D mapaDia;\nuniform float paisajeDia;\nuniform vec3 tinte;\nuniform float arrebol;')
      .replace('#include <map_fragment>', `
      // El borde de abajo de la imagen se funde con un trozo de puro pasto, que sigue hacia
      // abajo en espejo. Va inclinado para que no se note la repetición.
      vec2 trozo = vec2( vMapUv.x + vMapUv.y * 0.6, vMapUv.y + 0.13 );
      vec2 uvPasto = vec2( 0.02, 0.03 ) + vec2( 0.24, 0.2 ) * abs( mod( trozo / vec2( 0.24, 0.2 ), 2.0 ) - 1.0 );
      float pasto = 1.0 - smoothstep( 0.0, 0.13, vMapUv.y );
      diffuseColor.rgb *= mix( texture2D( map, vMapUv ).rgb, texture2D( map, uvPasto ).rgb, pasto );
      vec3 deDia = mix( texture2D( mapaDia, vMapUv ).rgb, texture2D( mapaDia, uvPasto ).rgb, pasto );
      diffuseColor.rgb = mix( diffuseColor.rgb, deDia * tinte, paisajeDia );
      // Resplandor del atardecer: solo en el cielo, más fuerte cerca de los cerros.
      float cielo = smoothstep( 0.2, 0.55, deDia.b ) * smoothstep( 0.38, 0.48, vMapUv.y );
      float cerca = exp( - max( vMapUv.y - 0.44, 0.0 ) * 5.0 );
      vec3 brasa = mix( vec3( 0.42, 0.16, 0.26 ), vec3( 1.0, 0.4, 0.12 ), cerca );
      diffuseColor.rgb = mix( diffuseColor.rgb, brasa, cielo * arrebol * ( 0.25 + 0.6 * cerca ) );`);
  };
  return m;
})();
