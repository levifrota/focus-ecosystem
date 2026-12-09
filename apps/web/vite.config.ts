import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  envDir: '../..',
  plugins: [vue(), tailwindcss()],
  build: {
    // Firebase Auth and Firestore are required at startup, so the firebase chunk cannot shrink further.
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        // The Firebase SDK dominates the bundle; its own chunk caches across app releases.
        codeSplitting: { groups: [{ name: 'firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/ }] },
      },
    },
  },
  test: { environment: 'jsdom', exclude: ['e2e/**', 'node_modules/**'] },
});
