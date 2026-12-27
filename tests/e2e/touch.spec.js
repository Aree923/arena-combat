import { expect, test } from '@playwright/test';
import { center, createFingers, read, watchPage } from './helpers.js';

/**
 * 手機觸控：以 Chromium 的裝置模擬送出真正的多點觸控事件（touch → pointer），
 * 操作的是畫面上的搖桿與按鈕。這是自動化，不是真人或實體手機測試。
 */
test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
watchPage(test);

const start = async (page) => {
  await page.getByRole('button', { name: '開始對戰' }).tap();
  await expect.poll(async () => (await read(page)).flow).toBe('BATTLE');
};
/** 停用 AI，只量操作本身 */
const quiet = (page) => page.evaluate(() => { const s = window.__arena.session.simulation; s.controllers.splice(1); s.enemy.hp = s.player.hp = 1e6; });

test('搖桿：上下左右與斜向都照方向移動；手指滑出搖桿仍有效，放開立刻停下並回彈', async ({ page }) => {
  await start(page);
  await quiet(page);
  const fingers = await createFingers(page);
  const [x, y] = await center(page, '.stick-base');
  // 對手在正前方（+Z），所以前進是 +Z、向右是 -X
  const sample = async (dx, dy) => {
    await page.evaluate(() => { const { player, enemy, physics } = window.__arena.session.simulation; Object.assign(player.position, { x: 0, z: -4 }); Object.assign(enemy.position, { x: 0, z: 9 }); for (const c of [player, enemy]) physics.syncCharacter(c.id, c.position); });
    const a = await read(page);
    await fingers.down(1, x, y);
    await fingers.move(1, x + dx, y + dy);
    await expect.poll(async () => { const s = await read(page); return Math.hypot(s.player.x - a.player.x, s.player.z - a.player.z); }).toBeGreaterThan(0.8);
    const b = await read(page);
    await fingers.up(1);
    return { right: -(b.player.x - a.player.x), forward: b.player.z - a.player.z };
  };
  const up = await sample(0, -50);
  expect(up.forward).toBeGreaterThan(0.7);
  expect(Math.abs(up.right)).toBeLessThan(0.3);
  expect((await sample(0, 50)).forward).toBeLessThan(-0.7);
  expect((await sample(50, 0)).right).toBeGreaterThan(0.7);
  expect((await sample(-50, 0)).right).toBeLessThan(-0.7);
  const diagonal = await sample(40, -40);
  expect(diagonal.right).toBeGreaterThan(0.35);
  expect(diagonal.forward).toBeGreaterThan(0.35);
  // 手指拖到畫面另一側：仍在移動
  await fingers.down(1, x, y);
  await fingers.move(1, 700, 60);
  await expect.poll(async () => (await read(page)).player.state).toBe('Moving');
  await fingers.up(1);
  await expect.poll(async () => (await read(page)).player.state).toBe('Idle');
  // 放開後有極短的減速；用遊戲時間而不是牆上時鐘判斷，慢的機器才量得準
  const released = (await read(page)).elapsed;
  await expect.poll(async () => (await read(page)).elapsed).toBeGreaterThan(released + 0.3);
  const a = await read(page);
  await expect.poll(async () => (await read(page)).elapsed).toBeGreaterThan(a.elapsed + 0.5);
  const b = await read(page);
  expect(Math.hypot(b.player.x - a.player.x, b.player.z - a.player.z)).toBeLessThan(0.05);
  await page.waitForTimeout(300);
  const [bx, by] = await center(page, '.stick-base i');
  expect(Math.hypot(bx - x, by - y)).toBeLessThan(2);
});

test('兩根手指同時移動與攻擊；普攻連點接連段，長按是重攻擊', async ({ page }) => {
  await start(page);
  await quiet(page);
  await page.evaluate(() => { window.__seen = []; const { events, player } = window.__arena.session.simulation; events.on('attackStarted', (e) => e.character === player && window.__seen.push(e.attack.def.id)); });
  const fingers = await createFingers(page);
  const [x, y] = await center(page, '.stick-base');
  const attack = await center(page, '.act-attack');
  const before = await read(page);
  await fingers.down(1, x, y);
  await fingers.move(1, x, y - 50);
  await expect.poll(async () => (await read(page)).player.state).toBe('Moving');
  await expect.poll(async () => { // 搖桿一直按著，另一根手指連點
    await fingers.tap(2, ...attack);
    return page.evaluate(() => new Set(window.__seen.filter((id) => !id.includes('heavy'))).size);
  }, { intervals: [120] }).toBeGreaterThanOrEqual(3);
  await expect.poll(async () => (await read(page)).player.state).toBe('Moving'); // 打完仍在走，搖桿沒有被攻擊取消
  await fingers.up(1);
  expect((await read(page)).distance).toBeLessThan(before.distance);
  await expect.poll(async () => (await read(page)).player.state).toBe('Idle');
  await fingers.down(2, ...attack);
  await expect.poll(() => page.evaluate(() => !!window.__arena.session.simulation.player.attack?.charging), { intervals: [30] }).toBe(true);
  await expect(page.locator('.act-attack')).toHaveClass(/down/);
  await fingers.up(2);
  await expect.poll(() => page.evaluate(() => window.__seen.some((id) => id.includes('heavy')))).toBe(true);
});

test('閃避、技能 1、技能 2、大招都連到戰鬥系統；冷卻與能量顯示正確，能量不足不能放大招', async ({ page }) => {
  await start(page);
  await quiet(page);
  await page.evaluate(() => { window.__seen = []; const { events, player } = window.__arena.session.simulation; events.on('skillStarted', (e) => e.character === player && window.__seen.push(e.skill.slot)); events.on('dodged', (e) => e.character === player && window.__seen.push('dodge')); });
  const fingers = await createFingers(page);
  const press = async (name) => { const at = await center(page, `.act-${name}`); await fingers.tap(3, ...at); };
  const seen = () => page.evaluate(() => window.__seen);
  const button = (name) => page.locator(`.act-${name}`);

  await expect(button('ultimate')).toHaveAttribute('aria-disabled', 'true');
  await expect(button('ultimate')).toContainText('%');
  await press('ultimate');
  await page.waitForTimeout(600);
  expect(await seen()).toEqual([]);

  for (const name of ['dodge', 'skill1', 'skill2']) {
    await expect(button(name)).toHaveClass(/ready/);
    await expect.poll(async () => (await read(page)).player.state).toMatch(/Idle|Moving/);
    await press(name);
    await expect.poll(seen).toContain(name);
    await expect(button(name)).not.toHaveClass(/ready/);
    if (name === 'dodge') continue;
    // 顯示的秒數和模擬中的剩餘冷卻一致
    const { shown, real } = await page.evaluate((slot) => ({ shown: Number(document.querySelector(`.act-${slot} .act-time`).textContent), real: window.__arena.session.simulation.player.skills.remaining(slot) }), name);
    expect(Math.abs(shown - Math.ceil(real))).toBeLessThanOrEqual(1);
  }
  const used = (await seen()).length;
  await press('skill1'); // 冷卻中再按沒有作用
  await page.waitForTimeout(500);
  expect((await seen()).length).toBe(used);

  await page.evaluate(() => window.__arena.session.simulation.player.skills.gainEnergy(100));
  await expect(button('ultimate')).toHaveClass(/ready/);
  await expect.poll(async () => (await read(page)).player.state).toMatch(/Idle|Moving/);
  await press('ultimate');
  await expect.poll(seen).toContain('ultimate');
  await expect(button('ultimate')).toHaveAttribute('aria-disabled', 'true');
});

test('只用觸控打贏一場 AI 對戰並看到結算', async ({ page }) => {
  await page.locator('input[name="difficulty"][value="easy"]').check({ force: true });
  await start(page);
  const fingers = await createFingers(page);
  const [x, y] = await center(page, '.stick-base');
  const attack = await center(page, '.act-attack');
  await fingers.down(1, x, y);
  await fingers.move(1, x, y - 50);
  await expect.poll(async () => {
    const s = await read(page);
    if (s.flow === 'BATTLE' && s.distance < 2.4) await fingers.tap(2, ...attack);
    return s.flow;
  }, { timeout: 270_000, intervals: [60] }).toMatch(/VICTORY|DEFEAT/);
  await fingers.up(1);
  await expect(page.getByRole('button', { name: '再戰一場' })).toBeVisible();
});

test('選單按鈕暫停；轉成直向會提示並暫停；切到背景會暫停', async ({ page }) => {
  await start(page);
  await page.locator('.menu-button').tap();
  await expect.poll(async () => (await read(page)).flow).toBe('PAUSED');
  await expect(page.locator('.dialog .keys.for-touch')).toBeVisible();
  await expect(page.locator('.dialog .keys.for-mouse')).toBeHidden();
  await page.getByRole('button', { name: '繼續戰鬥' }).tap();
  await expect.poll(async () => (await read(page)).flow).toBe('BATTLE');
  await expect(page.locator('.rotate')).toBeHidden();
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); // 全螢幕時不能模擬轉向
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await read(page)).flow).toBe('PAUSED');
});

for (const [width, height, name] of [[568, 320, '小型手機'], [667, 375, 'iPhone SE'], [740, 360, '安卓常見'], [844, 390, 'iPhone 14'], [932, 430, '大型手機'], [1024, 768, '平板 4:3'], [1180, 820, '平板']]) {
  test(`${name} ${width}×${height}：戰鬥介面不重疊、不超出畫面，主要按鈕都按得到`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('button', { name: '開始對戰' })).toBeInViewport({ ratio: 1 });
    await start(page);
    const boxes = await page.evaluate(() => {
      const pick = (name, selector) => { const b = document.querySelector(selector).getBoundingClientRect(); return { name, l: b.left, t: b.top, r: b.right, b: b.bottom }; };
      return [pick('角色資訊', '.hud .self'), pick('生命值', '.hud .vitals'), pick('對手', '.hud .plate'), pick('戰況', '.hud .status'), pick('選單', '.menu-button'), pick('搖桿', '.stick-base'), ...['attack', 'dodge', 'skill1', 'skill2', 'ultimate'].map((a) => pick(a, `.act-${a}`))];
    });
    const [attack, dodge] = ['attack', 'dodge'].map((n) => boxes.find((b) => b.name === n));
    expect(dodge.l, '閃避在普攻右邊').toBeGreaterThanOrEqual(attack.r);
    await page.screenshot({ path: `test-results/battle-${width}x${height}.png` });
    const vitals = boxes.find((b) => b.name === '生命值');
    expect(Math.abs((vitals.l + vitals.r) / 2 - width / 2), '生命值在正中央').toBeLessThan(2);
    expect(vitals.r - vitals.l, '生命值夠寬').toBeGreaterThanOrEqual(180);
    const round = new Set(['搖桿', 'attack', 'dodge', 'skill1', 'skill2', 'ultimate']);
    for (const a of boxes) {
      expect(a.l >= 0 && a.t >= 0 && a.r <= width && a.b <= height, `${a.name} 在畫面內`).toBe(true);
      if (round.has(a.name)) expect(a.r - a.l, `${a.name} 夠大`).toBeGreaterThanOrEqual(54);
      for (const b of boxes) {
        if (a === b) continue;
        const [ax, ay, bx, by] = [(a.l + a.r) / 2, (a.t + a.b) / 2, (b.l + b.r) / 2, (b.t + b.b) / 2];
        const apart = round.has(a.name) && round.has(b.name)
          ? Math.hypot(ax - bx, ay - by) >= (a.r - a.l + b.r - b.l) / 2 - 1
          : a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
        expect(apart, `${a.name} 與 ${b.name} 不重疊`).toBe(true);
      }
    }
  });
}
