import { defineConfig } from 'vite';

export default defineConfig({
  // 相對路徑：dist 可放在任何子目錄下
  base: './',
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  test: { include: ['tests/**/*.test.js'], environment: 'node', testTimeout: 20_000 },
});
