import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');
  const devApiProxy = env.VITE_DEV_API_PROXY?.trim();

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@shared': path.resolve(__dirname, '../shared'),
      },
    },
    server: {
      port: 5173,
      fs: {
        allow: ['..'],
      },
      proxy: devApiProxy
        ? {
            '/api': {
              target: devApiProxy,
              changeOrigin: true,
            },
          }
        : undefined,
    },
  };
});
