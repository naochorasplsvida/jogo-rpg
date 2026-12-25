import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // funciona em qualquer pasta, como no GitHub Pages
  build: { chunkSizeWarningLimit: 2000 }, // a Phaser sozinha passa do limite padrão
});
