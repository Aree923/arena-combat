/**
 * 開戰倒數截圖：練習、試煉、真人對戰（電腦對手機），並記錄真人對戰雙方每個數字出現的時間差。
 * 先啟動 vite preview（4173）與兩個對戰伺服器（8787、8788 有資料庫）。用法：node tools/countdownShots.mjs <輸出資料夾>
 */
import { chromium } from '@playwright/test';

const out = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const PC = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const open = async (kind, port, ratio) => {
  const context = await browser.newContext(kind);
  await context.addInitScript((r) => {
    try { localStorage.setItem('arena-combat.fullscreen', 'off'); } catch { /* 空白頁 */ }
    const t = setInterval(() => {
      const g = window.__arena; if (!g?.scene || !g.countdown) return; clearInterval(t);
      g.scene.adaptive = false; g.scene.ratio = r; g.scene.resize();
      const { onCount, onGo } = g.countdown; window.__log = [];
      g.countdown.onCount = (n) => { onCount(n); if (n) window.__log.push([n, Date.now()]); if (n === window.__freeze) setTimeout(() => { g.loop.stop(); document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 400; }); window.__frozen = true; }, 250); };
      g.countdown.onGo = () => { onGo(); window.__log.push(['go', Date.now()]); };
    }, 10);
  }, ratio);
  const page = await context.newPage();
  page.phone = kind === PHONE;
  page.setDefaultTimeout(25_000);
  page.on('pageerror', (e) => console.log('頁面錯誤', e.message));
  await page.goto(`http://127.0.0.1:4173/?debug&server=ws://127.0.0.1:${port}/ws`);
  await page.waitForFunction(() => window.__log && window.__arena?.session);
  return page;
};
const press = (p, name) => { const b = p.getByRole('button', { name, exact: true }).filter({ visible: true }); return p.phone ? b.tap() : b.click(); };
const freeze = (p, n) => p.evaluate((v) => { window.__freeze = v; }, n);
const shot = async (p, name) => { await p.waitForFunction(() => window.__frozen); await p.screenshot({ path: `${out}/${name}.png`, timeout: 60_000 }); };
const only = process.argv[3] ?? 'solo,trial,sync,online';

if (only.includes('solo')) for (const [kind, name] of [[PC, 'solo_pc'], [PHONE, 'solo_phone']]) {
  const p = await open(kind, 8787, 1);
  await press(p, 'AI 練習');
  await freeze(p, 3); await press(p, '開始對戰'); await shot(p, name); await p.context().close();
}
if (only.includes('trial')) for (const [kind, name] of [[PC, 'trial_pc'], [PHONE, 'trial_phone']]) {
  const p = await open(kind, 8788, 1);
  await p.waitForFunction(() => window.__arena.account.status === 'ready');
  await press(p, 'PVE 試煉');
  for (const s of ['.region[data-element="fire"]', '.trials .card[data-id="fire_axe_male"]']) { const l = p.locator(s).filter({ visible: true }); await (p.phone ? l.tap() : l.click()); }
  await freeze(p, 2); await press(p, '開始挑戰'); await shot(p, name); await p.context().close();
}
if (/online|sync/.test(only)) {
  const pair = async (ratio) => {
    const a = await open(PC, 8787, ratio), b = await open(PHONE, 8787, ratio);
    for (const [p, n] of [[a, '電腦'], [b, '手機']]) { await press(p, '真人 1V1'); await p.locator('#player-name').fill(n); }
    await press(a, '建立私人房間');
    await a.waitForFunction(() => /^[A-Z2-9]{5}$/.test(document.querySelector('.room-code')?.textContent));
    await b.getByPlaceholder('房間代碼').fill(await a.locator('.room-code').textContent()); await press(b, '加入');
    await a.waitForFunction(() => document.querySelectorAll('.seats li').length === 2);
    await a.locator('#character').selectOption('fire_sword_male'); await b.locator('#character').selectOption('water_bow_female');
    return [a, b];
  };
  if (only.includes('sync')) {
  const [a, b] = await pair(0.3);
  await press(a, '準備'); await press(b, '準備');
  for (const p of [a, b]) await p.waitForFunction(() => window.__log.some(([n]) => n === 'go'));
  const logs = await Promise.all([a, b].map((p) => p.evaluate(() => window.__log)));
  console.log('電腦', JSON.stringify(logs[0]), '手機', JSON.stringify(logs[1]));
  console.log('雙方時間差（毫秒）', logs[0].map(([n, t], i) => `${n}: ${logs[1][i][1] - t}`).join('，'));
  console.log('每個數字間隔（毫秒）', logs[0].slice(1).map(([, t], i) => t - logs[0][i][1]).join('，'));
  await Promise.all([a, b].map((p) => p.context().close()));
  }
  if (only.includes('online')) {
  const [c, d] = await pair(0.6);
  await Promise.all([freeze(c, 1), freeze(d, 1)]); await press(c, '準備'); await press(d, '準備');
  await shot(c, 'online_pc'); await shot(d, 'online_phone');
  }
}
await browser.close();
