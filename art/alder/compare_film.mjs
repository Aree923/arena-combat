// 新舊比對影片的素材：WHO=角色編號 node art/alder/compare_film.mjs <new|old> <資料夾> [段落…]
// 兩邊用同一個場景、同一段操作、同一個鏡頭；old 只是不讓新模型下載，遊戲就會用原本的模型。影片由 compare_film.py 合成
import { chromium } from '@playwright/test'; import { createServer } from 'vite'; import fs from 'node:fs';
const [, , mode, out, ...only] = process.argv, port = mode === 'new' ? 5341 : 5342; fs.mkdirSync(out, { recursive: true });
// INK=數字：艾莉絲先存好幾點餘墨。CAM=game：用遊戲裡實際的鏡頭（看大招會不會擋住人）
const GAME = process.env.CAM === 'game';
const [element, weapon, gender] = (process.env.WHO || 'fire_sword_male').split('_'), me = { element, weapon, gender };
const foe = Object.fromEntries((process.env.FOE || 'wind_sword_female').split('_').map((v, i) => [['element', 'weapon', 'gender'][i], v])); // FOE=對手編號
const s = await createServer({ root: process.cwd(), logLevel: 'silent', cacheDir: `/tmp/vite-${mode}`, server: { port, hmr: false, watch: null } }); await s.listen();
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: GAME ? { width: 1280, height: 720 } : { width: 800, height: 720 } }); p.on('pageerror', (e) => console.log('Error', e.message));
if (mode === 'old') await p.route('**/models/*.glb*', (r) => r.fulfill({ status: 404, body: '' }));
await p.goto(`http://127.0.0.1:${port}/?debug`); await p.waitForFunction(() => window.__arena?.session, null, { timeout: 90000 }); await p.waitForTimeout(1500);
await p.evaluate(() => { const g = window.__arena; g.account.owns = () => true; g.loop.stop(); g.input.requestLock = () => {}; g.scene.adaptive = false; g.scene.ratio = 1; g.scene.resize(); document.getElementById('ui').style.visibility = 'hidden'; });
await p.evaluate((me) => { for (const [k, v] of Object.entries(me)) document.querySelector(`input[name="${k}"][value="${v}"]`).click(); }, me); // 用選角畫面選，遊戲才會真的換人
if (await p.evaluate(() => window.__arena.session.local.config.id) !== Object.values(me).join('_')) throw new Error('沒有選到指定的角色');
// [名稱, 與對手的距離, 幀數, 自己的操作, 對手的操作, 選項]。前 20 幀是站穩的時間，不錄
const tap = (k, more = {}) => (f) => (f < 2 ? { [k]: true, ...more } : {});
const LIST = [
  ['idle', 4, 145, () => ({})], ['walk', 6, 90, () => ({ moveX: -0.35, faceYaw: -Math.PI / 2 }), undefined, { side: true }], ['run', 6, 90, () => ({ moveX: -1, faceYaw: -Math.PI / 2 }), undefined, { side: true }],
  ['walk_front', 6, 90, () => ({ moveX: -0.35, faceYaw: -Math.PI / 2 }), undefined, { front: true }], ['run_front', 6, 90, () => ({ moveX: -1, faceYaw: -Math.PI / 2 }), undefined, { front: true }],
  ['combo', 1.7, 165, (f) => (f < 118 ? { attack: f % 2 === 0 } : {})], ['heavy', 3, 85, (f) => (f < 14 ? { heavy: f < 2, heavyHold: true } : {})], ['dash', 5, 80, (f) => (f < 2 ? { dodge: true, moveZ: 1 } : f < 42 ? { attack: f % 2 === 0 } : {})],
  ['dodge_front', 8, 45, tap('dodge', { moveZ: 1 })], ['dodge_back', 3, 45, tap('dodge', { moveZ: -1 })], ['dodge_left', 4, 45, tap('dodge', { moveX: 1 })], ['dodge_right', 4, 45, tap('dodge', { moveX: -1 })],
  ['skill1', 2.4, 110, tap('skill1')], ['skill2', 4, weapon === 'greatsword' ? 110 : 75, tap('skill2')], ['ultimate', 2.8, 175, tap('ultimate')], ['finale', { sword: 2.8, pistol: 4.2, bow: 4.2, daggers: 3 }[weapon] ?? 2.8, { axe: 175, daggers: 220, bow: 240 }[weapon] ?? 430, tap('ultimate'), undefined, weapon === 'axe' ? { wide: true } : { both: true }],
  ['ice_arrow', 8, 75, (f) => (f >= 18 && f < 20 ? { ultimate: true } : {}), (f) => (f < 50 ? { attack: f % 2 === 0 } : {}), { both: true }], // 對手的箭已經在路上才開大招：冰要擋下來（對手換成弓手）
  ['ice_blast', 2.6, 240, tap('ultimate'), (f) => (f < 200 ? { attack: f % 2 === 0, moveZ: 1 } : {}), { both: true }], // 對手一直砍冰，最後被破冰炸飛
  ['storm', 4, 390, tap('ultimate'), undefined, { both: true }], // 持續時間長的大招
  ['hit_light', 1.7, 60, () => ({}), tap('attack')], ['hit_heavy', 2, 130, () => ({}), (f) => (f < 20 ? { heavy: f < 2, heavyHold: true } : {})], ['stunned', 1.7, 120, () => ({}), tap('attack'), { daze: true }], ['defeated', 1.7, 130, () => ({}), tap('attack'), { last: true }],
];
// 邊走邊出手（遠程角色）：要指定段落名稱才會拍
const go = (moveX, moveZ, dist, more = (f) => ({ attack: f < 130 && f % 2 === 0 })) => [dist, 165, (f) => ({ moveX, moveZ, ...more(f) })];
const MOVING = { shoot_front: go(0, 1, 11), shoot_back: go(0, -1, 5), shoot_left: go(1, 0, 7), shoot_right: go(-1, 0, 7), shoot_slant: go(0.7, 0.7, 11), shoot_heavy: go(-0.7, -0.7, 6, (f) => (f % 80 < 14 ? { heavy: f % 80 < 2, heavyHold: true } : {})) };
LIST.push(...only.filter((n) => MOVING[n]).map((n) => [n, ...MOVING[n]]));
const FAR = weapon === 'bow' || weapon === 'pistol' ? { combo: 6, heavy: 7, dash: 9, skill1: 6, skill2: 2.5, ultimate: 6 } : {}; // 遠程武器站遠一點，才看得到飛出去的箭
for (const [name, near, frames, mine, foes = () => ({}), opt = {}] of LIST) {
  const dist = FAR[name] ?? near;
  if (only.length && !only.includes(name)) continue;
  const script = (fn) => Array.from({ length: frames + 1 }, (_, f) => fn(f)); // 每一幀的操作先排好
  await p.evaluate(({ me, foe, dist, A, B, opt }) => {
    let q = 11; Math.random = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    const g = window.__arena; if (g.state.is('BATTLE')) g.state.change('PAUSED'); if (g.state.is('PAUSED')) g.state.change('MENU'); g.state.change('CHARACTER_SELECT'); g.choice = me; g.rival = foe; g.startBattle(); g.countdown?.finish();
    const sim = g.session.simulation, { player, enemy } = sim; sim.controllers.length = 0; for (const c of [player, enemy]) { c.skills.gainEnergy(100); c.hp = c.stats.maxHp = 1e6; for (let i = 0; i < opt.ink; i++) c === player && c.status.apply('alice_ink', c); } if (opt.last) player.hp = 1; if (opt.daze) player.poise = 0.5;
    player.position.z = -dist / 2; enemy.position.z = dist / 2; for (const c of [player, enemy]) { sim.physics.syncCharacter(c.id, c.position); c.previousPosition = { ...c.position }; } player.yaw = player.previousYaw = 0; enemy.yaw = enemy.previousYaw = Math.PI;
    const base = { moveX: 0, moveZ: 0, attack: false, heavy: false, heavyHold: false, dodge: false, skill1: false, skill2: false, ultimate: false };
    const F = (window.__film = { f: -20, at: null }); sim.controllers.push({ update() { const go = F.f >= 0; Object.assign(player.command, base, { faceYaw: Math.atan2(enemy.position.x - player.position.x, enemy.position.z - player.position.z) }, go ? A[F.f] ?? {} : {}); Object.assign(enemy.command, base, { faceYaw: Math.PI }, go ? B[F.f] ?? {} : {}); } });
    window.__next = () => { sim.step(1 / 60); g.session.updateViews(1 / 60, 1); const v = g.session.views[0].position, c = g.scene.camera, t = (F.at ??= v.clone()); t.lerp(v, 0.4); if (!opt.game) { c.fov = 34; c.updateProjectionMatrix(); } else { if (F.f === -20) g.camera.snap(player.position, enemy.position); g.camera.update(1 / 60, { player: v, target: g.session.views[1].position, look: { x: 0, y: 0 } }); } opt.game ? 0 : opt.both ? (c.position.set(8.6, 2.8, (t.z + dist / 2) / 2 - 0.6), c.lookAt(0, 1.35, (t.z + dist / 2) / 2)) : opt.wide ? (c.position.set(5.6, 2.3, t.z + 4.6), c.lookAt(0, 1.25, t.z + 0.9)) : opt.front ? (c.position.set(t.x - 5.2, 1.4, t.z + 0.5), c.lookAt(t.x, 0.92, t.z)) : (c.position.set(t.x + (opt.side ? 0 : 4.9), 1.6, t.z + (opt.side ? 5.4 : 2.7)), c.lookAt(t.x, 0.92, t.z + (opt.side ? 0 : 0.45)));
      g.session.vfx.update(1 / 60, c, g.scene.renderer); g.scene.arena.update(1 / 60); g.scene.lighting.follow(player.position); F.f += 1; if (F.f < 0 && F.f % 5) return null; g.scene.renderer.render(g.scene.scene, c); g.scene.look?.finish(); return F.f > 0 ? [g.session.views[0].animation.current, g.scene.renderer.domElement.toDataURL('image/jpeg', 0.92), 1e6 - player.hp, 1e6 - enemy.hp] : null; };
  }, { me, foe, dist, A: script(mine), B: script(foes), opt: { ...opt, game: GAME, ink: Number(process.env.INK ?? 0) } });
  const seen = [], hurt = []; let n = 0; // hurt：每一幀雙方累計受到的傷害
  for (let f = -20; f < frames; f++) { const r = await p.evaluate(() => window.__next()); if (!r) continue; hurt.push(r.slice(2)); if (seen.at(-1) !== r[0]) seen.push(r[0]); fs.writeFileSync(`${out}/${name}_${String(n++).padStart(3, '0')}.jpg`, Buffer.from(r[1].split(',')[1], 'base64')); }
  fs.writeFileSync(`${out}/${name}_hurt.json`, JSON.stringify(hurt));
  console.log(name, n, seen.join(' → '), '自己受傷', hurt.at(-1)[0], '對手受傷', hurt.at(-1)[1]);
}
process.exit(0);
