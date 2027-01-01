import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { contentPolicyPlugin } from './content-policy.ts';

/** Where the API runs in development; the app calls it as `/api` on its own origin. */
const api = process.env.API_ORIGIN ?? 'http://localhost:3000';

/** What the API answers on this origin, as the proxy in production sends it there. */
const proxy = {
  '/api': api,
  // rawasi:feature connections
  // Where an outside program (Claude, ChatGPT…) reads how to sign in.
  '/.well-known/oauth-': api,
  // rawasi:end connections
};

/**
 * The path the app is served under: `/` on a domain of its own, or `/admin/` beside the public site
 * on one domain (VITE_BASE when building). Its files and its router both start there.
 */
const base = (process.env.VITE_BASE || '/').replace(/\/{2,}/g, '/');

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), contentPolicyPlugin()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});
