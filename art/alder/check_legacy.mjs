// 舊角色畫面比對：node check_legacy.mjs [基準版本=origin/main]。同一個頁面，只把 toonMaterials.js 換成基準版本的內容，逐像素相減
import { execSync } from 'node:child_process'; import fs from 'node:fs'; import { chromium } from '@playwright/test'; import { createServer } from 'vite';
const root = new URL('../../', import.meta.url).pathname, ref = process.argv[2] ?? 'origin/main', file = 'src/models/toonMaterials.js', now = fs.readFileSync(root + file, 'utf8');
const base = execSync(`git show ${ref}:${file}`, { cwd: root, encoding: 'utf8' });
const broken = now.replace('[0.62, [186, 184, 206]]', '[0.62, [187, 184, 206]]'); if (broken === now) throw new Error('對照組沒有改到內容');
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function run(code, port, only) {
  const s = await createServer({ root, logLevel: 'error', cacheDir: `/tmp/vite-${port}`, server: { port, hmr: false, watch: null }, plugins: [{ name: 'swap', enforce: 'pre', load: (id) => (id.split('?')[0].endsWith(file) ? code : null) }] }); await s.listen();
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('Error', e.message)); await p.goto(`http://127.0.0.1:${port}/art/alder/legacy.html`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); const names = await p.evaluate(() => window.names), out = [];
  for (let i = 0; i < names.length; i++) if (!only || only.includes(i)) for (const f of [0, 0.6]) out.push(Buffer.from(await p.evaluate(([i, f]) => window.shot(i, f), [i, f]), 'base64'));
  await p.close(); await s.close(); return { names, out };
}
const diff = (A, B) => A.map((x, k) => { let n = 0, max = 0; for (let i = 0; i < x.length; i++) { const d = Math.abs(x[i] - B[k][i]); if (d) { n++; max = Math.max(max, d); } } return [n, max]; });
const A = await run(base, 5201), B = await run(now, 5202), d = diff(A.out, B.out), bad = d.map((v, i) => [A.names[i >> 1], ...v]).filter((v) => v[1]);
const blank = A.out.filter((x) => new Set(x.subarray(0, x.length).filter((_, i) => i % 4 === 0)).size < 12).length;
console.log(bad.length || blank || A.names.length !== 72 ? 'FAIL' : 'PASS', `${A.names.length} 名角色 × 2 張（一般、受擊閃白）與 ${ref} 逐像素比對：不同的畫面 ${bad.length} 張，空白畫面 ${blank} 張`, bad.slice(0, 5));
const C = await run(broken, 5203, [0, 1, 2]), e = diff(A.out.slice(0, 6), C.out); console.log(e.every((v) => v[0]) ? 'PASS' : 'FAIL', '對照組：明暗顏色只改 1/255，比對抓得出來', e.map((v) => v[0]).join('、'), '個數值不同');
await b.close(); process.exit(0);
