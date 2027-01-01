/**
 * 登場演出的連續圖：每名角色一列。先啟動 vite preview（4173）。
 * 用法：node tools/entranceSheet.mjs <輸出資料夾> [角色id,…] [每格秒數] [寬x高]；輸出 <角色>_<格>.png
 */
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const [out, who = 'fire_sword_male,wind_daggers_female,thunder_bow_male,water_pistol_female', step = '0.15', size = '300x340'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.log('頁面錯誤', e.message));
await page.addInitScript((r) => localStorage.setItem('arena-combat.backdrop', r), process.env.BACKDROP ?? '0');
await page.goto('http://127.0.0.1:4173/?debug');
await page.waitForFunction(() => window.__arena?.session && window.__arena.state.is('MENU'));
await page.evaluate(() => { const g = window.__arena; g.loop.stop(); g.scene.adaptive = false; g.scene.ratio = 1; g.scene.resize(); document.getElementById('ui').style.visibility = 'hidden'; g.openSelect(); });
for (const id of who.split(',')) {
  const frames = await page.evaluate(({ id, step }) => {
    const g = window.__arena, [element, weapon, gender] = id.split('_');
    const radio = document.querySelector('#character'); radio.value = `${element}_${weapon}_${gender}`; radio.dispatchEvent(new Event('change', { bubbles: true }));
    const shots = [], n = Math.round(step * 60);
    for (let i = 0; i <= Math.ceil(2.1 / step) * n; i++) {
      const paint = g.scene.render; if (i % n) g.scene.render = () => {};
      g.loop.onFrame(i ? 1 / 60 : 0); g.scene.render = paint;
      if (i % n === 0) shots.push(g.scene.canvas.toDataURL('image/jpeg', 0.9));
    }
    return shots;
  }, { id, step: Number(step) });
  frames.forEach((f, i) => fs.writeFileSync(`${out}/${id}_${String(i).padStart(3, '0')}.jpg`, Buffer.from(f.split(',')[1], 'base64')));
}
await browser.close();
