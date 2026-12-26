import { expect, test } from '@playwright/test';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { read, start, watchPage } from './helpers.js';

/**
 * 72 名角色逐一以「瀏覽器自動化送出的鍵盤與滑鼠事件」操作，經過完整的輸入路徑
 * （DOM 事件 → InputController → PlayerController → 模擬）。這不是真人試玩，不能證明手感。
 * 測試只把雙方血量調高以延長戰鬥，能量與冷卻都照正常規則。
 */
const RANGE = { sword: 2.2, greatsword: 2.6, daggers: 1.9, axe: 2.4, bow: 7, pistol: 6 };
const CENTER = [480, 270];
const roster = Object.values(CHARACTER_DATABASE).sort((a, b) => a.number - b.number);

watchPage(test);

for (const { id, number, name } of roster) {
  test(`${String(number).padStart(2, '0')} ${name}：鍵鼠操作整套連段、長按重攻擊、閃避、Q、E、右鍵大招，結束後資源釋放`, async ({ page }) => {
    const range = RANGE[id.split('_')[1]];
    await page.locator('#character').selectOption(id);
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await page.getByRole('radio', { name: '簡單' }).check(); // 對手少打斷，才能驗證整套連段
    await start(page);
    const { combo, heavy, skill1, skill2, ultimate } = await page.evaluate(() => {
      window.__seen = new Set();
      const { events, player, enemy } = window.__arena.session.simulation;
      enemy.hp = player.hp = 1e6; // 只延長戰鬥，操作仍由鍵鼠完成
      const mark = (character, key) => character === player && window.__seen.add(key);
      events.on('attackStarted', (e) => mark(e.character, e.attack.def.id));
      events.on('skillStarted', (e) => mark(e.character, e.skill.id));
      events.on('dodged', (e) => mark(e.character, 'dodge'));
      return { combo: player.weapon.attacks.map((a) => a.id), heavy: player.weapon.heavy.id, ...player.config.skills };
    });
    const wanted = [...combo, heavy, 'dodge', skill1, skill2, ultimate];
    let step = 0;
    let walking = false;
    await expect.poll(async () => {
      const s = await read(page);
      const done = await page.evaluate(() => [...window.__seen]);
      const missing = (key) => !done.includes(key);
      const far = s.distance > range;
      if (far !== walking) await page.keyboard[far ? 'down' : 'up']('KeyW');
      walking = far;
      if (!far) await page.mouse.click(...CENTER);
      step += 1;
      const turn = step % 50;
      if (turn === 0 && missing(skill1)) await page.keyboard.press('KeyQ');
      if (turn === 10 && missing(skill2)) await page.keyboard.press('KeyE');
      if (turn === 20 && missing(ultimate)) await page.mouse.click(...CENTER, { button: 'right' });
      if (turn === 30 && missing('dodge')) await page.keyboard.press('Space');
      if (turn === 40 && missing(heavy)) {
        await page.mouse.down();
        await page.waitForTimeout(900);
        await page.mouse.up();
      }
      return wanted.filter(missing);
    }, { timeout: 240_000, intervals: [40] }).toEqual([]);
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
