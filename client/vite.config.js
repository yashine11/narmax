import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';

export default defineConfig({
  plugins: [
    react(),
    legacy({
      targets: [
        'chrome >= 38',
        'android >= 4.4',
        'firefox >= 45',
        'edge >= 12',
        'safari >= 9',
        'ie >= 11',
      ],
      modernPolyfills: true,
      additionalLegacyPolyfills: ['regenerator-runtime/runtime'],
      additionalModernPolyfills: ['regenerator-runtime/runtime'],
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
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-dom') || id.includes('react-router-dom') || id.includes('/react/')) {
              return 'react-vendor';
            }
            if (id.includes('axios') || id.includes('react-hot-toast') || id.includes('react-helmet-async')) {
              return 'ui-vendor';
            }
            if (id.includes('hls.js')) {
              return 'hls-vendor';
            }
          }
          return undefined;
        },
      },
    },
  },
});

