import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true,
    fs: { allow: ['..'] },   // para importar ../compartido
  },
  build: {
    chunkSizeWarningLimit: 2000,   // Phaser pesa ~1.5 MB
  },
});
