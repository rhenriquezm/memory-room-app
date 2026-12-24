import { defineConfig } from 'vite';
import paquete from './package.json' with { type: 'json' };

process.env.VITE_VERSION = paquete.version; // index.html la muestra en la esquina

export default defineConfig({
  base: './', // permite publicar en una subcarpeta
  server: { port: 5180, strictPort: true },
});
