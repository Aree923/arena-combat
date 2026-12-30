import fs from 'node:fs'; import { chromium } from '@playwright/test'; import { createServer } from 'vite';
const server = await createServer({ root: new URL('../../', import.meta.url).pathname, logLevel: 'error', server: { port: 5198, hmr: false, watch: null } }); await server.listen();
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const j of jobs) { const p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`http://127.0.0.1:5198/art/remaster/sheet.html?w=${j.w}&h=${j.h}&${j.q}`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  for (const [name, ...v] of j.views) fs.writeFileSync(`/tmp/plan/${name}.png`, Buffer.from((await p.evaluate((a) => window.view(...a), v)).split(',')[1], 'base64'));
  if (j.info) fs.writeFileSync('/tmp/plan/bones.json', JSON.stringify(await p.evaluate(() => window.info()))); await p.close(); }
process.exit(0);
