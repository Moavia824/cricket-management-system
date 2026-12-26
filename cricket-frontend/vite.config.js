import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  const isE2E = mode === 'e2e';

  const backendTarget = isE2E
    ? 'http://127.0.0.1:8001'
    : 'http://localhost:8000';

  return {
    plugins: [react()],

    server: {
      host: isE2E ? '127.0.0.1' : undefined,

      port: isE2E ? 5174 : 5173,

      strictPort: true,

      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
        },

        ...(isE2E
          ? {
              '/__e2e_backend': {
                target: backendTarget,
                changeOrigin: true,
                rewrite: () => '/',
              },
            }
          : {}),
      },
    },
  };
});