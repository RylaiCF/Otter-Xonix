import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // Phaser adds a large but expected runtime chunk for this desktop-only game.
    chunkSizeWarningLimit: 1400,
  },
});
