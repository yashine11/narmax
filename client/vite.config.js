import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';

export default defineConfig({
  plugins: [
    react(),
    legacy({
      targets: [
        'defaults',
        'chrome >= 49',
        'firefox >= 52',
        'edge >= 15',
        'safari >= 10',
        '> 0.2%',
        'not dead',
      ],
      additionalLegacyPolyfills: ['regenerator-runtime/runtime'],
      renderModernChunks: true,
    }),
  ],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
      '/uploads': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
  build: {
    target: ['es2015', 'chrome49', 'safari10'],
    cssTarget: ['chrome49', 'safari10'],
  },
});

