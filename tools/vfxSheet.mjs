/**
 * 特效對照表：同一個鏡頭、同一組情境，把六種元素的特效逐一拍下來，用來檢查「只看形狀能不能分辨元素」。
 * 用法：npm run build 之後 node tools/vfxSheet.mjs [輸出資料夾] [--gray]
 * --gray 把所有特效改成同一種灰白色：這時還分得出元素，才代表不是只換顏色。
 * 直接驅動特效系統，不經過完整對戰，所以只用來看畫面，不是戰鬥測試。
 */
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) ?? 'perf-results/vfx';
const gray = args.includes('--gray');
fs.mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4178, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 420, height: 300 } });
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto('http://127.0.0.1:4178/?debug');
await page.getByRole('button', { name: '選擇角色' }).click();
await page.evaluate((gray) => {
  const g = window.__arena;
  g.loop.stop();
  g.input.requestLock = () => {};
  g.scene.adaptive = false;
  document.getElementById('ui').style.visibility = 'hidden';
  window.__sheet = (element, shot) => {
    let s = 7; // 固定亂數，前後對照才公平
    Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    if (!g.state.is('PAUSED')) g.state.change('PAUSED');
    g.choice = { element, weapon: 'sword', gender: 'female' };
    g.rival = { element: element === 'earth' ? 'physical' : 'earth', weapon: 'greatsword', gender: 'male' };
    g.startBattle(); g.countdown?.finish();
    const { simulation: sim, vfx, views } = g.session;
    sim.controllers.length = 0;
    const { player, enemy } = sim;
    if (gray) for (const c of [player, enemy]) c.config = { ...c.config, appearance: { ...c.config.appearance, glow: 0xb8bcc8, light: 0xffffff } };
    if (gray) for (const slash of vfx.slashes) slash.uniforms.color.value.set(0xb8bcc8);
    const z = { hit: 0.8, slash: 1.4 }[shot] ?? 2.4;
    Object.assign(player.position, { x: 0, z: -1 });
    Object.assign(enemy.position, { x: 0, z });
    for (const c of [player, enemy]) sim.physics.syncCharacter(c.id, c.position);
    const { hazards } = sim.combat;
    const paint = g.scene.render;
    g.scene.render = () => {};
    const run = (n, each) => { for (let i = 0; i < n; i++) { each?.(i); g.loop.onFrame(1 / 60); } };
    const fx = (n, each) => { for (let i = 0; i < n; i++) { each?.(i); for (const v of views) v.update(1 / 60, 1); vfx.update(1 / 60, g.scene.camera); } };
    let eye = [4.6, 2.1, -1.6];
    let look = [0, 0.95, 0.5];
    run(4);
    if (shot === 'cast') run(14, (i) => { player.command.faceYaw = 0; player.command.skill1 = i < 2; });
    if (shot === 'slash') { // 停在揮砍後段，拖尾最完整的時候
      enemy.position.z = 7; sim.physics.syncCharacter(enemy.id, enemy.position);
      for (let k = 0; k < 90 && !(player.attack && player.attack.sweep > 0.82); k++) { player.command.faceYaw = 0; player.command.attack = !player.attack; run(1); }
      eye = [0.9, 2.5, 3.1]; look = [0, 0.95, -0.4];
    }
    if (shot === 'dash') {
      player.position.z = -3; sim.physics.syncCharacter(player.id, player.position);
      enemy.position.z = 9; sim.physics.syncCharacter(enemy.id, enemy.position);
      run(12, (i) => { player.command.faceYaw = 0; player.command.moveZ = 1; player.command.dodge = i > 0 && i < 3; });
      eye = [4.4, 1.7, -0.6]; look = [0, 0.8, -0.9];
    }
    if (shot === 'hit') {
      sim.events.emit('hit', { attacker: player, target: enemy, direction: { x: 0, z: 1 }, damage: 100, attack: { reaction: 'knockback', swing: undefined } });
      fx(6);
      eye = [4, 1.7, -0.6]; look = [0, 1, 0.6];
    }
    if (shot === 'projectile') {
      const def = { projectile: { style: 'blade', halfWidth: 1.1, range: 12, speed: 16 } };
      const p = { id: 1, owner: player, def, position: { x: 0, y: 0, z: -1.8 }, direction: { x: 0, z: 1 }, yaw: 0, travelled: 0 };
      hazards.projectiles.push(p);
      fx(12, () => { p.position.z += 16 / 60; p.travelled += 16 / 60; });
      eye = [3.4, 1.9, 4.2]; look = [0, 0.7, 0.6];
    }
    if (shot === 'strike') {
      const strike = { id: 3, owner: player, position: { x: 0, y: 0, z: 1 }, radius: 1.9, remaining: 0, delay: 0.4, def: { fx: {}, strike: {}, sound: { impact: 'hit_light' } } };
      enemy.position.z = 6; sim.physics.syncCharacter(enemy.id, enemy.position);
      sim.events.emit('strikeLanded', { strike });
      fx(9);
      eye = [3.4, 3.1, 4.6]; look = [0, 0.4, 0.8];
    }
    if (shot === 'zone') {
      enemy.position.z = 7; sim.physics.syncCharacter(enemy.id, enemy.position);
      hazards.zones.push({ id: 5, owner: player, position: { x: 0, y: 0, z: 1.2 }, radius: 2.2, remaining: 2, def: { zone: { duration: 4 } } });
      fx(40);
      eye = [3.2, 3.6, 5]; look = [0, 0.1, 1.1];
    }
    g.scene.camera.position.set(...eye);
    g.scene.camera.lookAt(...look);
    g.scene.render = paint;
    vfx.update(0, g.scene.camera);
    g.scene.lighting.follow(player.position);
    g.scene.renderer.render(g.scene.scene, g.scene.camera);
    const url = g.scene.renderer.domElement.toDataURL('image/png');
    hazards.projectiles.length = hazards.zones.length = 0;
    return url;
  };
}, gray);
for (const element of ['fire', 'wind', 'thunder', 'water', 'earth', 'physical'])
  for (const shot of ['cast', 'slash', 'hit', 'projectile', 'strike', 'zone', 'dash']) {
    const url = await page.evaluate(([e, s]) => window.__sheet(e, s), [element, shot]);
    fs.writeFileSync(`${out}/${element}-${shot}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
await browser.close();
server.httpServer.close();
