# Memory Room

Una habitación en realidad virtual para guardar recuerdos familiares. Se recorre con un Meta Quest 2 desde el navegador del visor, y cada objeto guarda algo: un audio, un video o fotos.

Hecha con [Three.js](https://threejs.org), WebXR, TypeScript y Vite. La habitación, los muebles y los peluches se generan por código, sin modelos 3D externos.

## Qué se puede hacer

- Tomar peluches y otros objetos para escuchar su audio.
- Ver videos en los cuadros de la pared.
- Hojear un álbum de fotos.
- Lanzar la pelota, que rebota y se queda donde caiga.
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
   npm run visor
   ```

3. Si no se abre sola en el visor, entra a `http://localhost:5180`. Pulsa **ENTER VR**.

WebXR exige HTTPS o `localhost`; el comando usa `adb reverse` para que `localhost` funcione en el visor. Para seguir sin cable, en la misma red: `npm run visor -- wifi`.

## Controles

| Acción | Visor | Computador |
|---|---|---|
| Tomar un recuerdo y escucharlo | Apuntar y mantener el gatillo | Clic (otro clic lo detiene) |
| Ver un video, pasar página, abrir cajones y clóset | Apuntar y pulsar el gatillo | Clic |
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
| `CUADROS` | Video, portada, tamaño y posición de cada cuadro |
| `ALBUM` | Título y fotos, en orden |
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
| `src/icono.ts` | Nota musical sobre los recuerdos con audio |
| `src/fusionar.ts` | Une piezas fijas para que el visor dibuje menos |
| `src/album.ts`, `src/cuadro.ts` | Álbum y cuadros con video |
| `src/materiales.ts` | Madera, alfombra, telas y metal con texturas escaneadas ([origen y licencias](src/materiales/ORIGEN.md)) |
| `src/texturas.ts` | Texturas dibujadas por código |
| `src/luz.ts` | Reparte la luz precalculada en paredes, muebles y peluches |
| `src/luz.json` | Luz precalculada; se regenera con `npm run hornear` si cambian las medidas o los muebles grandes |

## Versiones

El número está en `package.json` y se ve en la esquina inferior derecha. Los cambios de cada versión están en [CHANGELOG.md](CHANGELOG.md).

## Estado

Primera versión, en desarrollo. Lo que falta está en [PLAN.md](PLAN.md).
