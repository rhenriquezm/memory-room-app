# Memory Room

Una habitación en realidad virtual para guardar recuerdos familiares. Se recorre con un Meta Quest 2 desde el navegador del visor, y cada objeto guarda algo: un audio, un video o fotos.

Hecha con [Three.js](https://threejs.org), WebXR, TypeScript y Vite. La habitación, los muebles y los peluches se generan por código, sin modelos 3D externos.

## Qué se puede hacer

- Tomar peluches y otros objetos para escuchar su audio.
- Ver videos en el televisor y cambiarlos con el control remoto, que está sobre la cama.
- Hojear un álbum de fotos.
- Encender y apagar la luz con el interruptor junto a la puerta.
- Cerrar la cortina para oscurecer la pieza de día, o subirla para ver todo el paisaje. Cada toque pasa a la siguiente posición.
- Ver pasar el día por la ventana: la luz de afuera sigue la hora real de Santiago de Chile.
- Lanzar la pelota, que rebota y se queda donde caiga.
- Abrir los cajones y el clóset para encontrar más recuerdos, y abrir o cerrar la puerta.
- Escuchar música de fondo, que se apaga con el botón o con la cajita de música de la repisa.

## Requisitos

- Node.js 24 (la versión está en `.nvmrc`)
- Un navegador con WebGL para verla en el computador
- Para verla en VR: un Meta Quest 2 con modo desarrollador, un cable USB-C de datos y `adb`

## Instalación

```bash
git clone https://github.com/rhenriquezm/memory-room-app.git
cd memory-room-app
nvm use
npm install
npm run dev
```

Abre http://localhost:5180.

## Verla en el visor

1. Conecta el visor por USB y acepta la depuración.
2. Con `npm run dev` en marcha, ejecuta:

   ```bash
   npm run visor
   ```

3. Si no se abre sola en el visor, entra a `http://localhost:5180`. Pulsa **ENTER VR**.

WebXR exige HTTPS o `localhost`; el comando usa `adb reverse` para que `localhost` funcione en el visor. Para seguir sin cable, en la misma red: `npm run visor -- wifi`.

## Controles

| Acción | Visor | Computador |
|---|---|---|
| Tomar un recuerdo y escucharlo | Apuntar y mantener el gatillo | Clic (otro clic lo detiene) |
| Ver un video, pasar página, abrir cajones, clóset y puerta, mover la cortina | Apuntar y pulsar el gatillo | Clic |
| Usar el control remoto | Tomarlo con el gatillo: A/X siguiente, B/Y anterior, agarre pausa, hundir la palanca apaga. El botón rojo también se puede apuntar con la otra mano | Clic para tomarlo, clic en sus botones (el rojo apaga y enciende) y clic en él para dejarlo |
| Lanzar la pelota | Tomarla y soltar el gatillo al mover la mano | Clic |
| Moverse | Joystick izquierdo, o apuntar al suelo y pulsar el gatillo | WASD o flechas |
| Girar o mirar | Joystick derecho a los lados | Arrastrar con el mouse |
| Ajustar la altura | Joystick derecho arriba o abajo | – |
| Volver al inicio | Mantener el botón Meta del control derecho | Recargar |

## Agregar tus propios recuerdos

Las fotos, audios y videos **no están en este repositorio**: son privados, y Git ignora la carpeta `media/`. Sin ellos la habitación funciona, pero sin sonidos ni imágenes.

Para usar los tuyos, crea la carpeta y escribe las rutas en `src/config.ts`:

```
media/
├── audio/     .m4a o .mp3
├── images/    .jpg o .png
└── videos/    .mp4 (H.264)
```

| Opción de `src/config.ts` | Qué define |
|---|---|
| `AUDIOS` | El audio de cada objeto (vacío = sin audio) |
| `MUSICA` | Archivo y volumen de la música de fondo |
| `LUGAR` | Lugar cuya hora sigue la luz de afuera |
| `TELE` | Tamaño y posición del televisor |
| `VIDEOS` | Video y portada, en orden |
| `ALBUM` | Título y fotos, en orden |
| `MARCOS` | Foto, tamaño y posición de cada marco |
| `ROOM`, `HUECO_PUERTA` | Medidas de la habitación, en metros |
| `ORDENADA` | `false` agrega cajas y otros objetos sueltos |

El sonajero y la música de fondo son sonidos sintéticos incluidos en `public/sonidos/`. La melodía es "Estrellita, ¿dónde estás?", tradicional y de dominio público.

## Publicar en un hosting

La app son archivos estáticos. WebXR necesita HTTPS, y si subes recuerdos privados, la carpeta debe tener contraseña.

- **A mano:** `npm run empaquetar` crea `publicar/memory-room.zip` con la app y los recuerdos que usa, con las fotos sin metadatos (solo en macOS).
- **Automático:** cada cambio en `main` se compila en GitHub Actions y se sube por SFTP. Los recuerdos nunca pasan por GitHub: se suben a mano a `media/` en el hosting, y la publicación no los toca.

Para activar la publicación automática, en **Settings → Secrets and variables → Actions**:

| Nombre | Tipo | Valor |
|---|---|---|
| `FTP_SERVIDOR` | Variable | Servidor del hosting |
| `FTP_CARPETA` | Variable | Carpeta del sitio, por ejemplo `public_html/recuerdos` |
| `FTP_HUELLA` | Variable | Clave pública del servidor (`ssh-keyscan -t ed25519 servidor`) |
| `FTP_USUARIO` | Secret | Usuario |
| `SSH_LLAVE` | Secret | Llave SSH privada solo para publicar (recomendado) |
| `FTP_CLAVE` | Secret | Contraseña, si no se usa llave |

Sin `FTP_SERVIDOR` solo se compila.

## Estructura

| Archivo | Contenido |
|---|---|
| `src/main.ts` | Escena, controles y recuerdos |
| `src/carga.ts` | Pantalla de carga |
| `src/room.ts` | Habitación, muebles, cajones y clóset |
| `src/peluche.ts` | Peluches con pelaje |
| `src/objetos.ts` | Sonajero, zapatitos, pelota y ropa |
| `src/musica.ts` | Música de fondo y cajita de música |
| `src/fisica.ts` | Rebotes de la pelota |
| `src/comoda.ts` | Objetos sobre la cómoda |
| `src/medidas.ts` | Posición de la cómoda y las repisas |
| `src/sonajeo.ts` | Sonajero que suena según cómo se agita |
| `src/persiana.ts` | Cortina roller de franjas |
| `src/chapa.ts` | Sonidos de la puerta, el interruptor y la cortina |
| `src/sombras.ts` | Sombras de contacto de muebles, televisor y objetos |
| `src/icono.ts` | Nota musical sobre los recuerdos con audio |
| `src/fusionar.ts` | Une piezas fijas para que el visor dibuje menos |
| `src/album.ts` | Álbum de fotos |
| `src/tele.ts` | Televisor y control remoto |
| `src/materiales.ts` | Madera, alfombra, telas y metal con texturas escaneadas ([origen y licencias](src/materiales/ORIGEN.md)) |
| `src/texturas.ts` | Texturas dibujadas por código |
| `src/luz.ts` | Reparte la luz precalculada en paredes, muebles y peluches |
| `src/cielo.ts` | Altura del sol y luz de afuera según la hora. Para probar otra: `?hora=20:45` |
| `src/marcos.ts` | Fotos enmarcadas |
| `src/molduras.ts` | Cornisa, guardapolvos y maderas con esquinas a inglete |
| `src/luz.json`, `src/luz-lampara.json`, `src/luz-tele.json` | Luz precalculada de la ventana, la lámpara y el televisor; se regeneran con `npm run hornear` si cambian las medidas o los muebles grandes |

## Versiones

El número está en `package.json` y se ve en la esquina inferior derecha. Los cambios de cada versión están en [CHANGELOG.md](CHANGELOG.md).

## Estado

Primera versión, en desarrollo. Lo que falta está en [PLAN.md](PLAN.md).
