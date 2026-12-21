import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // In development the server's settings may come from .env; in production, from the environment.
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['API_URL', 'SITE_URL', 'APP_URL'] as const) {
    const value = env[key];
    if (value && !process.env[key]) process.env[key] = value;
  }
  return {
    plugins: [tailwindcss(), reactRouter()],
    server: { port: 5174 },
  };
});
