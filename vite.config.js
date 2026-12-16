import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained index.html, so the app can be hosted anywhere
// (or opened straight from disk).
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
});
