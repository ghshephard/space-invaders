import { defineConfig } from 'vite';

export default defineConfig({
  base: '/invaders/',
  build: {
    outDir: 'dist/invaders',
    emptyOutDir: true,
  },
});
