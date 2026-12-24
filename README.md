# Memory Room

Una habitación en realidad virtual para guardar recuerdos familiares. Se recorre con un Meta Quest 2 desde el navegador del visor, y cada objeto guarda algo: un audio, un video o fotos.

Hecha con [Three.js](https://threejs.org), WebXR, TypeScript y Vite. La habitación, los muebles y los peluches se generan por código, sin modelos 3D externos.

## Qué se puede hacer

- Tomar peluches y otros objetos para escuchar su audio.
- Ver videos en los cuadros de la pared.
- Hojear un álbum de fotos.
- Abrir los cajones y el clóset para encontrar más recuerdos.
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
   adb reverse tcp:5180 tcp:5180
   ```

3. En el navegador del visor, abre `http://localhost:5180` y pulsa **ENTER VR**.

WebXR exige HTTPS o `localhost`; `adb reverse` permite usar `localhost` desde el visor. Hay que repetir el comando si se desconecta el cable.

## Controles

| Acción | Visor | Computador |
|---|---|---|
| Tomar un recuerdo y escucharlo | Apuntar y mantener el gatillo | Clic (otro clic lo detiene) |
| Ver un video, pasar página, abrir cajones y clóset | Apuntar y pulsar el gatillo | Clic |
| Moverse | Apuntar al suelo y pulsar el gatillo | WASD o flechas |
| Girar o mirar | Joystick a los lados | Arrastrar con el mouse |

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
| `CUADROS` | Video, portada, tamaño y posición de cada cuadro |
| `ALBUM` | Título y fotos, en orden |
| `ROOM`, `HUECO_PUERTA` | Medidas de la habitación, en metros |
| `ORDENADA` | `false` agrega cajas y otros objetos sueltos |

El sonajero y la música de fondo son sonidos sintéticos incluidos en `public/sonidos/`. La melodía es "Estrellita, ¿dónde estás?", tradicional y de dominio público.

## Estructura

| Archivo | Contenido |
|---|---|
| `src/main.ts` | Escena, controles y recuerdos |
| `src/room.ts` | Habitación, muebles, cajones y clóset |
| `src/peluche.ts` | Peluches con pelaje |
| `src/objetos.ts` | Sonajero, zapatitos, pelota y ropa |
| `src/musica.ts` | Música de fondo y cajita de música |
| `src/album.ts`, `src/cuadro.ts` | Álbum y cuadros con video |
| `src/texturas.ts` | Texturas dibujadas por código |

## Estado

Primera versión, en desarrollo. Por ahora necesita el computador encendido y conectado al visor. Lo que falta está en [PLAN.md](PLAN.md).
