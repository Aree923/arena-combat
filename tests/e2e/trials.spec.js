import { expect, firefox, test, webkit } from '@playwright/test';

/**
 * 試煉、收藏、帳號：真的瀏覽器、真的伺服器、真的資料庫引擎（嵌入式 Postgres）。
 * 操作者是自動化程式，不是真人。
 */
const SERVER = 'ws://127.0.0.1:8788/ws';
const PC = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
test.describe.configure({ timeout: 900_000 });
let problems;
test.beforeEach(() => { problems = []; });
const contexts = [];
test.afterEach(async () => { await Promise.all(contexts.splice(0).map((c) => c.close())); expect(problems).toEqual([]); });

async function open(browser, kind = PC) {
  const context = await browser.newContext(kind);
  contexts.push(context);
  await context.addInitScript(() => { const t = setInterval(() => { const s = window.__arena?.scene; if (!s) return; clearInterval(t); s.adaptive = false; s.ratio = 0.3; s.resize(); }, 10); }); // 沒有顯示卡，只降低渲染解析度
  const page = await context.newPage();
  page.phone = kind === PHONE;
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await page.goto(`/?debug&server=${SERVER}`);
  await expect.poll(() => page.evaluate(() => window.__arena?.account.status), { timeout: 90_000 }).toBe('ready');
  return page;
}
const button = (page, name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
const press = (page, name) => (page.phone ? button(page, name).tap() : button(page, name).click());
const pick = (page, selector) => { const l = page.locator(selector).filter({ visible: true }); return page.phone ? l.tap() : l.click(); };
const flow = (page) => page.evaluate(() => { const { state, countdown } = window.__arena; return countdown.active && state.is('BATTLE') ? 'COUNTDOWN' : state.current; });
const temple = (page) => page.evaluate(() => window.__arena.scene.arena.home.visible); // 是否顯示原本的神殿
const profile = (page) => page.evaluate(() => window.__arena.account.profile);

/** 自動操作：輸入來源換成程式，並停止繪圖讓遊戲以真實速度進行；戰鬥、上傳與裁定都走正式流程 */
const autoplay = (page, fight) => page.evaluate((fighting) => {
  const g = window.__arena;
  const { AIController, DIFFICULTY } = window.__arenaTools;
  const real = { input: g.input, render: g.scene.render };
  g.scene.render = () => {};
  const { player, enemy } = g.session.simulation;
  const { combat } = g.session.simulation;
  let now = { x: 0, y: 0, pressed: new Set() };
  if (fighting) {
    const ai = new AIController({ character: player, target: enemy, profile: { ...DIFFICULTY.hard, heavyChance: 0 }, hazards: combat.hazards });
    const think = g.trials.current.step.bind(g.trials.current);
    g.trials.current.step = (_, yaw) => {
      if (g.session.simulation.hitStop <= 0 && !g.session.simulation.outcome) {
        ai.update(1 / 60);
        const c = { ...player.command };
        const a = Math.atan2(enemy.position.x - player.position.x, enemy.position.z - player.position.z);
        now = { x: c.moveZ * Math.sin(a) - c.moveX * Math.cos(a), y: c.moveX * Math.sin(a) + c.moveZ * Math.cos(a), pressed: new Set(['attack', 'dodge', 'skill1', 'skill2', 'ultimate'].filter((k) => c[k])) };
        for (const k of ['attack', 'dodge', 'skill1', 'skill2', 'ultimate']) c[k] = false;
      }
      think({ axis: () => ({ x: now.x, y: now.y }), consume: (k) => now.pressed.delete(k), isHeld: () => false }, yaw);
    };
  }
  window.__stopAuto = () => { g.scene.render = real.render; };
}, fight);

/** 挑戰到贏為止（自動操作也會輸，輸了就按「再次挑戰」） */
async function winFight(page) {
  for (let i = 0; i < 6; i++) {
    await expect.poll(() => flow(page), { timeout: 60_000 }).toBe('BATTLE');
    await autoplay(page, true);
    await expect.poll(() => flow(page), { timeout: 240_000 }).not.toBe('BATTLE');
    await page.evaluate(() => window.__stopAuto());
    if ((await flow(page)) !== 'DEFEAT') return i;
    await expect(page.locator('.verdict')).toHaveText('挑戰已記錄，隨時可以再來。');
    await press(page, '再次挑戰');
  }
  throw new Error('連續六次都沒有獲勝');
}

test('新玩家：自動建立訪客，只有六名基礎角色能用；未解鎖的角色看得到條件但不能出戰', async ({ browser }) => {
  const page = await open(browser);
  const p = await profile(page);
  expect(p.id).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  expect(p.unlocked).toHaveLength(6);
  await expect(page.locator('.player-chip')).toContainText('角色 6／72');
  await press(page, 'AI 練習');
  await expect(page.locator('.collected')).toContainText('已解鎖 6／72');
  const locked = await page.locator('#character option').evaluateAll((list) => list.filter((o) => o.textContent.includes('未解鎖')).length);
  expect(locked).toBe(66);
  await page.locator('#character').selectOption('fire_daggers_male');
  await expect(page.locator('.locked-note')).toContainText('在火之領域以困難或極限擊敗「燼影・卡洛」');
  await expect(button(page, '開始對戰')).toBeDisabled();
  await page.locator('#character').selectOption('thunder_bow_male');
  await expect(button(page, '開始對戰')).toBeEnabled();
  await press(page, '返回');
  await press(page, '角色收藏');
  await expect(page.locator('.collection .card')).toHaveCount(12);
  await pick(page, '.collection .card[data-id="thunder_axe_male"]');
  await expect(button(page, '尚未解鎖')).toBeDisabled();
  await press(page, '前往挑戰');
  await expect(page.locator('.trials .boss-info h3')).toHaveText('雷獄・維克');
});

test('完整循環：打贏 Boss → 伺服器確認 → 解鎖演出 → 立刻可用 → 重新整理後還在 → 在另一個裝置找回', async ({ browser }) => {
  const page = await open(browser);
  await press(page, 'PVE 試煉');
  await expect(page.locator('.region')).toHaveCount(6);
  await pick(page, '.region[data-element="wind"]');
  await expect(page.locator('.trials .card')).toHaveCount(11);
  await pick(page, '.trials .card[data-id="wind_axe_male"]');
  await expect(page.locator('.trials .boss-info h3')).toHaveText('天裂・格雷');
  // 關卡效果：強度隨難度改變，換成對得上的角色後才適用
  await expect(page.locator('.effects .boosts')).toHaveCount(0);
  await expect(page.locator('.effects .buffs li').first()).toContainText('+15%');
  await expect(page.locator('.level-text')).toContainText('風元素角色的傷害 +15%');
  await expect(page.locator('.level-text')).not.toContainText('Boss 強化');
  await page.locator('.levels input[value="hard"]').check();
  // 難度說明直接寫出這一關在這個難度的效果
  for (const text of ['風元素角色的傷害 +20%（不適用）', '使用戰斧的傷害 +20%', '移動速度 −12%', '受到的傷害 +5%', 'Boss 強化']) await expect(page.locator('.level-text')).toContainText(text);
  await expect(page.locator('.effects .buffs li').first()).toContainText('+20%');
  await expect(page.locator('.effects .buffs li').first()).toContainText('焰心・阿爾不適用');
  await expect(page.locator('.effects .debuffs li')).toHaveCount(2);
  await expect(page.locator('.effects .boosts')).toContainText('餘威・迴風');
  await press(page, '更換角色');
  await page.locator('#character').selectOption('wind_daggers_female');
  await press(page, '使用這名角色');
  await expect(page.locator('.effects .buffs li').first()).not.toContainText('不適用');
  await expect(page.locator('.level-text')).not.toContainText('風元素角色的傷害 +20%（不適用）');
  await press(page, '開始挑戰');
  await expect(page.locator('.briefing')).toContainText('風之共振');
  await expect(page.locator('.briefing')).toContainText('技能強化');
  const losses = await winFight(page);
  await expect(page.locator('.briefing')).toBeHidden(); // 只在開場出現
  // 解鎖演出
  await expect(page.locator('.unlock h2')).toHaveText('天裂・格雷');
  await expect(page.locator('.unlock')).toContainText('角色收藏 7／72');
  expect(await page.evaluate(() => window.__arena.session.local.config.id)).toBe('wind_axe_male');
  await press(page, '繼續');
  await expect(page.locator('.verdict')).toContainText('伺服器已確認勝利');
  await press(page, '選擇其他 Boss');
  await expect(page.locator('.trials .card[data-id="wind_axe_male"]')).toContainText('已解鎖');
  await expect(page.locator('.trials .hub-total').filter({ visible: true })).toHaveText('已擊敗 1／11');
  // 換成剛解鎖的角色
  await press(page, '更換角色');
  await page.locator('#character').selectOption('wind_axe_male');
  await press(page, '使用這名角色');
  await expect(page.locator('.mine')).toContainText('天裂・格雷');
  await expect.poll(async () => (await profile(page)).selectedCharacter).toBe('wind_axe_male');
  // 重新整理
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.__arena?.account.status), { timeout: 90_000 }).toBe('ready');
  const p = await profile(page);
  expect(p.unlocked.map((u) => u.character)).toContain('wind_axe_male');
  expect(p.records[0]).toMatchObject({ stage: 'wind_axe_male', difficulty: 'hard', attempts: losses + 1, clears: 1, firstCharacter: 'wind_daggers_female' });
  expect(await page.evaluate(() => window.__arena.choice)).toEqual({ element: 'wind', weapon: 'axe', gender: 'male' });
  // 用恢復碼在另一個瀏覽器環境找回同一個玩家
  await press(page, '玩家資料');
  await press(page, '產生恢復碼');
  await expect(page.locator('.recovery-code')).toHaveText(/^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/);
  const code = await page.locator('.recovery-code').textContent();
  const other = await open(browser);
  expect((await profile(other)).id).not.toBe(p.id);
  await press(other, '玩家資料');
  await other.locator('#recovery-code').fill(code);
  await press(other, '找回進度');
  await expect(other.locator('.player-id')).toHaveText(p.id);
  await expect(other.locator('.facts')).toContainText('7／72');
});

test('打輸：不解鎖，可以重新挑戰；暫停、返回試煉正常', async ({ browser }) => {
  const page = await open(browser);
  await press(page, 'PVE 試煉');
  await pick(page, '.region[data-element="water"]');
  await pick(page, '.trials .card[data-id="water_axe_male"]');
  await page.locator('.levels input[value="extreme"]').check();
  await press(page, '開始挑戰');
  await expect.poll(() => flow(page), { timeout: 60_000 }).toBe('BATTLE');
  expect(await temple(page)).toBe(false); // 水之領域有自己的場景
  await expect(page.locator('.plate')).toContainText('極限');
  await autoplay(page, false); // 站著不動
  await expect.poll(() => flow(page), { timeout: 240_000 }).toBe('DEFEAT');
  await page.evaluate(() => window.__stopAuto());
  await expect(page.locator('.verdict')).toHaveText('挑戰已記錄，隨時可以再來。');
  expect(await profile(page)).toMatchObject({ records: [{ difficulty: 'extreme', attempts: 1, clears: 0 }] });
  expect((await profile(page)).unlocked).toHaveLength(6);
  await press(page, '再次挑戰');
  await expect.poll(() => flow(page), { timeout: 60_000 }).toBe('BATTLE');
  await page.keyboard.press('Escape');
  await expect(button(page, '返回試煉')).toBeVisible();
  await press(page, '返回試煉');
  await expect(page.locator('.trials .boss-info h3')).toHaveText('冰河・羅恩');
  expect(await temple(page)).toBe(true); // 離開後換回神殿
});

test('六個區域與真人對戰各有自己的場景：面數與繪製次數都不超過神殿，反覆切換不會累積顯示卡資源', async ({ browser }) => {
  const page = await open(browser);
  const result = await page.evaluate(() => {
    const { scene } = window.__arena;
    const { renderer, arena } = scene;
    window.__arena.loop.stop();
    const cost = () => { const draw = () => { renderer.render(scene.scene, scene.camera); return { ...renderer.info.render }; }; const all = draw(); arena.group.visible = false; const rest = draw(); arena.group.visible = true; return { triangles: all.triangles - rest.triangles, calls: all.calls - rest.calls }; };
    const regions = ['wind', 'thunder', 'water', 'fire', 'earth', 'physical', 'duel'];
    const look = () => JSON.stringify([scene.scene.fog, scene.lighting.sun.color, scene.lighting.sun.intensity, scene.lighting.sky.color]);
    const before = look();
    const home = cost();
    const round = () => { const costs = Object.fromEntries(regions.map((id) => { scene.setRegion(id); return [id, { ...cost(), own: !arena.home.visible }]; })); return { costs, memory: { ...renderer.info.memory } }; };
    const [{ costs, memory }, , last] = [round(), round(), round()];
    scene.setRegion(null);
    return { home, costs, memory, after: last.memory, restored: arena.home.visible && look() === before };
  });
  for (const [id, c] of Object.entries(result.costs)) {
    expect(c.own, id).toBe(true);
    expect(c.triangles, id).toBeLessThanOrEqual(result.home.triangles);
    expect(c.calls, id).toBeLessThanOrEqual(result.home.calls);
  }
  expect(result.after).toEqual(result.memory);
  expect(result.restored).toBe(true);
});

test('手機橫向：全部用手指操作，真實觸控進入戰鬥並上傳紀錄；每個畫面都沒有超出螢幕的按鈕', async ({ browser }) => {
  const page = await open(browser, PHONE);
  const inside = async (names) => { for (const name of names) { const b = await button(page, name).boundingBox(); expect(b, name).toBeTruthy(); expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= 845 && b.y + b.height <= 391, `${name} ${JSON.stringify(b)}`).toBe(true); expect(b.height, name).toBeGreaterThanOrEqual(40); } };
  await inside(['PVE 試煉', '真人 1V1', 'AI 練習', '私人房間', '角色收藏', '玩家資料', '遊戲設定', '操作說明']);
  await press(page, 'PVE 試煉');
  await pick(page, '.region[data-element="earth"]');
  await inside(['所有區域', '更換角色', '開始挑戰']);
  await press(page, '開始挑戰');
  await expect.poll(() => flow(page), { timeout: 60_000 }).toBe('BATTLE');
  const box = await page.locator('.act-attack').boundingBox();
  await expect.poll(async () => { await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); return page.evaluate(() => window.__arena.session.local.state.current); }).toBe('Attacking');
  await expect.poll(() => page.evaluate(() => window.__arena.trials.current.recorder.steps), { timeout: 120_000 }).toBeGreaterThan(300);
  expect(await page.evaluate(() => window.__arena.trials.current.status)).toBe('pending');
});

test('離線：連不上伺服器時不能開始試煉，也不會假裝已保存', async ({ browser }) => {
  const context = await browser.newContext(PC);
  contexts.push(context);
  const page = await context.newPage();
  await page.goto('/?debug&server=ws://127.0.0.1:9/ws');
  await expect.poll(() => page.evaluate(() => window.__arena?.account.status), { timeout: 90_000 }).toBe('offline');
  await press(page, 'PVE 試煉');
  await expect(page.locator('.region-map .save-status')).toHaveText('連不上伺服器，會繼續重試。');
  await pick(page, '.region[data-element="wind"]');
  await expect(button(page, '開始挑戰')).toBeDisabled();
  await expect(button(page, '重新連線')).toBeVisible();
});

/** 伺服器用 Node.js 重打。玩家用不同核心的瀏覽器時，也必須在同一步得到同樣的勝負，否則會冤枉玩家 */
for (const [label, engine] of [['Firefox', firefox], ['Safari 核心（WebKit）', webkit]]) {
  test(`不同瀏覽器：${label} 打 Boss，伺服器重打的結果相同`, async () => {
    test.skip(!process.env.E2E_ENGINES, '需要安裝 Firefox 與 WebKit，由 CI 執行');
    const other = await engine.launch({ args: [], executablePath: undefined, ...(engine === firefox && { headless: !process.env.DISPLAY, firefoxUserPrefs: { 'webgl.force-enabled': true } }) });
    try {
      const page = await open(other);
      await press(page, 'PVE 試煉');
      await pick(page, '.region[data-element="wind"]');
      await pick(page, '.trials .card[data-id="wind_bow_male"]');
      await page.locator('.levels input[value="extreme"]').check(); // 關卡加成與餘威也要逐步相同
      await press(page, '開始挑戰');
      await expect.poll(() => flow(page), { timeout: 90_000 }).toBe('BATTLE');
      await autoplay(page, true);
      await expect.poll(() => page.evaluate(() => window.__arena.trials.current?.status), { timeout: 400_000 }).not.toBe('pending');
      const { status, message, steps, verdict, local } = await page.evaluate(() => { const { current: c } = window.__arena.trials; return { status: c.status, message: c.message, steps: c.recorder.steps, verdict: c.verdict, local: c.simulation.outcome }; });
      expect(status, message).toBe('done');
      expect(verdict).toMatchObject({ outcome: local, steps });
      console.log(`${label}：${steps} 步，${local}，伺服器結果相同`);
    } finally {
      contexts.length = 0;
      await other.close();
    }
  });
}
