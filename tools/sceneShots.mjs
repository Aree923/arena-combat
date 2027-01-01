/**
 * 場景對照圖：同一組角色、同一個鏡頭，換不同區域的場景拍照，並記錄面數與繪製次數。
 * 用法：node tools/sceneShots.mjs <輸出資料夾> <區域,區域…> [鏡頭名稱,…] [寬x高]     區域 temple = 原本的神殿
 */
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [out, regions = 'temple', pick = '', size = '1280x720'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
// [名稱, 鏡頭方位, 鏡頭種類, 出招, 秒數]；play 為遊戲本身的鏡頭，rim、low 為背靠邊界（鏡頭在場外）。環境變數 ME、FOE 可換角色
const SHOTS = [['a_play', 0, 'play'], ['b_play90', Math.PI / 2, 'play'], ['c_play225', (Math.PI * 5) / 4, 'play'], ['d_edge', 0.4, 'edge'], ['e_wide', 0.6, 'wide'], ['f_skill', 0, 'play', 'skill1', 0.45], ['g_ult', 0, 'play', 'ultimate', 0.95], ['h_menu', 0.42, 'menu'], ['i_rim', 2.0, 'rim'], ['j_low', 2.0, 'low'], ['k_zone', 0, 'play', 'skill2', 0.5]].filter(([n]) => !pick || pick.split(',').some((p) => n.includes(p)));
const server = await createServer({ root: process.cwd(), logLevel: 'silent', server: { port: 5207, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.log('頁面錯誤', e.message));
page.on('console', (m) => /warn|error/.test(m.type()) && !/GPU stall|ERR_|502|Failed to load/.test(m.text()) && console.log(m.type(), m.text().slice(0, 900)));
await page.goto('http://127.0.0.1:5207/?debug');
await page.waitForFunction(() => window.__arena?.session, null, { timeout: 120000 });
await page.evaluate(() => { const g = window.__arena; g.loop.stop(); g.input.requestLock = () => {}; g.scene.adaptive = false; g.scene.ratio = 1; g.scene.resize(); });
fs.mkdirSync(out, { recursive: true });
const stats = {};
const pickId = (id) => { const [element, weapon, gender] = id.split('_'); return { element, weapon, gender }; };
const fighters = { me: pickId(process.env.ME || 'fire_sword_male'), foe: pickId(process.env.FOE || 'water_bow_female') };
await page.evaluate(({ me, foe }) => { const g = window.__arena; g.state.change('CHARACTER_SELECT'); g.choice = me; g.rival = foe; g.startBattle(); g.countdown?.finish(); }, fighters); // 第一場會用存檔的角色，先開一場
for (const region of regions.split(',')) {
  const load = await page.evaluate(async (r) => { const t = performance.now(); await window.__arena.scene.setRegion?.(r === 'temple' ? null : r); return Math.round(performance.now() - t); }, region);
  console.log(region, '載入毫秒', load);
  for (const [name, yaw, view, act = null, time = 0.5] of SHOTS) {
    const r = await page.evaluate(({ yaw, view, act, time, region, name0, me, foe }) => {
      const g = window.__arena;
      let q = 11; Math.random = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
      if (g.state.is('BATTLE')) g.state.change('PAUSED');
            if (g.state.is('MENU')) g.state.change('CHARACTER_SELECT');
      g.choice = me; g.rival = foe;
      g.startBattle(); g.countdown?.finish();
      g.scene.setRegion(region === 'temple' ? null : region); // 開戰時遊戲會先換回神殿
      const sim = g.session.simulation; sim.controllers.length = 0;
      const { player, enemy } = sim; const off = view === 'edge' ? 7 : view === 'rim' || view === 'low' ? -11.2 : 0;
      const d = [Math.sin(yaw), Math.cos(yaw)];
      player.position.x = d[0] * (off - 1.8); player.position.z = d[1] * (off - 1.8);
      enemy.position.x = d[0] * (off + 1.8); enemy.position.z = d[1] * (off + 1.8);
      for (const c of [player, enemy]) { sim.physics.syncCharacter(c.id, c.position); c.previousPosition = { ...c.position }; c.skills.gainEnergy(100); }
      player.yaw = player.previousYaw = yaw; enemy.yaw = enemy.previousYaw = yaw + Math.PI;
      let f = 0;
      sim.controllers.push({ update() { const on = f >= 8 && f < 11; for (const k of ['skill1', 'skill2', 'ultimate']) player.command[k] = on && k === act; player.command.faceYaw = yaw; enemy.command.faceYaw = yaw + Math.PI; } });
      g.scene.arena.time.value = 12;
      g.camera.snap(player.position, enemy.position);
      const cam = g.scene.camera;
      for (; f < Math.round(time * 60) + 8; f++) { sim.step(1 / 60); g.session.updateViews(1 / 60, 1); g.session.vfx.update(1 / 60, cam, g.scene.renderer); g.scene.arena.update(1 / 60); }
      const [v, w] = g.session.views.map((x) => x.position);
      g.scene.arena.trackCharacters(v, w);
      if (view === 'wide') { cam.position.set(-Math.sin(yaw) * 15, 7.5, -Math.cos(yaw) * 15); cam.lookAt(Math.sin(yaw) * 6, 1.5, Math.cos(yaw) * 6); } else if (view === 'menu') { cam.position.set(v.x + Math.sin(yaw) * 3.3, 1.25, v.z + Math.cos(yaw) * 3.3); cam.lookAt(v.x, 0.98, v.z); } else { g.camera.snap(v, w); if (view === 'low') { g.camera.pitch = -0.12; g.camera.update(0, { player: v, target: w, look: { x: 0, y: 0 } }); } }
      cam.updateMatrixWorld();
      g.ui.hud.update(1 / 60, { ...g.session, camera: cam });
      g.scene.lighting.follow(v);
      const { renderer, scene, arena } = g.scene;
      renderer.render(scene, cam);
      const all = { ...renderer.info.render };
      arena.group.visible = false; renderer.render(scene, cam); const rest = { ...renderer.info.render }; arena.group.visible = true;
      renderer.render(scene, cam); g.scene.look?.finish();
      if (name0) { const parts = []; arena.group.traverseVisible((o) => { if (o.geometry && !o.isPoints) parts.push([o.name, Math.round((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.count ?? 1)]); }); console.warn(JSON.stringify(parts)); }
      return { tris: all.triangles, calls: all.calls, sceneTris: all.triangles - rest.triangles, sceneCalls: all.calls - rest.calls, url: renderer.domElement.toDataURL('image/jpeg', 0.92) };
    }, { yaw, view, act, time, region, name0: name === SHOTS[0][0], ...fighters });
    fs.writeFileSync(`${out}/${region}_${name}${process.env.TAG ?? ''}.jpg`, Buffer.from(r.url.split(',')[1], 'base64'));
    delete r.url;
    stats[`${region}_${name}`] = r;
    console.log(region, name, JSON.stringify(r));
  }
}
fs.writeFileSync(`${out}/stats.json`, JSON.stringify(stats, null, 1));
await browser.close();
await server.close();
process.exit(0);
