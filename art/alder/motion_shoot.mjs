// WHO=角色編號（預設阿爾）node motion_shoot.mjs <工作.json> <輸出圖> <glb 資料夾>。工作：{ cols, cells: [[模型, 動作, 時間 0～1, 角度, 選項, 標題]…] }
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { chromium } from '@playwright/test'; import { createServer } from 'vite';
const [, , job, out, dir] = process.argv, j = JSON.parse(fs.readFileSync(job, 'utf8')); const tmp = fs.mkdtempSync('/tmp/motion-');
export async function open(query = '') {
  const s = await createServer({ root: new URL('../../', import.meta.url).pathname, logLevel: 'error', server: { port: 5198, hmr: false, watch: null }, plugins: [{ name: 'glb', configureServer: (v) => { v.middlewares.use('/art_preview/', (q, r) => { r.setHeader('Content-Type', 'model/gltf-binary'); r.end(fs.readFileSync(path.join(dir, path.basename(q.url.split('?')[0])))); }); } }] }); await s.listen();
  const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => { console.log('Error', e.message); }); p.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && console.log('Error', m.text().slice(0, 600)));
  await p.goto(`http://127.0.0.1:5198/art/alder/motion.html?${query}&who=${process.env.WHO ?? ''}`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); return p;
}
const p = await open(); if (!j.cells) console.log(JSON.stringify(await p.evaluate(() => window.info())));
for (const [i, c] of (j.cells ?? []).entries()) fs.writeFileSync(`${tmp}/${i}.png`, Buffer.from((await p.evaluate((a) => window.shot(...a), c.slice(0, 5))).split(',')[1], 'base64'));
if (j.cells) { fs.writeFileSync(`${tmp}/t.json`, JSON.stringify(j)); execFileSync('python3', [new URL('motion_sheet.py', import.meta.url).pathname, tmp, out]); }
process.exit(0);
