/**
 * 72 名角色的技能總表：每人三招，各拍「起手後段」與「出手」兩張，用來逐招檢查有沒有撞型。
 * 用法：npm run build 之後 node tools/skillSheet.mjs [輸出資料夾] [元素]。輸出 <角色>-<技能>-<cast|hit>.jpg
 * 直接驅動模擬與特效，站位固定，只用來看畫面，不是戰鬥測試。
 */
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';

const [out = 'perf-results/skills', only] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 400, height: 280 } });
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
page.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && console.error(m.text()));
await page.goto('http://127.0.0.1:4179/?debug');
await page.getByRole('button', { name: '選擇角色' }).click();
await page.evaluate(() => {
  const g = window.__arena;
  g.loop.stop();
  g.input.requestLock = () => {};
  g.scene.adaptive = false;
  document.getElementById('ui').style.visibility = 'hidden';
  window.__skill = (id, slot) => {
    let s = 11;
    Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    if (!g.state.is('PAUSED')) g.state.change('PAUSED');
    const [element, weapon, gender] = id.split('_');
    g.choice = { element, weapon, gender };
    g.rival = { element: element === 'earth' ? 'physical' : 'earth', weapon: 'sword', gender: 'male' };
    g.startBattle(); g.countdown?.finish();
    const sim = g.session.simulation;
    sim.controllers.length = 0;
    const { player, enemy } = sim;
    enemy.hp = enemy.stats.maxHp = 1e6;
    const far = /bow|pistol/.test(weapon) ? 2.1 : 1.05;
    player.position.z = -far;
    enemy.position.z = far;
    for (const c of [player, enemy]) sim.physics.syncCharacter(c.id, c.position);
    player.skills.gainEnergy(100);
    const paint = g.scene.render;
    g.scene.render = () => {};
    let landed = -1;
    sim.events.on('hit', ({ attacker, attack }) => { if (attacker === player && attack.slot && landed < 0) landed = 0; });
    const shots = [];
    const snap = () => {
      const { x, z } = g.session.views[0].position;
      const m = [(x + enemy.position.x) / 2, (z + enemy.position.z) / 2];
      g.scene.camera.fov = 46;
      g.scene.camera.updateProjectionMatrix();
      g.scene.camera.position.set(m[0] + 4.6, 2.7, m[1] - 3.4);
      g.scene.camera.lookAt(m[0], 0.95, m[1]);
      g.scene.lighting.follow(player.position);
      g.session.vfx.update(0, g.scene.camera, g.scene.renderer);
      g.scene.renderer.render(g.scene.scene, g.scene.camera);
      shots.push(g.scene.renderer.domElement.toDataURL('image/jpeg', 0.88));
    };
    const { windup } = player.skills.skills[slot];
    let started = -1;
    for (let i = 0; i < 200 && shots.length < 2; i++) {
      player.command.faceYaw = 0;
      player.command[slot] = i > 2 && i < 6;
      g.loop.onFrame(1 / 60);
      if (player.attack && started < 0) started = i;
      const t = (i - started) / 60;
      if (started >= 0 && !shots.length && t >= windup * 0.82) snap();
      if (landed >= 0) landed += 1;
      if (shots.length === 1 && started >= 0 && (landed === 5 || (landed < 0 && t >= windup + 0.45))) snap();
    }
    while (shots.length < 2) snap();
    g.scene.render = paint;
    return shots;
  };
});
for (const id of Object.keys(CHARACTER_DATABASE)) {
  if (only && !id.startsWith(only)) continue;
  for (const slot of ['skill1', 'skill2', 'ultimate']) {
    const shots = await page.evaluate(([i, s]) => window.__skill(i, s), [id, slot]);
    shots.forEach((url, i) => fs.writeFileSync(`${out}/${id}-${slot}-${i ? 'hit' : 'cast'}.jpg`, Buffer.from(url.split(',')[1], 'base64')));
  }
}
await browser.close();
server.httpServer.close();
