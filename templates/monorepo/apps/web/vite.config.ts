import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** Where the API runs in development; the app calls it as `/api` on its own origin. */
const api = process.env.API_ORIGIN ?? 'http://localhost:3000';

/**
 * The path the app is served under: `/` on a domain of its own, or `/admin/` beside the public site
 * on one domain (VITE_BASE when building). Its files and its router both start there.
 */
const base = (process.env.VITE_BASE || '/').replace(/\/{2,}/g, '/');

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, proxy: { '/api': api } },
  preview: { port: 4173, proxy: { '/api': api } },
});
