import { connect, createServer } from 'node:net';
import { expect, firefox, test, webkit } from '@playwright/test';
import { center, createFingers } from './helpers.js';

/**
 * 真人對戰流程：兩個互相獨立的瀏覽器環境（各自的儲存空間與連線）連到真正的對戰伺服器，
 * 所有操作都從畫面上的按鈕、鍵盤、滑鼠或觸控事件送出。
 * 操作者是自動化程式，不是真人；同一台機器，網路延遲接近 0（另有一項加入延遲）。
 */
const SERVER = 'ws://127.0.0.1:8787/ws';
const PC = { viewport: { width: 960, height: 540 } };
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
/** E2E_ART=1：改用新模型與新畫面，並讓雙方都選焰心・阿爾（只適用於「手機對電腦」「手機對手機」兩項） */
const ART = Boolean(process.env.E2E_ART);
const FIGHT = 400_000; // 兩個沒有顯示卡的瀏覽器擠在同一台機器，打完一場要好幾分鐘
const contexts = [];
test.describe.configure({ timeout: 600_000 });
const problems = [];

async function open(browser, kind, name, server = SERVER, limit = 40_000) {
  const context = await browser.newContext(kind);
  contexts.push(context);
  // 測試機沒有顯示卡，兩個瀏覽器同時軟體渲染會慢到每秒不到一幀；只降低渲染解析度，介面與戰鬥都不變
  await context.addInitScript(() => {
    try { localStorage.setItem('arena-combat.fullscreen', 'off'); } catch { /* 空白頁 */ } // 模擬器在全螢幕時不能改變尺寸；全螢幕本身在 touch.spec.js 測
    const timer = setInterval(() => {
      const scene = window.__arena?.scene;
      if (!scene) return;
      clearInterval(timer);
      scene.adaptive = false;
      scene.ratio = 0.3;
      scene.resize();
    }, 10);
  });
  const page = await context.newPage();
  page.phone = kind === PHONE;
  page.on('pageerror', (e) => problems.push(`${name} pageerror: ${e.message}`));
  await page.goto(`/?debug&server=${server}`);
  const failed = page.locator('.screen.error');
  await expect(page.getByRole('button', { name: '真人 1V1' }).or(failed)).toBeVisible({ timeout: 90_000 }); // 三個頁面同時軟體渲染時載入很慢
  if (await failed.count()) throw new Error(`${name}：${await failed.textContent()}`);
  await press(page, '真人 1V1');
  await page.locator('#player-name').fill(name);
  await expect(page.getByRole('button', { name: '公開配對' })).toBeEnabled({ timeout: limit });
  return page;
}
const press = (page, name) => { const b = page.getByRole('button', { name, exact: true }); return page.phone ? b.tap() : b.click(); };
const view = (page) => page.evaluate(() => {
  if (!window.__arena?.session) return { flow: null, tick: 0 }; // 剛重新整理，遊戲還沒建立完成
  const { state, session, online, countdown } = window.__arena;
  const pick = (c) => ({ name: c.config.name, hp: c.hp, max: c.stats.maxHp, x: c.position.x, z: c.position.z, facing: c.facing, state: c.state.current, energy: c.skills.energy, alive: c.isAlive });
  return { flow: countdown.active && state.is('BATTLE') ? 'COUNTDOWN' : state.current, tick: online.playback?.tick ?? 0, corrections: online.playback?.corrections ?? 0, left: pick(session.simulation.player), right: pick(session.simulation.enemy), mine: pick(session.local) };
});
const flow = (page, wanted, timeout = 60_000) => expect.poll(async () => (await view(page)).flow, { timeout }).toBe(wanted);

async function privateRoom(a, b) {
  await press(a, '建立私人房間');
  await expect(a.locator('.room-code')).toHaveText(/^[A-Z2-9]{5}$/); // 代碼由伺服器給，要等它回來
  const code = await a.locator('.room-code').textContent();
  await b.getByPlaceholder('房間代碼').fill(code.toLowerCase());
  await press(b, '加入');
  await expect(a.locator('.seats li')).toHaveCount(2);
  await expect(a.locator('.seats')).toContainText('選擇角色中');
  return code;
}
async function fight(a, b, wanted) {
  const picks = ART ? ['fire_sword_male', 'fire_sword_male'] : wanted;
  for (const [page, pick] of [[a, picks[0]], [b, picks[1]]]) {
    await page.locator('#character').selectOption(pick);
    // 後準備的人一按下就開始載入戰場，慢的測試機會卡住畫面十秒以上，點擊要等它忙完才回報
    const ready = page.getByRole('button', { name: '準備', exact: true });
    await (page.phone ? ready.tap({ timeout: 60_000 }) : ready.click({ timeout: 60_000 }));
  }
  await Promise.all([flow(a, 'BATTLE'), flow(b, 'BATTLE')]);
  await Promise.all([a, b].map((p) => expect.poll(async () => (await view(p)).tick).toBeGreaterThan(30)));
  if (ART) for (const p of [a, b]) expect(await p.evaluate(() => window.__arena.session.views.map((v) => Boolean(v.model.createClips)))).toEqual([true, true]); // 兩邊畫面上的雙方都是新模型
}
/** 同一步的狀態必須相同：兩邊播放進度不同，所以比對各自記下的同一個時刻 */
const record = (page) => page.evaluate(() => {
  const { online, session } = window.__arena;
  const sim = session.simulation;
  window.__log = {};
  const step = sim.step.bind(sim);
  sim.step = (dt) => { step(dt); if (online.playback?.isOver) return; /* 結束後各自播放倒地動作，步數不再前進，不能比對 */ const t = online.playback?.tick; if (t % 10 === 0) window.__log[t] = sim.characters.map((c) => [c.position.x, c.position.z, c.facing, c.hp, c.skills.energy, c.state.current]); };
});
async function compare(a, b) {
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(() => window.__log)));
  const shared = Object.keys(x).filter((t) => y[t]);
  expect(shared.length).toBeGreaterThan(10);
  for (const t of shared) expect(y[t], `第 ${t} 步`).toEqual(x[t]);
  return shared.length;
}
/**
 * 每一幀 HUD 更新後，記下「畫面上的 HP 文字」與「該步的模擬 HP」。
 * 模擬的 HP 每 0.1 秒由伺服器的權威狀態校正，所以畫面等於模擬，就等於伺服器。
 */
const watchHud = (page) => page.evaluate(() => {
  const g = window.__arena;
  const { hud } = g.ui;
  const update = hud.update.bind(hud);
  window.__hud = { frames: 0, wrong: [], shown: {}, steps: {} };
  // 每一步的 HP 都記下來：慢的機器每秒只畫幾幀，兩邊很少剛好畫到同一步，所以拿對方的逐步紀錄來比
  const sim = g.session.simulation;
  const step = sim.step.bind(sim);
  sim.step = (dt) => { step(dt); if (!g.online.playback?.isOver) window.__hud.steps[g.online.playback.tick + 1] = Object.fromEntries(sim.characters.map((c) => [c.id, Math.ceil(c.hp - 1e-6)])); };
  hud.update = (...args) => {
    update(...args);
    const { local, foe } = g.session;
    const read = (s) => parseInt(document.querySelector(s).textContent, 10) || 0;
    const now = { [local.id]: read('.vitals-hp'), [foe.id]: read(`.plate[data-id="${foe.id}"] .plate-hp`) };
    window.__hud.frames += 1;
    if (now[local.id] !== Math.ceil(local.hp - 1e-6) || now[foe.id] !== Math.ceil(foe.hp - 1e-6)) window.__hud.wrong.push([g.online.playback?.tick, now, local.hp, foe.hp]);
    if (g.online.playback && !g.online.playback.isOver) window.__hud.shown[g.online.playback.tick] = now;
  };
});
async function checkHud(a, b) {
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(() => window.__hud)));
  for (const h of [x, y]) {
    expect(h.frames).toBeGreaterThan(20);
    expect(h.wrong).toEqual([]);
  }
  for (const [mine, other] of [[x, y], [y, x]]) {
    const ticks = Object.keys(mine.shown).filter((t) => other.steps[t]);
    expect(ticks.length).toBeGreaterThan(20);
    for (const t of ticks) expect(mine.shown[t], `第 ${t} 步：畫面上的 HP 與另一名玩家那邊相同`).toEqual(other.steps[t]);
  }
  expect(new Set(Object.values(x.shown).map((v) => JSON.stringify(v))).size).toBeGreaterThan(3); // HP 真的有變化
}
/** 走向對手並連續普攻，直到結束 */
async function hunt(page) {
  await page.keyboard.down('KeyW');
  while ((await view(page)).flow === 'BATTLE' && !page.isClosed()) {
    await Promise.all([page.mouse.down(), page.mouse.up()]);
    await page.keyboard.press('KeyQ');
    await Promise.all([page.mouse.down({ button: 'right' }), page.mouse.up({ button: 'right' })]); // 能量滿了才會真的施放
    await page.waitForTimeout(120);
  }
  await page.keyboard.up('KeyW');
}
async function huntTouch(page) {
  const fingers = await createFingers(page);
  const stick = await center(page, '.stick-base');
  const attack = await center(page, '.act-attack');
  const skill = await center(page, '.act-skill1');
  const ultimate = await center(page, '.act-ultimate');
  await fingers.down(1, ...stick);
  await fingers.move(1, stick[0], stick[1] - 50);
  while ((await view(page)).flow === 'BATTLE') {
    await fingers.tap(2, ...attack);
    await fingers.tap(3, ...skill);
    await fingers.tap(4, ...ultimate);
    await page.waitForTimeout(120);
  }
}

test.afterEach(async () => {
  for (const c of contexts.splice(0)) await c.close();
  expect(problems.splice(0)).toEqual([]);
});

test('電腦對電腦：私人房間 → 選角準備 → 對戰 → 雙方結果一致 → 返回大廳', async ({ browser }) => {
  const [a, b] = [await open(browser, PC, '小甲'), await open(browser, PC, '小乙')];
  await privateRoom(a, b);
  await fight(a, b, ['fire_greatsword_male', 'wind_daggers_female']);
  const [va, vb] = [await view(a), await view(b)];
  expect([va.left.name, va.right.name]).toEqual([vb.left.name, vb.right.name]); // 看到的是同樣兩名角色
  expect(va.mine.name).not.toBe(vb.mine.name); // 各自操作自己的
  await expect(a.locator('.hud .self')).toContainText('小甲');
  await expect(a.locator('.hud .plate[data-faction="enemy"]')).toContainText('小乙');
  await expect(b.locator('.hud .self')).toContainText('小乙');
  await expect(b.locator('.hud .plate[data-faction="enemy"]')).toContainText('小甲');
  await Promise.all([record(a), record(b), watchHud(a), watchHud(b)]);
  expect(await a.evaluate(() => getComputedStyle(document.querySelector('.hud')).backgroundImage)).toMatch(/^radial-gradient\(700px 180px at 50% 100%, (?!.*gradient)/); // 只有下方中央的襯底；大廳的暗色背景不能留在戰鬥畫面上
  await b.screenshot({ path: 'test-results/online-pc.png', timeout: 60_000 });
  await Promise.all([hunt(a), flow(b, 'DEFEAT', FIGHT)]);
  await flow(a, 'VICTORY');
  await expect(a.locator('.result')).toContainText('勝利者');
  await expect(a.locator('.result')).toContainText('小甲');
  await expect(b.locator('.result')).toContainText('失敗者');
  const [ea, eb] = [await view(a), await view(b)];
  expect([ea.left.alive, ea.right.alive]).toEqual([true, false]);
  expect([eb.left.hp, eb.right.hp]).toEqual([ea.left.hp, 0]);
  expect([ea.corrections, eb.corrections]).toEqual([0, 0]);
  await compare(a, b);
  await checkHud(a, b);
  await a.screenshot({ path: 'test-results/online-result.png', timeout: 60_000 });
  await press(a, '返回大廳');
  await expect(a.getByRole('button', { name: '公開配對' })).toBeEnabled();
  await press(b, '返回大廳');
  await privateRoom(b, a); // 可以立刻再開一場
});

test('手機對電腦：公開配對，手機用觸控打贏，雙方同步', async ({ browser }) => {
  const [phone, pc] = [await open(browser, PHONE, '手機'), await open(browser, PC, '電腦')];
  await press(phone, '公開配對');
  await expect(phone.locator('.searching')).toBeVisible();
  await press(pc, '公開配對');
  await expect(pc.locator('.seats')).toContainText('手機');
  await fight(phone, pc, ['thunder_sword_female', 'earth_axe_male']);
  await Promise.all([record(phone), record(pc)]);
  await phone.screenshot({ path: 'test-results/online-phone.png', timeout: 60_000 });
  await Promise.all([huntTouch(phone), flow(pc, 'DEFEAT', FIGHT)]);
  await flow(phone, 'VICTORY');
  await compare(phone, pc);
  await phone.screenshot({ path: 'test-results/online-phone-result.png', timeout: 60_000 });
});

test('手機對手機：雙方同時移動與攻擊，雙方同步', async ({ browser }) => {
  const [a, b] = [await open(browser, PHONE, '手機甲'), await open(browser, PHONE, '手機乙')];
  await privateRoom(a, b);
  await fight(a, b, ['water_sword_female', 'physical_axe_male']);
  for (const p of [a, b]) expect(await p.evaluate(() => window.__arena.scene.arena.home.visible)).toBe(false); // 真人對戰用天穹鬥技場
  await Promise.all([record(a), record(b)]);
  await Promise.all([huntTouch(a), huntTouch(b)]);
  await Promise.all([a, b].map((p) => expect.poll(async () => (await view(p)).flow).toMatch(/VICTORY|DEFEAT|DRAW/)));
  await compare(a, b);
  const outcomes = [(await view(a)).flow, (await view(b)).flow].sort();
  expect([['DEFEAT', 'VICTORY'], ['DRAW', 'DRAW']]).toContainEqual(outcomes);
});

test('斷線：對手看到倒數；重新整理頁面會自動接回同一場；離開則對手獲勝', async ({ browser }) => {
  const [a, b] = [await open(browser, PC, '小甲'), await open(browser, PC, '小乙')];
  await privateRoom(a, b);
  await fight(a, b, ['wind_sword_male', 'water_bow_female']);
  await b.keyboard.press('KeyA', { delay: 600 });
  await b.goto('about:blank');
  await expect(a.locator('.hud .status')).toContainText('對手斷線');
  const paused = (await view(a)).tick;
  await a.waitForTimeout(1500);
  expect((await view(a)).tick).toBeLessThanOrEqual(paused + 12); // 對手不在時戰鬥暫停
  await b.goto(`/?debug&server=${SERVER}`);
  await flow(b, 'BATTLE', 90_000); // 整頁重新載入，和第一次開啟用同樣的上限
  await expect.poll(async () => (await view(b)).tick, { timeout: 60_000 }).toBeGreaterThan(paused + 60);
  const [va, vb] = [await view(a), await view(b)];
  expect(vb.right.hp).toBe(va.right.hp);
  expect(vb.corrections).toBe(0);
  await expect(a.locator('.hud .status')).not.toContainText('斷線');
  // 切到別的分頁：立刻放開移動，不會繼續走；對戰不暫停
  await b.keyboard.down('KeyW');
  await b.waitForTimeout(800);
  await b.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(b.getByRole('button', { name: '認輸並離開' })).toBeVisible();
  await expect.poll(async () => (await view(a)).right.state).toBe('Idle');
  await b.keyboard.up('KeyW');
  const running = (await view(a)).tick;
  await expect.poll(async () => (await view(a)).tick).toBeGreaterThan(running + 30);
  await press(b, '認輸並離開');
  await flow(a, 'VICTORY');
  await expect(a.locator('.result')).toContainText('有玩家離開');
  await flow(b, 'DEFEAT');
});

test('網路中斷幾秒後自動重連，畫面不用重新載入', async ({ browser }) => {
  const [a, b] = [await open(browser, PC, '小甲'), await open(browser, PC, '小乙')];
  await privateRoom(a, b);
  await fight(a, b, ['earth_sword_female', 'fire_bow_male']);
  await Promise.all([record(a), record(b)]);
  await b.evaluate(() => { window.__arena.online.client.resync(); });
  await expect(a.locator('.hud .status')).toContainText(/對手斷線|戰鬥|對戰|網路不穩/); // 每秒只有一兩幀的測試機，幀距本身就會被判為不穩
  const tick = (await view(b)).tick;
  await expect.poll(async () => (await view(b)).tick, { timeout: 60_000 }).toBeGreaterThan(tick + 200);
  await b.keyboard.press('KeyW', { delay: 500 });
  await compare(a, b);
  expect((await view(b)).flow).toBe('BATTLE');
});

test('房間已滿時第三人不能加入，也看得到原因', async ({ browser }) => {
  const [a, b] = [await open(browser, PC, '小甲'), await open(browser, PC, '小乙')];
  const code = await privateRoom(a, b);
  await Promise.all([a, b].map((p) => p.evaluate(() => window.__arena.loop.stop()))); // 這兩頁不必再畫，讓第三頁載入得完
  const c = await open(browser, PC, '小丙');
  await c.getByPlaceholder('房間代碼').fill(code);
  await press(c, '加入');
  await expect(c.locator('.screen.online .online-message')).toContainText('滿');
  await expect(a.locator('.seats')).not.toContainText('小丙');
});

test('加入 80±30 毫秒單向延遲（來回約 160 毫秒）仍同步，不需要修正', async ({ browser }) => {
  // 真的把每個封包延後送出，並維持順序，像一般網路
  const relay = createServer((near) => {
    const far = connect(8787, '127.0.0.1');
    for (const [from, to] of [[near, far], [far, near]]) {
      const waiting = []; // 依序送出：TCP 不會對調順序
      const flush = () => {
        while (waiting[0]?.due <= Date.now()) { const { data } = waiting.shift(); if (to.writable) to.write(data); }
        if (waiting.length) setTimeout(flush, waiting[0].due - Date.now() + 1); // 計時器可能提早觸發，沒送完就再排一次
      };
      from.on('data', (data) => {
        const due = Math.max(waiting.at(-1)?.due ?? 0, Date.now() + 80 + (Math.random() * 60 - 30));
        waiting.push({ due, data });
        setTimeout(flush, due - Date.now() + 1);
      });
      from.on('close', () => to.destroy());
      from.on('error', () => to.destroy());
    }
  });
  await new Promise((r) => relay.listen(0, '127.0.0.1', r));
  const far = `ws://127.0.0.1:${relay.address().port}/ws`;
  const [a, b] = [await open(browser, PC, '遠端', far), await open(browser, PC, '本地')];
  await privateRoom(a, b);
  await fight(a, b, ['thunder_daggers_male', 'fire_axe_female']);
  await Promise.all([record(a), record(b)]);
  await a.keyboard.down('KeyW');
  await b.keyboard.down('KeyW');
  for (let i = 0; i < 25; i++) {
    await Promise.all([a, b].map((p) => Promise.all([p.mouse.down(), p.mouse.up()])));
    await a.waitForTimeout(200);
  }
  await compare(a, b);
  expect((await view(a)).corrections).toBe(0);
  expect(await a.evaluate(() => window.__arena.online.client.latency)).toBeGreaterThan(100);
  relay.close();
});

/** Firefox 在無畫面模式下常沒有 WebGL，有虛擬螢幕（DISPLAY）時改用一般視窗 */
/** 每 10 步記下雙方本體與所有分身，以及是否放過大招 */
const recordClones = (page) => page.evaluate(() => {
  const { online, session } = window.__arena;
  const sim = session.simulation;
  const log = (window.__clones = { steps: {}, most: 0, ultimate: false });
  const step = sim.step.bind(sim);
  sim.step = (dt) => {
    step(dt);
    if (!online.playback || online.playback.isOver) return;
    const { tick } = online.playback;
    log.most = Math.max(log.most, sim.clones.list.length);
    log.ultimate ||= sim.characters.some((c) => c.attack?.def.id === 'alice_u');
    if (tick % 10 === 0) log.steps[tick] = [sim.characters.map((c) => [c.position.x, c.position.z, c.hp]), sim.clones.list.map((c) => [c.id, c.position.x, c.position.z, c.hp, c.age])];
  };
});
/** 雙方都用艾莉絲互打，直到分身成群、也放過大招；兩邊畫面上的每個分身都必須相同 */
async function cloneBattle(a, b) {
  await privateRoom(a, b);
  await fight(a, b, ['physical_sword_female', 'physical_sword_female']);
  await Promise.all([recordClones(a), recordClones(b)]);
  const until = Date.now() + FIGHT;
  const seen = (page) => page.evaluate(() => window.__clones.most >= 4 && window.__clones.ultimate);
  const play = async (page) => {
    await page.keyboard.down('KeyW');
    while (Date.now() < until && (await view(page)).flow === 'BATTLE' && !(await Promise.all([a, b].map(seen))).every(Boolean)) {
      await Promise.all([page.mouse.down(), page.mouse.up()]);
      await page.keyboard.press('KeyQ');
      await page.keyboard.press('KeyE');
      await Promise.all([page.mouse.down({ button: 'right' }), page.mouse.up({ button: 'right' })]);
      await page.waitForTimeout(120);
    }
    await page.keyboard.up('KeyW');
  };
  await Promise.all([play(a), play(b)]);
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(() => window.__clones)));
  expect([x.most >= 4, x.ultimate, y.most >= 4, y.ultimate]).toEqual([true, true, true, true]);
  const shared = Object.keys(x.steps).filter((t) => y.steps[t]);
  const crowded = shared.filter((t) => x.steps[t][1].length > 0);
  expect(crowded.length).toBeGreaterThan(10);
  for (const t of shared) expect(y.steps[t], `第 ${t} 步`).toEqual(x.steps[t]);
  expect([(await view(a)).corrections, (await view(b)).corrections]).toEqual([0, 0]);
  console.log(`比對 ${shared.length} 個時刻，其中 ${crowded.length} 個有分身，最多同時 ${x.most} 個，全部相同`);
}

/** 每 10 步記下雙方的狀態、冰封、飛行中的箭與地上的打擊；冰封、擋下攻擊、破冰各發生在第幾步也記下 */
const recordIce = (page) => page.evaluate(() => {
  const { online, session } = window.__arena;
  const sim = session.simulation;
  const { hazards, events } = { hazards: sim.combat.hazards, events: sim.events };
  const log = (window.__ice = { steps: {}, events: {}, seen: {} });
  const note = (kind, who) => { const { tick } = online.playback ?? {}; if (!online.playback || online.playback.isOver) return; (log.events[tick] ??= []).push([kind, who.id]); log.seen[kind] = (log.seen[kind] ?? 0) + 1; };
  events.on('encased', ({ character }) => note('encased', character));
  events.on('shielded', ({ target }) => note('shielded', target));
  events.on('iceBroken', ({ character }) => note('iceBroken', character));
  const step = sim.step.bind(sim);
  sim.step = (dt) => {
    step(dt);
    if (!online.playback || online.playback.isOver) return;
    const { tick } = online.playback;
    log.last = tick;
    const at = (o) => [o.position.x, o.position.z];
    if (tick % 10 === 0) log.steps[tick] = [sim.characters.map((c) => [...at(c), c.hp, c.isEncased]), hazards.projectiles.map(at), hazards.strikes.map(at)];
  };
});
/** 雙方都用艾莎互射，直到出現冰封、冰擋下攻擊與破冰；兩邊必須在同一步發生、結果相同 */
async function iceBattle(a, b) {
  await privateRoom(a, b);
  await fight(a, b, ['water_bow_female', 'water_bow_female']);
  await Promise.all([recordIce(a), recordIce(b)]);
  const from = Math.max((await view(a)).tick, (await view(b)).tick) + 1; // 兩邊都開始記錄之後才比對
  const until = Date.now() + FIGHT;
  const seen = (page) => page.evaluate(() => ['encased', 'shielded', 'iceBroken'].every((k) => window.__ice.seen[k] > 0));
  const play = async (page) => {
    while (Date.now() < until && (await view(page)).flow === 'BATTLE' && !(await Promise.all([a, b].map(seen))).every(Boolean)) {
      await Promise.all([page.mouse.down(), page.mouse.up()]);
      await page.keyboard.press('KeyQ');
      await page.keyboard.press('KeyE');
      await Promise.all([page.mouse.down({ button: 'right' }), page.mouse.up({ button: 'right' })]);
      await page.waitForTimeout(120);
    }
  };
  await Promise.all([play(a), play(b)]);
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(() => window.__ice)));
  for (const s of [x.seen, y.seen]) expect(Object.keys(s).sort()).toEqual(['encased', 'iceBroken', 'shielded']);
  const shared = Object.keys(x.steps).filter((t) => t >= from && y.steps[t]);
  expect(shared.length).toBeGreaterThan(10);
  expect(shared.filter((t) => x.steps[t][0].some((c) => c[3])).length).toBeGreaterThan(5); // 真的比到冰封中的時刻
  for (const t of shared) expect(y.steps[t], `第 ${t} 步`).toEqual(x.steps[t]);
  const upTo = Math.min(x.last, y.last);
  const happened = (log) => Object.fromEntries(Object.entries(log.events).filter(([t]) => t >= from && t < upTo));
  expect(happened(y)).toEqual(happened(x));
  expect([(await view(a)).corrections, (await view(b)).corrections]).toEqual([0, 0]);
  console.log(`比對 ${shared.length} 個時刻；冰封 ${x.seen.encased} 次、擋下 ${x.seen.shielded} 次、破冰 ${x.seen.iceBroken} 次，全部相同`);
}

test('兩名艾莎對打：雙方畫面上的冰封、擋下攻擊與破冰完全一致', async ({ browser }) => {
  await iceBattle(await open(browser, PC, '小甲'), await open(browser, PC, '小乙'));
});

test('兩名艾莉絲對打：雙方畫面上的分身與大招完全一致', async ({ browser }) => {
  await cloneBattle(await open(browser, PC, '小甲'), await open(browser, PC, '小乙'));
});

for (const [label, engine] of [['Firefox', firefox], ['Safari 核心（WebKit）', webkit]]) {
  test(`不同瀏覽器：Chrome 對 ${label}`, async ({ browser }) => {
    test.skip(!process.env.E2E_ENGINES, '需要安裝 Firefox 與 WebKit，由 CI 執行');
    const other = await engine.launch({ args: [], executablePath: undefined, ...(engine === firefox && { headless: !process.env.DISPLAY, firefoxUserPrefs: { 'webgl.force-enabled': true } }) }) /* 設定檔裡的參數是給 Chrome 的 */;
    try {
      const [a, b] = [await open(browser, PC, 'Chrome'), await open(other, PC, '另一種')];
      await privateRoom(a, b);
      await fight(a, b, ['fire_greatsword_male', 'wind_daggers_female']);
      await Promise.all([record(a), record(b)]);
      await b.keyboard.down('KeyW');
      await Promise.all([hunt(a), flow(b, 'DEFEAT', FIGHT)]);
      await flow(a, 'VICTORY');
      const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(() => window.__log)));
      const shared = Object.keys(x).filter((t) => y[t]);
      expect(shared.length).toBeGreaterThan(10);
      let worst = 0;
      for (const t of shared) for (const i of [0, 1]) worst = Math.max(worst, Math.hypot(x[t][i][0] - y[t][i][0], x[t][i][1] - y[t][i][1]));
      const { corrections } = await view(b);
      console.log(`${label}：比對 ${shared.length} 個時刻，位置最大差距 ${worst.toFixed(4)} 公尺，修正 ${corrections} 個數值`);
      expect(worst).toBe(0); // 模擬只用各核心結果一致的運算，所以連最後一位小數都相同
      expect(corrections).toBe(0);
      const [ea, eb] = [await view(a), await view(b)];
      expect([eb.left.hp, eb.right.hp]).toEqual([ea.left.hp, ea.right.hp]);
    } finally {
      await other.close();
    }
  });

  test(`不同瀏覽器：艾莉絲的分身，Chrome 對 ${label}`, async ({ browser }) => {
    test.skip(!process.env.E2E_ENGINES, '需要安裝 Firefox 與 WebKit，由 CI 執行');
    const other = await engine.launch({ args: [], executablePath: undefined, ...(engine === firefox && { headless: !process.env.DISPLAY, firefoxUserPrefs: { 'webgl.force-enabled': true } }) });
    try {
      await cloneBattle(await open(browser, PC, 'Chrome'), await open(other, PC, '另一種'));
    } finally {
      await other.close();
    }
  });

  test(`不同瀏覽器：艾莎的冰封與破冰，Chrome 對 ${label}`, async ({ browser }) => {
    test.skip(!process.env.E2E_ENGINES, '需要安裝 Firefox 與 WebKit，由 CI 執行');
    const other = await engine.launch({ args: [], executablePath: undefined, ...(engine === firefox && { headless: !process.env.DISPLAY, firefoxUserPrefs: { 'webgl.force-enabled': true } }) });
    try {
      await iceBattle(await open(browser, PC, 'Chrome'), await open(other, PC, '另一種'));
    } finally {
      await other.close();
    }
  });
}

test('連線要求沒有任何回應時，會放棄並自動重試', async ({ browser }) => {
  let tries = 0;
  const flaky = createServer((near) => {
    near.on('error', () => {});
    if (++tries === 1) return; // 第一次收下連線但永遠不回應，像訊號不良時封包遺失
    const far = connect(8787, '127.0.0.1');
    far.on('error', () => near.destroy());
    near.pipe(far).pipe(near);
  });
  await new Promise((r) => flaky.listen(0, '127.0.0.1', r));
  await open(browser, PC, '小甲', `ws://127.0.0.1:${flaky.address().port}/ws`, 60_000);
  expect(tries).toBeGreaterThan(1);
  flaky.close();
});

test('尋找對手時斷線，重新連上後會自動繼續配對', async ({ browser }) => {
  const a = await open(browser, PC, '小甲');
  await press(a, '公開配對');
  await expect(a.locator('.searching')).toBeVisible();
  await a.evaluate(() => window.__arena.online.client.resync());
  await expect(a.locator('.searching')).toBeHidden();
  await expect(a.locator('.searching')).toBeVisible();
  const b = await open(browser, PC, '小乙');
  await press(b, '公開配對');
  await expect(a.locator('.seats')).toContainText('小乙');
});

test('大廳與房間畫面在不同手機解析度都看得到、點得到，沒有超出或互相蓋住', async ({ browser }) => {
  const page = await open(browser, PHONE, '小甲');
  for (const [width, height] of [[568, 320], [667, 375], [740, 360], [844, 390], [932, 430], [1180, 820]]) {
    await page.setViewportSize({ width, height });
    await page.addStyleTag({ content: '#ui { letter-spacing: 0.06em; }' }); // 模擬字比較寬的手機字型
    const inside = async (locator) => {
      const box = await locator.boundingBox();
      expect(box, `${width}x${height}`).not.toBeNull();
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      expect(box.y).toBeGreaterThanOrEqual(-1);
      expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
      expect(box.height).toBeGreaterThanOrEqual(38);
    };
    for (const name of ['公開配對', '建立私人房間', '加入', '返回主選單']) await inside(page.getByRole('button', { name, exact: true }));
    await press(page, '建立私人房間');
    await expect(page.locator('.room-code')).toHaveText(/^[A-Z2-9]{5}$/);
    await inside(page.getByRole('button', { name: '準備', exact: true }));
    await inside(page.getByRole('button', { name: '離開房間' }));
    await page.screenshot({ path: `test-results/room-${width}x${height}.png` });
    await press(page, '離開房間');
    await expect(page.getByRole('button', { name: '公開配對' })).toBeEnabled();
  }
});

test('沒有伺服器時誠實顯示原因，單人模式不受影響', async ({ page }) => {
  await page.goto('/?debug&server=ws://127.0.0.1:9/ws');
  await press(page, '真人 1V1');
  await expect(page.locator('.screen.online .online-message')).toContainText('連不上對戰伺服器');
  await expect(page.getByRole('button', { name: '公開配對' })).toBeDisabled();
  await press(page, '返回主選單');
  await press(page, 'AI 練習');
  await expect(page.getByLabel('對手元素')).toBeVisible();
  await press(page, '開始對戰');
  await flow(page, 'BATTLE');
  await expect.poll(() => page.evaluate(() => window.__arena.session.ai?.state)).toBeTruthy();
});
