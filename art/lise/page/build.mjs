// node art/lise/page/build.mjs <輸出資料夾>（先跑過 lise.py，模型取自 out/lise）
import fs from 'node:fs'; import { build } from 'vite';
const here = new URL('./', import.meta.url).pathname, out = process.argv[2], src = new URL('../../../out/lise/', import.meta.url).pathname;
await build({ configFile: false, root: here, base: './', logLevel: 'warn', build: { outDir: out, emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2000 } });
fs.mkdirSync(`${out}/models`, { recursive: true }); fs.copyFileSync(`${src}lise_mask.png`, `${out}/models/lise_mask.png`);
for (const [to, from] of [['lise', 'blockout'], ['dagger', 'sword']]) { const t = fs.readFileSync(`${src}${from}.glb`).toString('base64'), rows = []; for (let i = 0; i < t.length; i += 60000) rows.push(JSON.stringify({ data: t.slice(i, i + 60000) })); fs.writeFileSync(`${out}/models/${to}.json`, `[\n${rows.join(',\n')}\n]`); }
