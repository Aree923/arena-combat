import { expect, test } from '@playwright/test';

/** 測試只「讀取」遊戲狀態；所有操作都經由真實鍵盤與滑鼠事件。 */
const read = (page) =>
  page.evaluate(() => {
    const { state, session, scene, input } = window.__arena;
    const { player, enemy, elapsed, report } = session.simulation;
    const pick = (c) => ({ hp: c.hp, state: c.state.current, ...c.position });
    return {
      flow: state.current, elapsed, report, player: pick(player), enemy: pick(enemy),
      ai: session.ai?.state, locked: !!session.lockOn.target, pointerLocked: input.isLocked,
      distance: Math.hypot(player.position.x - enemy.position.x, player.position.z - enemy.position.z),
      memory: { ...scene.renderer.info.memory }, sceneChildren: scene.scene.children.length,
    };
  });

const problems = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('requestfailed', (r) => problems.push(`request: ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
  await page.goto('/?debug');
  await expect(page.getByRole('button', { name: '開始對戰' })).toBeVisible();
});
test.afterEach(() => expect(problems).toEqual([]));

const start = (page) => page.getByRole('button', { name: '開始對戰' }).click();

async function fightUntilResult(page) {
  await page.keyboard.down('KeyW');
  await expect
    .poll(async () => {
      const s = await read(page);
      if (s.flow === 'BATTLE' && s.distance < 2.4) {
        await page.mouse.down();
        await page.mouse.up();
      }
      return s.flow;
    }, { timeout: 270_000, intervals: [60] })
    .toMatch(/VICTORY|DEFEAT/);
  await page.keyboard.up('KeyW');
}

test('從主選單進入戰鬥，以三段連擊擊敗 AI，看到結算並重新開始', async ({ page }) => {
  await page.getByRole('radio', { name: '簡單' }).check(); // 腳本只會連打，選擇必勝的難度讓結果穩定
  await start(page);
  await expect.poll(async () => (await read(page)).flow).toBe('BATTLE');
  expect((await read(page)).locked).toBe(true);
  await page.evaluate(() => {
    window.__used = new Set();
    const { events, player } = window.__arena.session.simulation;
    events.on('attackStarted', ({ character, attack }) => character === player && window.__used.add(attack.def.id));
  });
  await fightUntilResult(page);
  expect(await page.evaluate(() => [...window.__used].sort())).toEqual(['sword_1', 'sword_2', 'sword_3']);
  const end = await read(page);
  expect(end.flow).toBe('VICTORY');
  expect(end.enemy.hp).toBe(0);
  expect(end.report.damageDealt).toBe(4500);
  await expect(page.getByRole('heading', { name: '勝利' })).toBeVisible();

  await page.getByRole('button', { name: '再戰一場' }).click();
  const again = await read(page);
  expect(again.flow).toBe('BATTLE');
  expect(again.player.hp).toBe(4500);
  expect(again.enemy.hp).toBe(4500);
  expect(again.elapsed).toBeLessThan(1);
  expect(again.report.damageDealt).toBe(0);
});

test('AI 會主動接近並擊敗不動的玩家', async ({ page }) => {
  await start(page);
  await expect.poll(async () => (await read(page)).flow, { timeout: 270_000 }).toBe('DEFEAT');
  await expect(page.getByRole('heading', { name: '落敗' })).toBeVisible();
});

test('移動、跳躍、閃避、切換鎖定', async ({ page }) => {
  await start(page);
  const before = await read(page);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => Math.abs((await read(page)).player.x - before.player.x)).toBeGreaterThan(1);
  await page.keyboard.press('ShiftLeft');
  await expect.poll(async () => (await read(page)).player.state, { intervals: [20] }).toBe('Dodging');
  await page.keyboard.up('KeyD');
  await expect.poll(async () => (await read(page)).player.state, { intervals: [30] }).toBe('Idle');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await read(page)).player.y, { intervals: [20] }).toBeGreaterThan(0.3);
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await read(page)).locked).toBe(false);
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await read(page)).locked).toBe(true);
});

test('選擇難度會套用到對手，並在重新開始後保留', async ({ page }) => {
  await page.getByRole('radio', { name: '困難' }).check();
  await expect(page.getByText('專抓出招後的空檔')).toBeVisible();
  await start(page);
  const id = () => page.evaluate(() => window.__arena.session.ai.profile.id);
  expect(await id()).toBe('hard');
  await expect(page.locator('.enemy')).toContainText('暮衛・困難');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '重新開始' }).click();
  expect(await id()).toBe('hard');
});

test('Q、E 技能可施放並進入冷卻；能量不足時 R 無效', async ({ page }) => {
  await start(page);
  const skills = () =>
    page.evaluate(() => {
      const { skills: s } = window.__arena.session.simulation.player;
      return { q: s.isReady('skill1'), e: s.isReady('skill2'), r: s.isReady('ultimate') };
    });
  expect(await skills()).toEqual({ q: true, e: true, r: false });
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  expect((await read(page)).player.state).not.toBe('Casting');
  await page.keyboard.press('KeyQ');
  await expect.poll(async () => (await skills()).q).toBe(false);
  await expect(page.locator('.slot.skill1')).not.toHaveClass(/ready/);
  await expect
    .poll(async () => {
      if ((await skills()).e) await page.keyboard.press('KeyE');
      return (await skills()).e;
    })
    .toBe(false);
});

test('Esc 暫停時模擬完全停止，繼續後恢復', async ({ page }) => {
  await start(page);
  await expect.poll(async () => (await read(page)).elapsed).toBeGreaterThan(0.5);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: '暫停' })).toBeVisible();
  const a = await read(page);
  await page.waitForTimeout(1200);
  const b = await read(page);
  expect(b.elapsed).toBe(a.elapsed);
  expect(b.enemy).toEqual(a.enemy);
  expect(b.pointerLocked).toBe(false);
  await page.getByRole('button', { name: '繼續戰鬥' }).click();
  await expect.poll(async () => (await read(page)).elapsed).toBeGreaterThan(a.elapsed);
});

test('失去滑鼠鎖定或視窗焦點時自動暫停', async ({ page }) => {
  await start(page);
  await expect.poll(async () => (await read(page)).pointerLocked).toBe(true);
  await page.evaluate(() => document.exitPointerLock());
  await expect.poll(async () => (await read(page)).flow).toBe('PAUSED');
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await read(page)).flow).toBe('BATTLE');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect.poll(async () => (await read(page)).flow).toBe('PAUSED');
});

test('連續重開 8 次，GPU 資源與場景物件不會累積', async ({ page }) => {
  await start(page);
  const samples = [];
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(500);
    samples.push(await read(page));
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '重新開始' }).click();
  }
  const first = samples[1];
  const last = samples.at(-1);
  expect(last.memory.textures).toBeLessThanOrEqual(first.memory.textures);
  expect(last.memory.geometries).toBeLessThanOrEqual(first.memory.geometries + 1);
  expect(last.sceneChildren).toBe(first.sceneChildren);
});
