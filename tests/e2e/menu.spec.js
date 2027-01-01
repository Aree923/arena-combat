import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/** 主畫面的版本號與背景輪換、更換角色時的登場演出 */
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url)));
let problems;
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/?debug');
  await expect(page.locator('.menu .version')).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => { const { scene } = window.__arena; scene.adaptive = false; scene.ratio = 0.3; scene.resize(); });
});
test.afterEach(() => expect(problems).toEqual([]));

test('主畫面：顯示版本號；背景依序輪換八個場景，切換時不閃、不累積資源；離開主選單就停', async ({ page }) => {
  await expect(page.locator('.menu .version')).toHaveText(`版本 ${version}`);
  // 逐幀推進，不等牆上時鐘；流程與平常相同
  const seen = await page.evaluate(async () => {
    const g = window.__arena;
    g.loop.stop();
    g.scene.ratio = 0.05; g.scene.resize(); // 要跑一千多幀，畫面內容不重要
    const out = [];
    for (let k = 0; k < 17; k++) {
      let n = 0;
      const from = g.backdrop.region;
      while (g.backdrop.region === from && n++ < 200) { const covered = !g.backdrop.cover.hidden && !g.backdrop.cover.getAnimations().length; g.loop.onFrame(0.25); if (g.backdrop.region !== from && !covered) throw new Error('換場景時沒有蓋住畫面'); }
      const fading = g.backdrop.cover.getAnimations();
      fading.forEach((a) => a.finish());
      for (let i = 0; i < 500 && !g.backdrop.cover.hidden; i++) await new Promise((r) => setTimeout(r, 20)); // 淡出結束的事件要等瀏覽器下一次更新畫面，慢的機器可能要好幾秒
      out.push({ region: g.backdrop.region, home: g.scene.arena.home.visible, hidden: g.backdrop.cover.hidden, fades: fading.length, ...g.scene.renderer.info.memory });
    }
    return out;
  });
  expect(new Set(seen.map((s) => s.region)).size).toBe(8);
  for (const s of seen) expect(s).toMatchObject({ home: s.region === null, hidden: true, fades: 1 });
  for (let i = 9; i < 17; i++) expect({ geometries: seen[i].geometries, textures: seen[i].textures }).toEqual({ geometries: seen[i - 8].geometries, textures: seen[i - 8].textures });
  const stayed = await page.evaluate(() => {
    const g = window.__arena, from = g.backdrop.region;
    g.openSelect();
    for (let i = 0; i < 120; i++) g.loop.onFrame(0.25);
    return g.backdrop.region === from && g.backdrop.cover.hidden;
  });
  expect(stayed).toBe(true);
});

test('更換角色會播登場演出；快速連續更換不會卡住或疊在一起；演到一半也能直接開戰', async ({ page }) => {
  await page.getByRole('button', { name: 'AI 練習' }).click();
  const state = () => page.evaluate(() => { const g = window.__arena, v = g.session.views[0]; return { id: g.session.local.config.id, playing: v.animation.entranceOffset !== null, off: v.model.group.position.distanceTo(v.position), children: g.scene.scene.children.length, name: document.querySelector('.select h2').textContent }; });
  const before = await state();
  expect(before.playing).toBe(false); // 沒換角色就不演
  await page.locator('#character').selectOption('wind_daggers_female');
  const { children } = await state(); // 每個角色的特效物件數不同，拿同一個角色比
  for (const id of ['fire_sword_male', 'wind_daggers_female', 'thunder_bow_male', 'water_pistol_female', 'earth_axe_male', 'physical_greatsword_male', 'thunder_sword_female', 'water_bow_female', 'fire_pistol_male', 'wind_daggers_female']) await page.locator('#character').selectOption(id);
  const now = await state();
  expect(now).toMatchObject({ id: 'wind_daggers_female', name: '幻風・莉絲', children });
  await expect.poll(async () => (await state()).playing, { timeout: 60_000 }).toBe(false);
  expect((await state()).off).toBeLessThan(0.001);
  await page.locator('#character').selectOption('fire_sword_male');
  expect((await state()).playing).toBe(true);
  await page.getByRole('button', { name: '開始對戰' }).click();
  await expect.poll(() => page.evaluate(() => window.__arena.state.current)).toBe('BATTLE');
  expect(await state()).toMatchObject({ id: 'fire_sword_male', playing: false });
  expect(await page.evaluate(() => window.__arena.scene.arena.home.visible)).toBe(true); // AI 練習仍在雲上神殿
});
