import { defineConfig } from 'vite';
import { simulationHash } from './server/simHash.js';

const GAME = `127.0.0.1:${process.env.GAME_PORT ?? 8787}`;
const proxy = { '/api': `http://${GAME}`, '/ws': { target: `ws://${GAME}`, ws: true } };

export default defineConfig({
  // 相對路徑：dist 可放在任何子目錄下
  base: './',
  // 網頁與對戰伺服器的戰鬥程式必須相同，連線時會比對
  define: { __SIM_HASH__: JSON.stringify(simulationHash()) },
  // 開發與預覽時，把連線轉給本機的遊戲伺服器（npm run server）
  server: { host: '127.0.0.1', port: 5173, proxy },
  preview: { host: '127.0.0.1', port: 4173, proxy },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  test: { include: ['tests/**/*.test.js'], environment: 'node', testTimeout: 20_000 },
});
