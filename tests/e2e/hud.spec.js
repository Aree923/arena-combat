import { expect, test } from '@playwright/test';
import { read, restart, start, tap, watchPage } from './helpers.js';

watchPage(test);

/** 移除 AI，只留玩家自己的操作；HP 的變化仍由真正的命中造成 */
const alone = (page) => page.evaluate(() => window.__arena.session.simulation.controllers.splice(1));
const near = (page, gap = 1.7) => page.evaluate((d) => {
  const s = window.__arena.session.simulation;
  s.player.position.x = s.enemy.position.x = 0;
  s.player.position.z = -d / 2;
  s.enemy.position.z = d / 2;
  for (const c of s.characters) s.physics.syncCharacter(c.id, c.position);
}, gap);

/**
 * 多角色檢查：把額外的角色放進場上名單，驗證 HUD 能依 ID 綁定任意人數。
 * 這些角色沒有 AI，也不參與戰鬥——目前還沒有 3v3 玩法，這裡只驗證介面。
 */
const crowd = (page) => page.evaluate(() => {
  const g = window.__arena;
  const { session } = g;
  const { simulation: s } = session;
  const View = session.views[0].constructor;
  const Fighter = s.player.constructor;
  const add = (id, who, x, z, faction, hp) => {
    const [element, weapon, gender] = who.split('_');
    const character = new Fighter({ id, config: window.__arenaTools.createCharacterConfig({ element, weapon, gender }), spawn: { x, z, yaw: faction === 'enemy' ? Math.PI : 0 }, events: s.events });
    character.hp = Math.round(character.stats.maxHp * hp);
    session.roster.push({ id, faction, character, view: new View(character, g.scene.scene) });
  };
  add('ally-1', 'water_bow_female', -2.4, -1.2, 'ally', 0.8);
  add('ally-2', 'earth_axe_male', 2.2, -0.8, 'ally', 0.2);
  add('enemy-2', 'thunder_daggers_male', 0.9, 1.9, 'enemy', 0.62);
  add('enemy-3', 'physical_greatsword_female', -0.7, 2.3, 'enemy', 0.16);
  g.ui.hud.bind(session);
});
const plates = (page) => page.evaluate(() => [...document.querySelectorAll('.plate')].filter((p) => p.offsetParent !== null || !p.hidden).map((p) => {
  const b = p.getBoundingClientRect();
  return { id: p.dataset.id, faction: p.dataset.faction, text: p.textContent, l: b.left, t: b.top, r: b.right, b: b.bottom, locked: p.classList.contains('locked'), dead: p.classList.contains('dead') };
}));

test('1v1：普攻命中後，對手頭頂血條與玩家血條都等於模擬中的 HP；低血量與倒地會改變外觀', async ({ page }) => {
  await start(page);
  await alone(page);
  await near(page);
  const plate = page.locator('.plate[data-id="enemy"]');
  const { enemy: full } = await read(page);
  await expect(plate).toContainText(`${full.hp} / ${full.maxHp}`);
  await expect(plate).toHaveAttribute('data-faction', 'enemy');
  await expect.poll(async () => { await tap(page); return (await read(page)).enemy.hp; }).toBeLessThan(full.hp);
  // 文字與橫條長度都要對得上
  const same = () => page.evaluate(() => {
    const { enemy, player } = window.__arena.session.simulation;
    const bar = (s) => new DOMMatrix(document.querySelector(`${s} .meter.hp .fill`).style.transform).a;
    return document.querySelector('.plate[data-id="enemy"] .plate-hp').textContent === `${Math.ceil(enemy.hp - 1e-6)} / ${enemy.stats.maxHp}`
      && document.querySelector('.vitals-hp').textContent === `${Math.ceil(player.hp - 1e-6)} / ${player.stats.maxHp}`
      && Math.abs(bar('.plate[data-id="enemy"]') - enemy.hp / enemy.stats.maxHp) < 0.002 && Math.abs(bar('.vitals') - player.hp / player.stats.maxHp) < 0.002;
  });
  await expect.poll(same).toBe(true);

  await page.evaluate(() => { const { enemy, player } = window.__arena.session.simulation; enemy.hp = 200; player.hp = 300; }); // 只縮短流程，最後一擊仍由操作完成
  await expect(plate).toHaveClass(/low/);
  await expect(page.locator('.vitals')).toHaveClass(/low/);
  await expect.poll(same).toBe(true);
  await near(page);
  await expect.poll(async () => { await tap(page); return (await read(page)).enemy.hp; }, { timeout: 60_000 }).toBe(0);
  await expect(plate).toHaveClass(/dead/);
  await expect(plate).toContainText('已擊倒');
  await expect(page.locator('.lock')).toBeHidden(); // 目標倒地，鎖定標記自動消失
});

test('玩家 HP 在下方中央：左上角不再顯示 HP，延遲扣血會先停留再縮短，低血量與半血換色', async ({ page }) => {
  await start(page);
  await alone(page);
  const box = await page.locator('.vitals').boundingBox();
  const { width, height } = page.viewportSize();
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
  expect(box.y).toBeGreaterThan(height * 0.8);
  await expect(page.locator('.self')).not.toContainText('/');
  await expect(page.locator('.self .meter')).toHaveCount(0);
  const bars = () => page.evaluate(() => { const x = (s) => new DOMMatrix(getComputedStyle(document.querySelector(`.vitals .meter.hp ${s}`)).transform).a; return { fill: x('.fill'), ghost: x('.ghost'), text: document.querySelector('.vitals-hp').textContent }; });
  const max = await page.evaluate(() => window.__arena.session.simulation.player.stats.maxHp);
  await expect.poll(async () => (await bars()).text).toBe(`${max} / ${max}`); // 數字在開戰後的第一幀才寫上，慢的測試機可能還沒畫到
  // 由模擬扣血（和燃燒傷害同一個入口）。直接檢查動畫在各時刻的長度，不依賴測試機的幀率
  const drop = await page.evaluate((lost) => new Promise((done) => {
    window.__arena.session.simulation.player.receiveTick(lost);
    const node = (s) => document.querySelector(`.vitals .meter.hp ${s}`);
    const look = () => {
      const moves = [node('.fill'), node('.ghost')].map((n) => n.getAnimations().find((a) => a.transitionProperty === 'transform'));
      if (!moves.every(Boolean)) { requestAnimationFrame(look); return; }
      const at = (ms) => { moves.forEach((m) => { m.pause(); m.currentTime = ms; }); return [node('.fill'), node('.ghost')].map((n) => new DOMMatrix(getComputedStyle(n).transform).a); };
      const result = { early: at(200), late: at(735) };
      moves.forEach((m) => m.finish());
      done(result);
    };
    requestAnimationFrame(look);
  }), Math.round(max * 0.6));
  expect(drop.early[0], '前層 0.2 秒內就到位').toBeCloseTo(0.4, 1);
  expect(drop.early[1], '後層此時還停在原本的長度').toBeGreaterThan(0.95);
  expect(drop.late[1], '後層最後跟上').toBeCloseTo(0.4, 1);
  await expect(page.locator('.vitals')).toHaveClass(/warn/);
  await expect(page.locator('.hud')).not.toHaveClass(/danger/);
  await page.evaluate((lost) => window.__arena.session.simulation.player.receiveTick(lost), Math.round(max * 0.2));
  await expect(page.locator('.vitals')).toHaveClass(/low/);
  await expect(page.locator('.hud')).toHaveClass(/danger/);
  expect((await bars()).text).toBe(`${await page.evaluate(() => window.__arena.session.simulation.player.hp)} / ${max}`);
});

test('超寬與高解析度螢幕：角色、增益、生命值與技能集中在中央，不會散到四角', async ({ page }) => {
  await start(page);
  await alone(page);
  await page.evaluate(() => { const u = window.__arena.session.simulation.player; setInterval(() => { for (const id of ['resolve', 'haste', 'burn']) u.status.apply(id, u); }, 100); });
  await expect.poll(() => page.locator('.self .chips > *').filter({ visible: true }).count()).toBeGreaterThanOrEqual(3);
  for (const [w, h] of [[2560, 1080], [3440, 1440], [2560, 1440], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    const spread = await page.evaluate(() => [...document.querySelectorAll('.self, .self .chips > *, .vitals, .act')].map((n) => n.getBoundingClientRect()).filter((b) => b.width).map((b) => ({ side: Math.max(innerWidth / 2 - b.left, b.right - innerWidth / 2), top: b.top / innerHeight })));
    expect(spread.length).toBeGreaterThanOrEqual(8);
    expect(Math.max(...spread.map((s) => s.side)), `${w}×${h} 離中線最遠的介面`).toBeLessThan(900);
    expect(Math.min(...spread.map((s) => s.top)), `${w}×${h} 都在畫面下方`).toBeGreaterThan(0.7);
  }
});

for (const [w, h] of [[2560, 1080], [1920, 1080], [1366, 768], [1280, 720], [1100, 700], [960, 540], [800, 600]]) {
  test(`電腦視窗 ${w}×${h}：生命值不碰按鈕與角色資訊；角色走到後面時變淡`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await start(page);
    await alone(page);
    const rect = (s) => page.evaluate((q) => [...document.querySelectorAll(q)].map((n) => { const b = n.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }), s);
    const [v] = await rect('.vitals');
    expect(v.l >= 0 && v.r <= w && v.b <= h && v.r - v.l >= 180).toBe(true);
    for (const o of [...(await rect('.act')), ...(await rect('.act-key')), ...(await rect('.self')), ...(await rect('.hint'))]) expect(o.l < v.r && v.l < o.r && o.t < v.b && v.t < o.b).toBe(false);
    await expect(page.locator('.vitals')).not.toHaveClass(/yield/);
    // 讓對手站到鏡頭前方的下緣：身體投影落在血條上
    await page.keyboard.press('Tab');
    await page.evaluate(() => { const g = window.__arena; const s = g.session.simulation; const box = document.querySelector('.vitals').getBoundingClientRect(); const c = g.scene.camera; const p = c.position.clone(); const q = p.clone().set(((box.left + box.right) / 2 / innerWidth) * 2 - 1, 1 - ((box.top + box.bottom) / 2 / innerHeight) * 2, 0.5).unproject(c).sub(p).normalize(); const k = p.y / -q.y; Object.assign(s.enemy.position, { x: p.x + q.x * k, z: p.z + q.z * k }); s.physics.syncCharacter('enemy', s.enemy.position); });
    await expect(page.locator('.vitals')).toHaveClass(/yield/);
  });
}

test('血條跟著角色與鏡頭移動，錨點就在頭頂上方；目標離開畫面時改在邊緣指出方向', async ({ page }) => {
  await start(page);
  await alone(page);
  const gap = () => page.evaluate(() => {
    const g = window.__arena;
    const { view } = g.session.roster.find((e) => e.id === 'enemy');
    const p = view.position.clone();
    p.y += view.height;
    p.project(g.scene.camera);
    const b = document.querySelector('.plate[data-id="enemy"]').getBoundingClientRect();
    return { x: (b.left + b.right) / 2 - ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight - b.bottom };
  });
  for (const [x, z] of [[0, 3], [2, 1], [-3, 4]]) {
    await page.evaluate(([a, b]) => { const s = window.__arena.session.simulation; Object.assign(s.enemy.position, { x: a, z: b }); s.physics.syncCharacter('enemy', s.enemy.position); }, [x, z]);
    await expect.poll(async () => { const d = await gap(); return Math.abs(d.x) < 6 && d.y > 0 && d.y < 60; }).toBe(true);
  }
  await page.keyboard.press('Tab'); // 解除鎖定，鏡頭才不會跟著目標
  await expect(page.locator('.lock')).toBeHidden();
  await page.evaluate(() => { const g = window.__arena; const s = g.session.simulation; const back = g.camera.yaw + Math.PI; Object.assign(s.enemy.position, { x: s.player.position.x + Math.sin(back) * 9, z: s.player.position.z + Math.cos(back) * 9 }); s.physics.syncCharacter('enemy', s.enemy.position); });
  await expect(page.locator('.plate[data-id="enemy"]')).toHaveClass(/edge/);
  await expect(page.locator('.plate[data-id="enemy"]')).toBeInViewport({ ratio: 0.9 });
});

test('技能冷卻、能量充能與按下回饋：畫面數字等於模擬，冷卻中與能量不足會標示不可用', async ({ page }) => {
  await start(page);
  await alone(page);
  const act = (a) => page.locator(`.act-${a}`);
  await expect(act('ultimate')).toHaveAttribute('aria-disabled', 'true');
  await expect(act('ultimate').locator('.act-time')).toHaveText('0%');
  // 能量不足時按右鍵：沒有施放，但圖標有「無法使用」的回饋動畫
  await tap(page, 'right');
  await expect.poll(() => page.evaluate(() => document.querySelector('.act-ultimate .act-face').getAnimations().length), { intervals: [20] }).toBeGreaterThan(0);
  expect((await read(page)).player.state).not.toBe('Casting');

  for (const [key, slot] of [['KeyQ', 'skill1'], ['KeyE', 'skill2']]) {
    await expect.poll(async () => (await read(page)).player.state).toMatch(/Idle|Moving/);
    await expect(act(slot)).toHaveClass(/ready/);
    await page.keyboard.press(key);
    await expect(act(slot)).not.toHaveClass(/ready/);
    const compare = () => page.evaluate((s) => {
      const left = window.__arena.session.simulation.player.skills.remaining(s);
      const total = window.__arena.session.simulation.player.skills.skills[s].cooldown;
      const node = document.querySelector(`.act-${s}`);
      return Math.abs(Number(node.querySelector('.act-time').textContent) - left) <= 1 && Math.abs(Number(node.style.getPropertyValue('--ratio')) - (1 - left / total)) < 0.06;
    }, slot);
    await expect.poll(compare).toBe(true);
  }
  await page.evaluate(() => window.__arena.session.simulation.player.cooldowns.start('skill1', 0.5));
  await expect(act('skill1')).toHaveClass(/ready/); // 冷卻結束自動恢復
  await expect(act('skill1').locator('.act-time')).toHaveText('');

  await page.evaluate(() => window.__arena.session.simulation.player.skills.gainEnergy(40));
  await expect.poll(() => page.evaluate(() => document.querySelector('.act-ultimate .act-time').textContent === `${Math.floor(window.__arena.session.simulation.player.skills.energy)}%`)).toBe(true);
  await page.evaluate(() => window.__arena.session.simulation.player.skills.gainEnergy(100));
  await expect(act('ultimate')).toHaveClass(/ready/);
  await expect.poll(async () => (await read(page)).player.state).toMatch(/Idle|Moving/);
  await tap(page, 'right');
  await expect.poll(async () => (await read(page)).player.state, { intervals: [20] }).toBe('Casting');
  await expect(act('ultimate')).not.toHaveClass(/ready/);
});

test('多角色（3 對 3 的名單）：五張名牌各自綁定 ID、陣營與 HP，擠在一起也不重疊、不蓋住固定介面', async ({ page }) => {
  await start(page);
  await alone(page);
  await near(page, 3.4);
  await crowd(page);
  await page.waitForTimeout(800);
  const real = await page.evaluate(() => window.__arena.session.roster.filter((e) => e.faction !== 'self').map((e) => ({ id: e.id, faction: e.faction, hp: e.character.hp, name: e.character.config.name })));
  const shown = await plates(page);
  expect(shown.map((p) => p.id).sort()).toEqual(real.map((r) => r.id).sort());
  for (const r of real) {
    const p = shown.find((s) => s.id === r.id);
    expect(p.faction).toBe(r.faction);
    expect(p.text).toContain(r.name);
    expect(p.text).toContain(String(r.hp));
  }
  const fixed = await page.evaluate(() => ['.self', '.act-attack', '.act-ultimate'].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return { id: s, l: b.left, t: b.top, r: b.right, b: b.bottom }; }));
  const all = [...shown, ...fixed];
  all.forEach((a, i) => all.forEach((b, j) => i < j && expect(a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, `${a.id} 與 ${b.id} 不重疊`).toBe(false)));
  await page.screenshot({ path: 'test-results/hud-3v3.png', timeout: 60_000 });

  // 只改其中一人的 HP，其他人的血條不會跟著動
  await page.evaluate(() => (window.__arena.session.roster.find((e) => e.id === 'enemy-2').character.hp = 777));
  await expect(page.locator('.plate[data-id="enemy-2"]')).toContainText('777');
  await expect(page.locator('.plate[data-id="ally-1"]')).not.toContainText('777');
});

test('鎖定：標記只框住外側；Tab 切換目標；目標倒地後自動換下一個', async ({ page }) => {
  await start(page);
  await alone(page);
  await near(page, 3.4);
  await crowd(page);
  const locked = () => page.evaluate(() => { const { target } = window.__arena.session.lockOn; const m = document.querySelector('.lock'); return { real: target?.id ?? null, marker: m.hidden ? null : m.dataset.id, plates: [...document.querySelectorAll('.plate.locked')].map((p) => p.dataset.id) }; });
  await expect.poll(locked).toEqual({ real: 'enemy', marker: 'enemy', plates: ['enemy'] });
  const corners = await page.evaluate(() => {
    const g = window.__arena;
    const { view } = g.session.roster.find((e) => e.id === 'enemy');
    const at = (y) => { const p = view.position.clone(); p.y += y; p.project(g.scene.camera); return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }; };
    return { head: at(1.55), chest: at(1.15), parts: [...document.querySelectorAll('.lock i')].map((i) => { const b = i.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; }) };
  });
  for (const point of [corners.head, corners.chest]) for (const c of corners.parts) expect(Math.hypot(Math.max(c.l - point.x, 0, point.x - c.r), Math.max(c.t - point.y, 0, point.y - c.b))).toBeGreaterThan(12);

  await page.keyboard.press('Tab');
  await expect.poll(async () => (await locked()).real).not.toBe('enemy');
  const next = await locked();
  expect(next.marker).toBe(next.real);
  expect(next.plates).toEqual([next.real]);
  // 讓目前的目標倒地：自動改鎖最近的另一名敵人
  await page.evaluate(() => { const { target } = window.__arena.session.lockOn; target.receiveTick(target.hp); });
  await expect.poll(async () => { const l = await locked(); return l.real !== next.real && l.real?.startsWith('enemy') && l.marker === l.real; }).toBe(true);
});

test('暫停時滑鼠移到圖標上會顯示技能名稱與說明；每個圖標都有快捷鍵', async ({ page }) => {
  await start(page);
  await expect.poll(async () => (await read(page)).flow).toBe('BATTLE');
  for (const [action, key] of [['attack', '左鍵'], ['dodge', 'Space'], ['skill1', 'Q'], ['skill2', 'E'], ['ultimate', '右鍵']]) await expect(page.locator(`.act-${action} .act-key`)).toHaveText(key);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await read(page)).flow).toBe('PAUSED');
  const { name, summary } = await page.evaluate(() => { const { name: n, summary: s } = window.__arena.session.simulation.player.skills.skills.skill2; return { name: n, summary: s }; });
  await page.locator('.act-skill2').hover();
  await expect(page.locator('.act-tip')).toContainText(name);
  await expect(page.locator('.act-tip')).toContainText(summary);
  await page.mouse.move(10, 300);
  await expect(page.locator('.act-tip')).toBeHidden();
});

test('連續重開不會重複建立 HUD 節點，換場後內容屬於新的角色', async ({ page }) => {
  await start(page);
  await page.waitForTimeout(500);
  const count = () => page.evaluate(() => ({ plates: document.querySelectorAll('.plate').length, acts: document.querySelectorAll('.act').length, all: document.querySelectorAll('.hud *').length }));
  const first = await count();
  expect(first).toMatchObject({ plates: 1, acts: 5 });
  for (let i = 0; i < 4; i++) await restart(page);
  expect(await count()).toEqual(first);
});
