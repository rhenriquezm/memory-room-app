# Memory Room: plan del proyecto

Una réplica en realidad virtual de la habitación actual de mi bebé, con recuerdos que se pueden tocar. Para Meta Quest 2, desarrollada en un MacBook M2.

## 1. La experiencia

Te pones el visor y estás en la habitación tal como es hoy (a los 5 meses). Dentro puedes:

- **Tomar recuerdos** (por ejemplo, un peluche) y escuchar el audio asociado a cada uno.
- **Ver un video** en un cuadro.
- **Hojear un álbum** de fotos.

Es de uso personal y privado. Se construye con **WebXR + Three.js** (se ejecuta en el navegador del visor).

## 2. Primera versión

**Incluye**

- La habitación, con sus medidas y muebles principales.
- Teletransporte y giro por pasos.
- Tres recuerdos que se toman con los controles y reproducen audio.
- Un cuadro con un video (reproducir y pausar).
- Un álbum con unas 10 fotos, pasando páginas.

**Queda para después**

- Más recuerdos, videos y álbumes.
- Música ambiental y cambios de luz (día y noche).
- Seguimiento de manos, para tomar objetos sin controles.
- Versiones de la habitación en distintas edades.

## 3. Cómo recrear la habitación

| Parte | Método | Motivo |
|---|---|---|
| Paredes, suelo, puertas, ventanas | Modelar a mano con las medidas reales y usar fotos como texturas | Liviano y fiel en proporciones |
| Muebles grandes (cuna, cómoda) | Modelos simples con fotos, o escaneo | Se ven bien sin gastar rendimiento |
| Peluches y recuerdos | Escanear con el teléfono y exportar como GLB | Se miran de cerca y deben ser reconocibles |

Los escaneos se hacen con una app como Scaniverse o Polycam, y conviene reducirles los polígonos antes de usarlos. Como alternativa está escanear la habitación completa, pero el resultado suele ser pesado y con huecos.

## 4. Material que hay que reunir

Conviene hacerlo pronto, porque la habitación y el bebé cambian rápido.

- [ ] Fotos de cada pared de frente, con buena luz de día
- [ ] Fotos desde las cuatro esquinas, como referencia
- [ ] Medidas: largo, ancho y alto de la habitación, puertas, ventanas y muebles
- [ ] Fotos de cerca de suelo, paredes y telas
- [ ] Escaneos de los peluches y objetos elegidos
- [ ] Audios (balbuceos, risas, canciones, un mensaje para el futuro)
- [ ] Uno o dos videos cortos
- [ ] Fotos para el álbum
- [ ] Una lista que diga qué audio va con cada objeto

Formatos: audio `.m4a` o `.mp3`; video `.mp4` (H.264); fotos `.jpg`; objetos `.glb`.

## 5. Privacidad

Las fotos, videos y audios del bebé **no deben quedar en una dirección pública**.

- El material se guarda en la carpeta `media/`, excluida de Git.
- Si la app se publica en la web, se publica solo el programa. El material se carga una vez desde archivos del visor y queda guardado en él.
- Guardar una copia del material original fuera del visor.

## 6. Herramientas

| Herramienta | Para qué |
|---|---|
| Node.js 24, Vite, TypeScript | Desarrollo |
| Three.js | Gráficos 3D, audio y WebXR |
| adb y Google Chrome | Conectar, probar y depurar en el visor |
| Scaniverse o Polycam (teléfono) | Escanear objetos |
| Blender (más adelante) | Ajustar y aligerar modelos |
| Git | Historial del código |

## 7. Fases

Cada fase termina con algo que se puede comprobar.

### Fase 0: preparar el entorno

- [x] Instalar Node 24
- [x] Instalar adb
- [x] Instalar Three.js, Vite y TypeScript en el proyecto
- [ ] Crear la cuenta de desarrollador en developers.meta.com y verificarla
- [ ] Activar el modo desarrollador desde la app Meta Horizon del teléfono
- [ ] Conectar la Quest 2 por cable y aceptar la depuración USB

**Listo cuando:** `adb devices` muestra el visor como `device`.

### Fase 1: hola mundo en VR

- [x] Mostrar un suelo, un cubo y el botón "Enter VR"
- [ ] Ejecutar `npm run dev` y `adb reverse tcp:5180 tcp:5180`
- [ ] Abrir `http://localhost:5180` en el navegador del visor

**Listo cuando:** ves el cubo en 3D con el visor puesto.

### Fase 2: habitación de prueba

- [x] Habitación con medidas estimadas y muebles como cajas
- [ ] Ajustar a las medidas reales (en `src/config.ts`)
- [ ] Controles visibles, teletransporte y giro por pasos

**Listo cuando:** caminas por la habitación y el tamaño se siente real.

### Fase 3: tomar recuerdos

- [ ] Agarrar y soltar objetos
- [ ] Reproducir el audio al tomarlos
- [ ] Devolver cada objeto a su lugar

**Listo cuando:** tomas un objeto de prueba y suena su audio.

### Fase 4: video y álbum

- [x] Pelota que se lanza y rebota
- [x] Cajones y clóset que se abren, con recuerdos adentro
- [x] Dos cuadros con video sobre la cama
- [x] Álbum que pasa páginas, sobre la cómoda

**Listo cuando:** ves un video y recorres el álbum dentro del visor.

### Fase 5: la habitación real

- [ ] Texturas a partir de las fotos
- [ ] Muebles y peluches definitivos
- [ ] Iluminación parecida a la real

**Listo cuando:** reconoces la habitación al entrar.

Avance: texturas, sombras, muebles redondeados y peluches con pelaje, hechos por código (sin fotos ni escaneos todavía).

### Fase 6: usarla sin el Mac

- [ ] Carga del material desde archivos del visor y guardado local
- [ ] Publicar el programa (sin el material) en un alojamiento con HTTPS

**Listo cuando:** la app funciona con el Mac apagado.

## 8. Riesgos

| Riesgo | Cómo se reduce |
|---|---|
| Poco rendimiento en Quest 2 | Geometría simple, texturas moderadas, sin sombras en tiempo real; objetivo de 72 fps |
| Escaneos pesados o incompletos | Escanear con luz pareja; reducir polígonos; probar con un peluche primero |
| Mareo al moverse | Teletransporte y giro por pasos; el joystick izquierdo camina despacio, para quien lo prefiera |
| La habitación cambia antes de registrarla | Reunir fotos y medidas desde ya |
| Perder los recuerdos | Copia del material original en otro lugar |

## 9. Decisiones pendientes

1. ¿Qué audio corresponde a cada recuerdo?
2. ¿Qué objetos serán los primeros tres recuerdos?
3. ¿Se quiere compartir con familiares que tengan su propio visor?
