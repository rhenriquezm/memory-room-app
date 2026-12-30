// Arma publicar/memory-room.zip, listo para subir al hosting: la app compilada
// y solo los archivos de media/ que usa src/config.ts, con las fotos sin metadatos.
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { ALBUM, AUDIOS, MARCOS, VIDEOS } from '../src/config.ts';

const raiz = resolve(import.meta.dirname, '..');
const nodo = (...args) => execFileSync(process.execPath, args, { cwd: raiz, stdio: 'inherit' });
nodo('node_modules/typescript/bin/tsc', '--noEmit');
nodo('node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error');

const salida = join(raiz, 'publicar');
const carpeta = join(salida, 'memory-room');
const zip = join(salida, 'memory-room.zip');
rmSync(carpeta, { recursive: true, force: true });
rmSync(zip, { force: true });
cpSync(join(raiz, 'dist'), carpeta, { recursive: true });

const usados = [...Object.values(AUDIOS), ...VIDEOS.flatMap((c) => [c.video, c.portada]), ...ALBUM.fotos, ...MARCOS.map((m) => m.foto)]
  .filter((r) => r.startsWith('/media/'));
const tmp = mkdtempSync(join(tmpdir(), 'memory-room-'));
let faltan = 0;
for (const r of new Set(usados)) {
  const origen = join(raiz, r);
  const destino = join(carpeta, r);
  if (!existsSync(origen)) {
    console.error(`Falta ${r}`);
    faltan++;
    continue;
  }
  mkdirSync(dirname(destino), { recursive: true });
  const ext = extname(r).toLowerCase();
  if (['.jpg', '.jpeg', '.png'].includes(ext)) {
    // BMP no guarda metadatos: al pasar por ahí se pierden GPS, fecha y teléfono.
    const bmp = join(tmp, 'foto.bmp');
    execFileSync('sips', ['-s', 'format', 'bmp', origen, '--out', bmp], { stdio: 'ignore' });
    const formato = ext === '.png' ? ['-s', 'format', 'png'] : ['-s', 'format', 'jpeg', '-s', 'formatOptions', '90'];
    execFileSync('sips', [...formato, bmp, '--out', destino], { stdio: 'ignore' });
  } else {
    copyFileSync(origen, destino);
  }
  chmodSync(destino, 0o644); // si no, el hosting puede responder 403
}
rmSync(tmp, { recursive: true });
if (faltan) process.exit(1);
execFileSync('zip', ['-qrX', zip, '.', '-x', '*.DS_Store'], { cwd: carpeta });
console.log(`Listo: ${zip}`);
