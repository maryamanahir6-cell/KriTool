import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const config = loadEnv(mode, '.', 'VITE_');
  const backend = config.VITE_DEV_BACKEND_URL || 'http://127.0.0.1:8000';
  const proxy = {
    '/api': { target: backend, changeOrigin: true },
    '/storage': { target: backend, changeOrigin: true },
  };

  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  };
});
