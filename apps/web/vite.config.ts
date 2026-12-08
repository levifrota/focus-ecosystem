import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  envDir: '../..',
  plugins: [vue(), tailwindcss()],
  test: { environment: 'jsdom', exclude: ['e2e/**', 'node_modules/**'] },
});
