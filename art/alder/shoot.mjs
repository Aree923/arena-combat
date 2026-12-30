// node shoot.mjs <工作.json> <輸出資料夾> <glb>
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from '@playwright/test'; import { createServer } from 'vite';
const [, , jobs, out, glb] = process.argv;
const server = await createServer({ root: new URL('../../', import.meta.url).pathname, logLevel: 'error', server: { port: 5197, hmr: false, watch: null }, plugins: [{ name: 'glb', configureServer: (s) => { s.middlewares.use('/art_preview/', (q, r) => { r.setHeader('Content-Type', /png/.test(q.url) ? 'image/png' : 'model/gltf-binary'); r.end(fs.readFileSync(path.join(path.dirname(glb), path.basename(q.url)))); }); } }] }); await server.listen();
const b = await chromium.launch({ executablePath: process.env.CHROME ?? (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const j of JSON.parse(fs.readFileSync(jobs, 'utf8'))) { const p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`http://127.0.0.1:5197/art/alder/view.html?w=${j.w}&h=${j.h}&${j.q ?? ''}`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  for (const [name, ...v] of j.views) fs.writeFileSync(`${out}/${name}.png`, Buffer.from((await p.evaluate((a) => window.view(...a), v)).split(',')[1], 'base64')); await p.close(); }
process.exit(0);
