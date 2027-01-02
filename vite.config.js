import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { simulationHash } from './server/simHash.js';

const GAME = `127.0.0.1:${process.env.GAME_PORT ?? 8787}`;
// 模型的內容指紋：放在網址後面，玩家只下載一次，換了模型才會重新下載
const artVersion = ['alder', 'lise', 'ethan', 'amy', 'dorn', 'leia', 'phil', 'nata', 'elsa', 'kyle', 'alice'].reduce((h, name) => h.update(readFileSync(new URL(`./public/models/${name}.glb`, import.meta.url))), createHash('sha256')).digest('hex').slice(0, 10);
const proxy = { '/api': `http://${GAME}`, '/ws': { target: `ws://${GAME}`, ws: true } };

export default defineConfig({
  // 相對路徑：dist 可放在任何子目錄下
  base: './',
  // 網頁與對戰伺服器的戰鬥程式必須相同，連線時會比對
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url))).version), __SIM_HASH__: JSON.stringify(simulationHash()), __ART_VERSION__: JSON.stringify(artVersion) },
  // 開發與預覽時，把連線轉給本機的遊戲伺服器（npm run server）
  server: { host: '127.0.0.1', port: 5173, proxy },
  preview: { host: '127.0.0.1', port: 4173, proxy },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  test: { include: ['tests/**/*.test.js'], environment: 'node', testTimeout: 20_000 },
});
