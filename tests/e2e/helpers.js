import { expect } from '@playwright/test';

/** 測試只「讀取」遊戲狀態；所有操作都經由真實鍵盤與滑鼠事件。 */
export const read = (page) =>
  page.evaluate(() => {
    const { state, session, scene, input, countdown } = window.__arena;
    const { player, enemy, elapsed, report } = session.simulation;
    const pick = (c) => ({ hp: c.hp, maxHp: c.stats.maxHp, state: c.state.current, ...c.position });
    return {
      flow: countdown.active && state.is('BATTLE') ? 'COUNTDOWN' : state.current, elapsed, report, player: pick(player), enemy: pick(enemy),
      ai: session.ai?.state, locked: !!session.lockOn.target, pointerLocked: input.isLocked,
      distance: Math.hypot(player.position.x - enemy.position.x, player.position.z - enemy.position.z),
      memory: { ...scene.renderer.info.memory }, sceneChildren: scene.scene.children.length,
    };
  });

/** 每個測試都從選角畫面開始，並確認整段過程沒有錯誤、失敗的請求或 4xx／5xx */
export function watchPage(test) {
  const problems = [];
  test.beforeEach(async ({ page }) => {
    problems.length = 0;
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
    page.on('requestfailed', (r) => problems.push(`request: ${r.url()}`));
    page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
    // 測試機沒有顯示卡：固定用較低的渲染解析度，介面與戰鬥都不變，等待時間才穩定。畫質本身在 touch.spec.js 測
    await page.addInitScript(() => {
      const timer = setInterval(() => {
        const scene = window.__arena?.scene;
        if (!scene) return;
        clearInterval(timer);
        scene.adaptive = false;
        scene.ratio = 0.6;
        scene.resize();
      }, 10);
    });
    await page.goto('/?debug');
    await page.getByRole('button', { name: 'AI 練習' }).click();
    await expect(page.getByRole('button', { name: '開始對戰' })).toBeVisible();
    // 固定對手，讓結果可重現
    await page.getByLabel('對手元素').selectOption('fire');
    await page.getByLabel('對手武器').selectOption('sword');
    await page.locator('#character').selectOption('thunder_sword_female'); // 固定以伊芙為基準
  });
  test.afterEach(() => expect(problems).toEqual([]));
}

/** 按下開始並等 3、2、1 數完，角色可以行動 */
export const start = async (page) => {
  await page.getByRole('button', { name: '開始對戰' }).click();
  await expect.poll(async () => (await read(page)).flow, { timeout: 60_000, intervals: [60] }).toBe('BATTLE');
};

/**
 * 點按滑鼠：按下與放開一起送出，不等中間的回應。
 * 逐一等待時，慢的機器會讓兩個事件相隔超過 0.2 秒，遊戲會正確地把它當成長按（重攻擊）。
 */
export const tap = (page, button = 'left') => Promise.all([page.mouse.down({ button }), page.mouse.up({ button })]);

/**
 * 重新開始後，等新的一場真的畫過幾幀再讀取資源數量。
 * 幾何與貼圖在第一次畫到時才上傳；固定等 0.5 秒時，慢的機器可能一幀都還沒畫，數量會偏低而誤判成洩漏。
 */
export async function restart(page) {
  const drawn = () => page.evaluate(() => window.__arena.scene.renderer.info.render.frame);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '重新開始' }).click();
  const from = await drawn();
  await expect.poll(drawn, { timeout: 30_000 }).toBeGreaterThan(from + 8);
  return read(page);
}

/** 可同時按住多根手指 */
export async function createFingers(page) {
  const cdp = await page.context().newCDPSession(page);
  const points = new Map();
  const send = (type, touches = [...points]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: touches.map(([id, p]) => ({ id, ...p })) });
  const fingers = {
    down: async (id, x, y) => { points.set(id, { x, y }); await send('touchStart'); },
    move: async (id, x, y) => { points.set(id, { x, y }); await send('touchMove'); },
    up: async (id) => { const p = points.get(id); points.delete(id); await send('touchEnd', [[id, p]]); }, // 只放開這一根，其他手指仍按著
    /** 點一下：按下與放開一起送，慢機器才不會把點按拖成長按 */
    tap: (id, x, y) => Promise.all([fingers.down(id, x, y), fingers.up(id)]),
  };
  return fingers;
}
export const center = async (page, selector) => {
  const b = await page.locator(selector).boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
