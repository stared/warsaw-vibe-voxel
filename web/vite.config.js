import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { packMap } from './tools/pack.mjs';

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 2000, copyPublicDir: false },
  plugins: [{
    name: 'pack-map',
    apply: 'build',
    writeBundle(options) {
      packMap(resolve('public'), options.dir);
    },
  }],
});
