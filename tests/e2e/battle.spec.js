import { expect, test } from '@playwright/test';

/** 測試只「讀取」遊戲狀態；所有操作都經由真實鍵盤與滑鼠事件。 */
const read = (page) =>
  page.evaluate(() => {
    const { state, session, scene, input } = window.__arena;
    const { player, enemy, elapsed, report } = session.simulation;
    const pick = (c) => ({ hp: c.hp, maxHp: c.stats.maxHp, state: c.state.current, ...c.position });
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
  await page.locator('#character').selectOption('thunder_sword_female'); // 固定以伊芙為基準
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

test('從主選單進入戰鬥，以普攻連段擊敗 AI，看到結算並重新開始', async ({ page }) => {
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
  expect(await page.evaluate(() => [...window.__used].sort())).toEqual(['eve_1', 'eve_2', 'eve_3', 'eve_4', 'eve_5']);
  const end = await read(page);
  expect(end.flow).toBe('VICTORY');
  expect(end.enemy.hp).toBe(0);
  expect(end.report.damageDealt).toBeGreaterThanOrEqual(end.enemy.maxHp); // 對手可能回血
  await expect(page.getByRole('heading', { name: '勝利' })).toBeVisible();

  await page.getByRole('button', { name: '再戰一場' }).click();
  const again = await read(page);
  expect(again.flow).toBe('BATTLE');
  expect(again.player.hp).toBe(again.player.maxHp);
  expect(again.enemy.hp).toBe(again.enemy.maxHp);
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
  await expect(page.getByRole('heading', { name: '雷羽・伊森' })).toBeVisible();
  await start(page);
  const config = await page.evaluate(() => {
    const { gender, element, weapon } = window.__arena.session.simulation.player.config;
    return { gender, element, weapon };
  });
  expect(config).toEqual({ gender: 'male', element: 'thunder', weapon: 'bow' });
  await expect(page.locator('.slot.skill1')).toContainText('傳雷箭');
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

test('72 種組合都能建立、渲染並使出普攻、重攻擊、兩個技能與大招', async ({ page }) => {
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
      for (const slot of ['attack', 'heavy', 'skill1', 'skill2', 'ultimate']) {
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
      if (seen.size !== 5 || !finite) failed.push({ choice, seen: [...seen], finite });
    }
    return { failed, count: all.length };
  });
  expect(failures).toEqual({ failed: [], count: 72 });
});

test('Q 與 E 可各自施放、各自冷卻；能量不足時右鍵無效', async ({ page }) => {
  await start(page);
  const ready = () => page.evaluate(() => {
    const { skills } = window.__arena.session.simulation.player;
    return { q: skills.isReady('skill1'), e: skills.isReady('skill2'), r: skills.isReady('ultimate') };
  });
  expect(await ready()).toEqual({ q: true, e: true, r: false });
  await page.mouse.click(480, 270, { button: 'right' });
  await page.waitForTimeout(300);
  expect((await read(page)).player.state).not.toBe('Casting');
  await page.keyboard.press('KeyQ');
  await expect.poll(async () => (await ready()).q).toBe(false);
  expect((await ready()).e).toBe(true);
  await expect.poll(async () => {
    if ((await ready()).e) await page.keyboard.press('KeyE');
    return (await ready()).e;
  }).toBe(false);
  await expect(page.locator('.slot.skill1')).not.toHaveClass(/ready/);
  await expect(page.locator('.slot.skill2')).not.toHaveClass(/ready/);
});

test('長按左鍵蓄力，放開出手', async ({ page }) => {
  await start(page);
  const attack = () => page.evaluate(() => {
    const { attack: a } = window.__arena.session.simulation.player;
    return { heavy: !!a?.def.heavy, charge: a?.chargeRatio ?? 0, charging: !!a?.charging };
  });
  await page.mouse.move(480, 270);
  await page.mouse.down();
  await expect.poll(async () => (await attack()).charge, { intervals: [20] }).toBeGreaterThan(0.1);
  expect((await attack()).heavy).toBe(true);
  await page.mouse.up();
  await expect.poll(async () => (await attack()).charging, { intervals: [10] }).toBe(false);
});

test('能量滿時按滑鼠右鍵施放大招；R 鍵沒有作用', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const { events, player } = window.__arena.session.simulation;
    window.__cast = [];
    events.on('skillStarted', (e) => e.character === player && window.__cast.push(e.skill.slot));
    events.on('attackStarted', (e) => e.character === player && window.__cast.push('attack'));
    player.skills.gainEnergy(100);
  });
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__cast)).toEqual([]);
  await expect(page.locator('.slot.ultimate')).toContainText('右鍵');
  await page.mouse.down({ button: 'right' });
  await expect.poll(() => page.evaluate(() => window.__cast)).toEqual(['ultimate']);
  await page.mouse.up({ button: 'right' });
});

test('介面與操作說明沒有任何防禦字樣，E 標示為技能二', async ({ page }) => {
  const clean = async () => expect(await page.evaluate(() => document.body.textContent)).not.toMatch(/防禦|格擋|護盾|破防|彈開/);
  await clean();
  await start(page);
  await clean();
  await page.keyboard.press('Escape');
  await expect(page.locator('.dialog .keys')).toContainText('技能二');
  await page.setViewportSize({ width: 1280, height: 720 });
  const box = await page.locator('.dialog .keys').boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(720);
});

test('焰心・阿爾：以鍵鼠完成連段、閃避、Q、E 與右鍵大招', async ({ page }) => {
  await page.getByRole('radio', { name: '男性' }).check();
  await page.getByRole('radio', { name: '火' }).check();
  await expect(page.getByRole('heading', { name: '焰心・阿爾' })).toBeVisible();
  await expect(page.locator('.tag')).toContainText('No.');
  await start(page);
  await expect(page.locator('.resource-row')).toContainText('熱能');
  await page.evaluate(() => {
    window.__seen = new Set();
    const { events, player, enemy } = window.__arena.session.simulation;
    enemy.hp = player.hp = 1e6; // 只延長戰鬥，操作仍由鍵鼠完成
    events.on('attackStarted', (e) => e.character === player && window.__seen.add(e.attack.def.id));
    events.on('skillStarted', (e) => e.character === player && window.__seen.add(e.skill.id));
    events.on('dodged', (e) => e.character === player && window.__seen.add('dodge'));
  });
  const wanted = ['alder_1', 'alder_2', 'alder_3', 'alder_4', 'alder_5', 'dodge', 'ember_edge', 'ember_rush', 'blazing_domain'];
  const seen = () => page.evaluate(() => [...window.__seen]);
  await page.keyboard.down('KeyW');
  let step = 0;
  await expect.poll(async () => {
    const s = await read(page);
    const done = await seen();
    if (s.distance < 2.4) await page.mouse.click(480, 270);
    step += 1;
    if (step % 25 === 0 && !done.includes('ember_edge')) await page.keyboard.press('KeyQ');
    if (step % 25 === 8 && !done.includes('ember_rush')) await page.keyboard.press('KeyE');
    if (step % 25 === 16) await page.mouse.click(480, 270, { button: 'right' });
    if (!done.includes('dodge') && step % 25 === 20) await page.keyboard.press('Space');
    return wanted.filter((id) => !done.includes(id));
  }, { timeout: 200_000, intervals: [50] }).toEqual([]);
});

test('音效：每個配方都真的發出聲音且不破音；音量可調並記住', async ({ page }) => {
  const report = await page.evaluate(async () => {
    const { SOUNDS, playRecipe } = window.__arenaTools;
    const bad = [];
    for (const [name, recipe] of Object.entries(SOUNDS)) {
      const context = new OfflineAudioContext(1, 44100 * 1.5, 44100);
      playRecipe(context, context.destination, recipe, { when: 0 });
      const data = (await context.startRendering()).getChannelData(0);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v));
      if (!(peak > 0.02 && peak < 1.5)) bad.push([name, peak]);
    }
    return { bad, count: Object.keys(SOUNDS).length };
  });
  expect(report.bad).toEqual([]);
  expect(report.count).toBeGreaterThan(30);
  await start(page);
  await page.keyboard.press('Escape');
  await page.getByLabel('音量').fill('0.25');
  expect(await page.evaluate(() => window.__arena.audio.volume)).toBe(0.25);
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.__arena?.audio.volume)).toBe(0.25);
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

/** 既有 17 名中的 16 名，加上新增屬性各兩名（涵蓋六種武器與龍捲、裂縫、岩柱、冰柱、殘影、結界等畫面） */
const REPRESENTATIVES = {
  thunder_bow_male: '雷羽・伊森', earth_greatsword_male: '山嶽・多恩', wind_daggers_female: '幻風・莉絲', water_pistol_female: '雨星・艾米', physical_axe_female: '戰歌・蕾雅',
  fire_bow_male: '赤羽・索恩', fire_greatsword_male: '熔岩・德洛', fire_daggers_male: '燼影・卡洛', fire_pistol_male: '日耀・雷恩', fire_axe_male: '炎獄・布魯克',
  fire_sword_female: '赤焰・艾娜', fire_bow_female: '鳳羽・菲爾', fire_greatsword_female: '熾陽・薇恩', fire_daggers_female: '焰舞・莉娜', fire_pistol_female: '日炎・艾薇', fire_axe_female: '火山・芮卡',
  wind_axe_male: '天裂・格雷', wind_bow_female: '翠羽・菲娜',
  thunder_sword_male: '雷鳴・凜夜', thunder_greatsword_female: '雷煌・露娜',
  water_axe_male: '冰河・羅恩', water_greatsword_female: '深淵・娜塔',
  earth_sword_male: '磐石・奎恩', earth_daggers_female: '地脈・莉可',
  physical_pistol_male: '準星・諾爾', physical_sword_female: '白銀・艾莉絲',
};
const RANGE = { sword: 2.2, greatsword: 2.6, daggers: 1.9, axe: 2.4, bow: 7, pistol: 6 };
for (const [id, name] of Object.entries(REPRESENTATIVES)) {
  test(`${name}：以鍵鼠完成整套連段、閃避、Q、E、大招，結束後資源釋放`, async ({ page }) => {
    const range = RANGE[id.split('_')[1]];
    await page.locator('#character').selectOption(id);
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await page.getByRole('radio', { name: '簡單' }).check(); // 對手少打斷，才能驗證整套連段
    await start(page);
    await page.evaluate(() => {
      window.__seen = new Set();
      const { events, player, enemy } = window.__arena.session.simulation;
      enemy.hp = player.hp = 1e6; // 只延長戰鬥，操作仍由鍵鼠完成
      events.on('attackStarted', (e) => e.character === player && window.__seen.add(e.attack.def.id));
      events.on('skillStarted', (e) => e.character === player && window.__seen.add(e.skill.id));
      events.on('dodged', (e) => e.character === player && window.__seen.add('dodge'));
    });
    const ids = await page.evaluate(() => {
      const { weapon, config } = window.__arena.session.simulation.player;
      return [...weapon.attacks.map((a) => a.id), ...['skill1', 'skill2', 'ultimate'].map((slot) => config.skills[slot])];
    });
    const wanted = [...ids, 'dodge'];
    const [skill1, skill2] = ids.slice(-3);
    const seen = () => page.evaluate(() => [...window.__seen]);
    let step = 0;
    let walking = false;
    await expect.poll(async () => {
      const s = await read(page);
      const done = await seen();
      const far = s.distance > range;
      if (far !== walking) await page.keyboard[far ? 'down' : 'up']('KeyW');
      walking = far;
      if (!far) await page.mouse.click(480, 270);
      step += 1;
      if (step % 40 === 0 && !done.includes(skill1)) await page.keyboard.press('KeyQ');
      if (step % 40 === 10 && !done.includes(skill2)) await page.keyboard.press('KeyE');
      if (step % 40 === 20 && !done.includes(ids.at(-1))) await page.mouse.click(480, 270, { button: 'right' });
      if (step % 40 === 30 && !done.includes('dodge')) await page.keyboard.press('Space');
      return wanted.filter((id) => !done.includes(id));
    }, { timeout: 200_000, intervals: [40] }).toEqual([]);
    if (walking) await page.keyboard.up('KeyW');
    // 重新開始數次，殘影、石柱、飛斧等專屬物件不可累積
    const restart = async () => {
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: '重新開始' }).click();
      await page.waitForTimeout(500);
      return read(page);
    };
    const first = await restart();
    await restart();
    await restart();
    const last = await restart();
    expect(last.sceneChildren).toBe(first.sceneChildren);
    expect(last.memory.geometries).toBeLessThanOrEqual(first.memory.geometries + 2);
    expect(last.memory.textures).toBeLessThanOrEqual(first.memory.textures + 1);
  });
}
