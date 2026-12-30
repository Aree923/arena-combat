// node art/remaster/shoot.mjs <old|new> <輸出.png> <視角,視角…> [額外參數]
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const [model, out, views, extra = ''] = process.argv.slice(2);
const root = new URL('../../', import.meta.url).pathname;
const server = await createServer({ root, logLevel: 'error', server: { port: 5199, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const list = views.split(',');
const page = await browser.newPage({ viewport: { width: 700, height: 1000 } });
page.on('pageerror', (e) => console.log('頁面錯誤', e.message));
page.on('console', (m) => m.type() === 'error' && !/ERR_|404/.test(m.text()) && console.log(m.text().slice(0, 600)));
await page.goto(`http://127.0.0.1:5199/art/remaster/view.html?model=${model}&ratio=1&${extra}`);
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
const shots = [];
for (const v of list) { console.log(v, await page.evaluate((n) => window.shot(n), v)); shots.push(await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))); }
const url = await page.evaluate(async (all) => {
  const images = await Promise.all(all.map(async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; }));
  const c = document.createElement('canvas'); c.width = images.reduce((s, i) => s + i.width, 0); c.height = images[0].height;
  let x = 0; for (const i of images) { c.getContext('2d').drawImage(i, x, 0); x += i.width; }
  return c.toDataURL('image/png');
}, shots);
(await import('node:fs')).writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close(); await server.close(); process.exit(0);
