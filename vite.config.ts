import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // permite publicar en una subcarpeta
  server: { port: 5180, strictPort: true },
});
