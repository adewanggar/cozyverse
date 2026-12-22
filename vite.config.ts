import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

/** Content stamp per model, so a phone with yesterday's copy fetches exactly the models that changed. */
const models = Object.fromEntries(['', 'lite/'].flatMap((d) => readdirSync(`public/models/${d}`).filter((f) => f.endsWith('.glb')).map((f) => [d + f.slice(0, -4), createHash('md5').update(readFileSync(`public/models/${d}${f}`)).digest('hex').slice(0, 6)])));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __MODELS__: JSON.stringify(models) },
  server: { port: 5173 },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
