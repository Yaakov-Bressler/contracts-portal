import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Relative base + hash routing: the built app works from any host or path (GitHub Pages, custom domain, etc.)
export default defineConfig({
  base: './',
  plugins: [react(), ...(process.env.SINGLEFILE ? [viteSingleFile()] : [])],
});
