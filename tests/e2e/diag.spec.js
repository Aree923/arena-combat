import { test, webkit } from '@playwright/test';
test.describe.configure({ timeout: 400_000 });
const results = [];
for (const variant of [process.env.VARIANT]) for (const n of [1, 2, 3, 4, 5]) test(`${variant} ${n}`, async () => {
  const b = await webkit.launch({ args: [], executablePath: undefined });
  const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  let crashed = false; page.on('crash', () => { crashed = true; }); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  let note = '';
  try {
    await page.goto('/?debug&server=ws://127.0.0.1:8788/ws');
    await page.waitForFunction(() => window.__arena?.account.status === 'ready', null, { timeout: 90_000 });
    if (variant === 'uploadOnly') {
      await page.evaluate(async () => { for (let i = 0; i < 30; i++) { const u = new Uint8Array(1200).map(() => Math.random() * 256); await window.__arena.account.request('POST', '/trials/00000000-0000-0000-0000-000000000000?from=0', u).catch(() => {}); } });
      note = 'done';
    } else {
      await page.evaluate((v) => { const g = window.__arena; g.scene.adaptive = false; g.scene.ratio = 0.3; g.scene.resize(); if (v === 'noUpload') { const r = g.account.request.bind(g.account); g.account.request = (m, p, body) => (body instanceof Uint8Array ? new Promise(() => {}) : r(m, p, body)); } if (v === 'base64Upload') { const r = g.account.request.bind(g.account); g.account.request = (m, p, body) => (body instanceof Uint8Array ? r(m, p, { x: btoa(String.fromCharCode(...body.slice(0, 1000))) }).catch(() => new Promise(() => {})) : r(m, p, body)); } }, variant);
      await page.getByRole('button', { name: 'PVE 試煉' }).click();
      await page.locator('.region[data-element="wind"]').click();
      await page.getByRole('button', { name: '開始挑戰' }).click();
      await page.waitForFunction(() => window.__arena.state.current === 'BATTLE', null, { timeout: 90_000 });
      await page.evaluate((v) => { const g = window.__arena; const { AIController, DIFFICULTY } = window.__arenaTools; if (v !== 'fullRender') g.scene.render = () => {}; const strip = (key) => { const old = Element.prototype.animate; Element.prototype.animate = function (f, o) { return old.call(this, f.map((k) => { const c = { ...k }; delete c[key]; return c; }), o); }; }; const css = (t) => { const st = document.createElement('style'); st.textContent = t; document.head.append(st); }; if (v.startsWith('noFilter')) strip('filter'); if (v.startsWith('noShadow')) strip('boxShadow'); if (v.startsWith('noTransition')) css('.meter i,.hud::before,.act-face,.act-name,.vitals,.plate{transition:none!important}'); if (v.startsWith('noInfinite')) css('.vitals.low .vitals-frame::after,.plate.low .meter.hp,.act-ultimate.ready::before{animation:none!important}'); if (v === 'viewsOff') g.session.updateViews = () => {}; const { player, enemy } = g.session.simulation; const ai = new AIController({ character: player, target: enemy, profile: { ...DIFFICULTY.hard, heavyChance: 0 }, hazards: g.session.simulation.combat.hazards }); const t = g.trials.current; const think = t.step.bind(t); t.step = (_, yaw) => { let now = { x: 0, y: 0, p: new Set() }; if (g.session.simulation.hitStop <= 0 && !g.session.simulation.outcome) { ai.update(1 / 60); const c = { ...player.command }; const a = Math.atan2(enemy.position.x - player.position.x, enemy.position.z - player.position.z); now = { x: c.moveZ * Math.sin(a) - c.moveX * Math.cos(a), y: c.moveX * Math.sin(a) + c.moveZ * Math.cos(a), p: new Set(['attack', 'dodge', 'skill1', 'skill2', 'ultimate'].filter((k) => c[k])) }; } think({ axis: () => now, consume: (k) => now.p.delete(k), isHeld: () => false }, yaw); }; }, variant);
      for (let i = 0; i < 70 && !crashed; i++) { await page.waitForTimeout(1000); const s = await page.evaluate(() => [window.__arena.state.current, window.__arena.trials.current?.recorder.steps, window.__arena.trials.current?.status]); note = s.join(' '); if (s[0] !== 'BATTLE') break; }
    }
  } catch (e) { note += ` | ${e.message.split('\n')[0]}`; }
  results.push(`${variant} ${n}: crashed=${crashed} ${note} ${errors.join(';')}`);
  await b.close().catch(() => {});
});
test('報告', () => { throw new Error(`\n${results.join('\n')}`); });
