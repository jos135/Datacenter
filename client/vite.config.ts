import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained HTML file: easy to serve from the game server or share.
export default defineConfig({ plugins: [viteSingleFile()] });
