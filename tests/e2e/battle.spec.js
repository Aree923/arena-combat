import { expect, test } from '@playwright/test';
import { read, restart, start, tap, watchPage } from './helpers.js';

watchPage(test);

async function fightUntilResult(page) {
  await page.keyboard.down('KeyW');
  await expect
    .poll(async () => {
      const s = await read(page);
      if (s.flow === 'BATTLE' && s.distance < 2.4) {
        await tap(page);
      }
      return s.flow;
    }, { timeout: 480_000, intervals: [60] })
    .toMatch(/VICTORY|DEFEAT/);
  await page.keyboard.up('KeyW');
}

test('從主選單進入戰鬥，以普攻連段擊敗 AI，看到結算並重新開始', async ({ page }) => {
  test.setTimeout(600_000); // 打完整場：一般 3 分鐘，慢的測試機超過 4.5 分鐘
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
  expect(again.flow).toBe('COUNTDOWN'); // 每一場都重新倒數
  expect(again.player.hp).toBe(again.player.maxHp);
  expect(again.enemy.hp).toBe(again.enemy.maxHp);
  expect(again.elapsed).toBeLessThan(1);
  expect(again.report.damageDealt).toBe(0);
});

test('開戰前倒數 3、2、1：期間雙方不動、按鍵不算、暫停會停住；數完才開始計時', async ({ page }) => {
  await page.evaluate(() => {
    const { countdown, session } = window.__arena;
    window.__counts = [];
    const { onCount, onGo } = countdown;
    countdown.onCount = (n) => { onCount(n); if (n) window.__counts.push([n, document.querySelector('.countdown').textContent]); };
    countdown.onGo = () => { onGo(); window.__counts.push('go'); window.__elapsedAtGo = window.__arena.session.simulation.elapsed; };
    return session.local.config.id;
  });
  await page.getByRole('button', { name: '開始對戰' }).click();
  await expect(page.locator('.countdown')).toBeVisible();
  const before = await read(page);
  expect(before.flow).toBe('COUNTDOWN');
  await page.evaluate(() => { window.__early = 0; const { events, player } = window.__arena.session.simulation; events.on('attackStarted', (e) => e.character === player && (window.__early += 1)); events.on('dodged', (e) => e.character === player && (window.__early += 1)); });
  await tap(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: '暫停' })).toBeVisible();
  const at = await page.evaluate(() => window.__counts.length);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__counts.length)).toBe(at);
  await page.getByRole('button', { name: '繼續戰鬥' }).click();
  const during = await read(page);
  expect(during.flow).toBe('COUNTDOWN');
  expect(during.elapsed).toBe(0);
  expect(during.player).toEqual(before.player);
  expect(during.enemy).toEqual(before.enemy);
  await expect.poll(async () => (await read(page)).flow, { timeout: 60_000, intervals: [60] }).toBe('BATTLE');
  expect(await page.evaluate(() => window.__counts)).toEqual([[3, '3'], [2, '2'], [1, '1'], 'go']);
  expect(await page.evaluate(() => window.__elapsedAtGo)).toBe(0);
  await expect(page.locator('.countdown')).toBeHidden();
  await expect.poll(async () => (await read(page)).elapsed).toBeGreaterThan(0.3);
  expect(await page.evaluate(() => window.__early)).toBe(0);
});

test('AI 會主動接近並擊敗不動的玩家', async ({ page }) => {
  test.setTimeout(600_000); // 沒有顯示卡時遊戲以慢動作前進，實測 3.7～4.8 分鐘
  await start(page);
  await expect.poll(async () => (await read(page)).flow, { timeout: 480_000 }).toBe('DEFEAT');
  await expect(page.getByRole('heading', { name: '落敗' })).toBeVisible();
});

test('移動、空白鍵閃避、切換鎖定', async ({ page }) => {
  await start(page);
  // 這裡只測操作：停用 AI，避免慢的機器上玩家在閃避前先被打中；並逐步記下狀態，短暫的閃避不會因取樣太慢而漏看
  await page.evaluate(() => {
    const { simulation } = window.__arena.session;
    simulation.controllers.splice(1);
    window.__states = new Set();
    const step = simulation.step.bind(simulation);
    simulation.step = (dt) => { step(dt); window.__states.add(simulation.player.state.current); };
  });
  const before = await read(page);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => Math.abs((await read(page)).player.x - before.player.x)).toBeGreaterThan(1);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__states.has('Dodging'))).toBe(true);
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
  await expect(page.locator('.plate')).toContainText('困難');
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
  await expect(page.locator('.act-skill1')).toContainText('傳雷箭');
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__arena.session.simulation.combat.hazards.projectiles.length), { intervals: [20] }).toBeGreaterThan(0);
});

test('結算出現時還在連按空白鍵與左鍵，不會誤觸按鈕', async ({ page }) => {
  await start(page);
  await page.evaluate(() => (window.__arena.session.simulation.enemy.hp = 1));
  // 停用只有 0.9 秒，慢的機器從外面送點擊時可能已經過了；改在結算出現的那一刻，由頁面自己檢查按鈕點不點得到
  await page.evaluate(() => {
    const g = window.__arena;
    g.state.onChange((next) => next === 'VICTORY' && requestAnimationFrame(() => {
      const button = [...document.querySelectorAll('.result .primary')].find((b) => b.offsetParent);
      const { x, y, width, height } = button.getBoundingClientRect();
      window.__guard = { inert: button.closest('.result').inert, hit: button.contains(document.elementFromPoint(x + width / 2, y + height / 2)), focused: document.activeElement === button };
    }));
  });
  await fightUntilResult(page); // 直到結算都還在連點
  await expect.poll(() => page.evaluate(() => window.__guard)).toEqual({ inert: true, hit: false, focused: false });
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
  }, { intervals: [150] }).toBe(false);
  await expect(page.locator('.act-skill1')).not.toHaveClass(/ready/);
  await expect(page.locator('.act-skill2')).not.toHaveClass(/ready/);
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
  await expect(page.locator('.act-ultimate')).toContainText('右鍵');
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
  await expect(page.locator('.dialog .keys.for-mouse')).toContainText('技能二');
  await page.setViewportSize({ width: 1280, height: 720 });
  const box = await page.locator('.dialog .keys.for-mouse').boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(720);
});

test('焰心・阿爾：以鍵鼠完成連段、閃避、Q、E 與右鍵大招', async ({ page }) => {
  await page.getByRole('radio', { name: '男性' }).check();
  await page.getByRole('radio', { name: '火' }).check();
  await expect(page.getByRole('heading', { name: '焰心・阿爾' })).toBeVisible();
  await expect(page.locator('.tag')).toContainText('No.');
  await start(page);
  await expect(page.locator('.vitals')).toContainText('熱能');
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
  await page.locator('#volume').fill('0.25');
  expect(await page.evaluate(() => window.__arena.audio.volume)).toBe(0.25);
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.__arena?.audio.volume)).toBe(0.25);
});

test('音樂：點擊後播放、進戰鬥換曲、可單獨關閉並記住，不影響音效', async ({ page }) => {
  const title = () => page.evaluate(() => window.__arena?.music.current?.title ?? null);
  await expect.poll(title, { timeout: 60_000 }).toBe('雲海之上');
  await start(page);
  await expect.poll(title, { timeout: 60_000 }).toBe('破雲一戰');
  await page.keyboard.press('Escape');
  await page.locator('.pause').getByRole('button', { name: '關閉音樂' }).click();
  await expect.poll(title).toBe(null);
  expect(await page.evaluate(() => window.__arena.audio.volume)).toBe(0.6);
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.__arena?.music.on)).toBe(false);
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
    samples.push(await restart(page));
  }
  const first = samples[1];
  const last = samples.at(-1);
  expect(last.memory.textures).toBeLessThanOrEqual(first.memory.textures);
  expect(last.memory.geometries).toBeLessThanOrEqual(first.memory.geometries + 1);
  expect(last.sceneChildren).toBe(first.sceneChildren);
});

test('著色器在開戰前就編譯好：閃避、普攻、Q、E、大招都不會在戰鬥中新增', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 270 });
  for (const id of ['wind_daggers_male', 'earth_axe_male', 'water_sword_female']) {
    const added = await page.evaluate((who) => {
      const g = window.__arena;
      g.loop.stop();
      g.input.requestLock = () => {};
      if (!g.state.is('CHARACTER_SELECT') && !g.state.is('PAUSED')) g.state.change('PAUSED');
      const [element, weapon, gender] = who.split('_');
      g.choice = { element, weapon, gender };
      g.startBattle();
      g.countdown.finish(); // 這裡直接逐幀推進，不等倒數
      const { simulation: sim } = g.session;
      sim.controllers.length = 0;
      const { player, enemy } = sim;
      enemy.hp = 1e6;
      player.skills.gainEnergy(100);
      const keys = () => g.scene.renderer.info.programs.map((p) => p.cacheKey);
      g.loop.onFrame(1 / 60);
      const ready = new Set(keys());
      const late = [];
      const plan = { 5: 'dodge', 70: 'attack', 130: 'skill1', 260: 'skill2', 390: 'ultimate' };
      const paint = g.scene.render.bind(g.scene);
      for (let i = 0; i < 520; i++) {
        player.command.faceYaw = Math.atan2(enemy.position.x - player.position.x, enemy.position.z - player.position.z);
        player.command.moveX = 0;
        player.command.moveZ = i > 30 && i < 110 ? 1 : 0;
        for (const k of ['dodge', 'attack', 'skill1', 'skill2', 'ultimate']) player.command[k] = plan[i] === k;
        g.scene.render = i % 4 ? () => {} : paint; // 軟體渲染很慢，四幀畫一次就足以發現新的著色器
        g.loop.onFrame(1 / 60);
        for (const k of keys()) if (!ready.has(k)) { ready.add(k); late.push(`${i}`); }
      }
      return late;
    }, id);
    expect(added, id).toEqual([]);
  }
});
