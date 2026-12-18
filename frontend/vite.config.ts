import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api and /health are proxied to the backend so the browser never
// makes a cross-origin call (no CORS setup needed locally).
// Override the target with VITE_API_PROXY=http://host:port in .env.local.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_API_PROXY || 'http://localhost:4000';
  // The proxy makes calls same-origin, so drop the browser's Origin header —
  // otherwise the backend's CORS allow-list rejects e.g. 127.0.0.1 or a LAN IP.
  const proxy = Object.fromEntries(['/api', '/health'].map((path) => [path, {
    target,
    changeOrigin: true,
    configure: (p: { on: (ev: 'proxyReq', cb: (req: { removeHeader: (h: string) => void }) => void) => void }) =>
      p.on('proxyReq', (req) => req.removeHeader('origin')),
  }]));
  return {
    plugins: [react()],
    server: { port: 5173, host: true, proxy },
    preview: { port: 4173, host: true, proxy },
    build: {
      chunkSizeWarningLimit: 1200,
    },
  };
});
