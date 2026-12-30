import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained HTML file: the game server sends it as is.
export default defineConfig({
  root: 'client', plugins: [viteSingleFile()], build: { outDir: '../dist', emptyOutDir: true },
  server: { proxy: { '/ws': { target: 'ws://localhost:3000', ws: true } } },
});
