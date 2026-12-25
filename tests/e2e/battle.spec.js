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
  await page.getByRole('button', { name: '選擇角色' }).click();
  await expect(page.getByRole('button', { name: '開始對戰' })).toBeVisible();
  // 固定對手，讓結果可重現
  await page.getByLabel('對手元素').selectOption('fire');
  await page.getByLabel('對手武器').selectOption('sword');
  await page.getByRole('radio', { name: '女性' }).check(); // 通用技能角色作為基準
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

test('從主選單進入戰鬥，以四段連擊擊敗 AI，看到結算並重新開始', async ({ page }) => {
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
  expect(await page.evaluate(() => [...window.__used].sort())).toEqual(['sword_1', 'sword_2', 'sword_3', 'sword_4']);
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

test('移動、空白鍵閃避、切換鎖定', async ({ page }) => {
  await start(page);
  const before = await read(page);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => Math.abs((await read(page)).player.x - before.player.x)).toBeGreaterThan(1);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await read(page)).player.state, { intervals: [20] }).toBe('Dodging');
  await page.keyboard.up('KeyD');
  await expect.poll(async () => (await read(page)).player.state, { intervals: [30] }).toBe('Idle');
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
  await expect(page.locator('.enemy')).toContainText('困難');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '重新開始' }).click();
  expect(await id()).toBe('hard');
});

test('選擇性別、元素、武器會套用到角色', async ({ page }) => {
  await page.getByRole('radio', { name: '男性' }).check();
  await page.getByRole('radio', { name: '雷' }).check();
  await page.getByRole('radio', { name: '弓' }).check();
  await expect(page.getByRole('heading', { name: '雷牙' })).toBeVisible();
  await start(page);
  const config = await page.evaluate(() => {
    const { gender, element, weapon } = window.__arena.session.simulation.player.config;
    return { gender, element, weapon };
  });
  expect(config).toEqual({ gender: 'male', element: 'thunder', weapon: 'bow' });
  await expect(page.locator('.slot.skill1')).toContainText('雷閃');
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__arena.session.simulation.combat.hazards.projectiles.length), { intervals: [20] }).toBeGreaterThan(0);
});

test('結算出現時還在連按空白鍵與左鍵，不會誤觸按鈕', async ({ page }) => {
  await start(page);
  await page.evaluate(() => (window.__arena.session.simulation.enemy.hp = 1));
  await fightUntilResult(page);
  const box = await page.getByRole('button', { name: '再戰一場' }).boundingBox();
  await page.keyboard.press('Space');
  await page.mouse.click(box.x + 40, box.y + 20);
  expect((await read(page)).flow).toBe('VICTORY');
  await expect(page.getByRole('button', { name: '再戰一場' })).toBeFocused(); // 稍後仍可用鍵盤操作
});

test('結算後可以更換角色再開戰', async ({ page }) => {
  await start(page);
  await page.evaluate(() => (window.__arena.session.simulation.enemy.hp = 1)); // 只縮短流程，最後一擊仍由操作完成
  await fightUntilResult(page);
  await page.getByRole('button', { name: '更換角色' }).click();
  await page.getByRole('radio', { name: '大劍' }).check();
  await start(page);
  expect(await page.evaluate(() => window.__arena.session.simulation.player.weapon.id)).toBe('greatsword');
});

test('72 種組合都能建立、渲染並使出普攻、重攻擊、技能與大招', async ({ page }) => {
  await start(page);
  const failures = await page.evaluate(async () => {
    const g = window.__arena;
    g.loop.stop();
    const failed = [];
    const all = window.__arenaTools.allChoices();
    for (const choice of all) {
      g.state.change('PAUSED');
      g.choice = choice;
      g.startBattle();
      const { simulation } = g.session;
      const { player } = simulation;
      simulation.controllers.length = 0;
      player.hp = simulation.enemy.hp = 1e6;
      const seen = new Set();
      simulation.events.on('skillStarted', ({ skill }) => seen.add(skill.slot));
      simulation.events.on('attackStarted', ({ attack }) => seen.add(attack.def.heavy ? 'heavy' : 'attack'));
      for (const slot of ['attack', 'heavy', 'skill1', 'ultimate']) {
        player.skills.gainEnergy(100);
        player.command[slot] = true;
        for (let i = 0; i < 200 && !seen.has(slot); i++) simulation.step(1 / 60);
        player.command[slot] = false;
        for (let i = 0; i < 24; i++) simulation.step(1 / 60);
        g.session.updateViews(1 / 60, 1);
        g.session.vfx.update(1 / 60, g.scene.camera);
        for (let i = 0; i < 150; i++) simulation.step(1 / 60);
      }
      g.scene.renderer.render(g.scene.scene, g.scene.camera);
      const bones = Object.values(g.session.views[0].model.bones);
      const finite = bones.every((b) => Number.isFinite(b.quaternion.x + b.position.x));
      if (seen.size !== 4 || !finite) failed.push({ choice, seen: [...seen], finite });
    }
    return { failed, count: all.length };
  });
  expect(failures).toEqual({ failed: [], count: 72 });
});

test('Q 施放並進入冷卻；能量不足時 R 無效', async ({ page }) => {
  await start(page);
  const ready = (slot) => page.evaluate((k) => window.__arena.session.simulation.player.skills.isReady(k), slot);
  expect([await ready('skill1'), await ready('ultimate')]).toEqual([true, false]);
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  expect((await read(page)).player.state).not.toBe('Casting');
  await page.keyboard.press('KeyQ');
  await expect.poll(() => ready('skill1')).toBe(false);
  await expect(page.locator('.slot.skill1')).not.toHaveClass(/ready/);
});

test('E 按住防禦、放開解除；右鍵按住蓄力、放開出手', async ({ page }) => {
  await start(page);
  const player = () => page.evaluate(() => {
    const { state, attack } = window.__arena.session.simulation.player;
    return { state: state.current, id: attack?.def.id, charge: attack?.chargeRatio ?? 0, charging: !!attack?.charging };
  });
  await page.keyboard.down('KeyE');
  await expect.poll(async () => (await player()).state, { intervals: [20] }).toBe('Guarding');
  await page.keyboard.up('KeyE');
  await expect.poll(async () => (await player()).state, { intervals: [20] }).not.toBe('Guarding');
  await page.mouse.down({ button: 'right' });
  await expect.poll(async () => (await player()).charge, { intervals: [20] }).toBeGreaterThan(0.1);
  await page.mouse.up({ button: 'right' });
  await expect.poll(async () => (await player()).charging, { intervals: [10] }).toBe(false);
});

test('焰心・阿爾：選擇畫面標示專屬技能，Q 會附刃並顯示熱能', async ({ page }) => {
  await page.getByRole('radio', { name: '男性' }).check();
  await expect(page.getByRole('heading', { name: '焰心・阿爾' })).toBeVisible();
  await expect(page.locator('.tag')).toHaveText('專屬技能');
  await start(page);
  await expect(page.locator('.resource-row')).toContainText('熱能');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.player .chips')).toContainText('焰心附刃');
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
