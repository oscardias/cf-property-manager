import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Paths are relative to the repo root (npm scripts run from there).
export default defineConfig({
  root: 'web',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    // `npm run dev:web` gives hot reload; API calls go to `wrangler dev` on :8787.
    proxy: { '/api': 'http://localhost:8787' },
  },
});
