/**
 * 兩名阿爾同場、同時出招，量每一招的面數與繪製次數高峰，再讓電腦對打一段時間量整體高峰。
 * 用法：npx vite build && node art/alder/peak_audit.mjs <輸出.json> [對打秒數]
 */
import fs from 'node:fs'; import { chromium } from '@playwright/test'; import { preview } from 'vite';
const OUT = process.argv[2], SECONDS = Number(process.argv[3] ?? 60);
await preview({ preview: { port: 5203, strictPort: true }, logLevel: 'error' });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const result = {};
for (const [label, query] of [['原本', '&art=old'], ['新版', '']].filter(([l]) => !process.argv[4] || l === process.argv[4])) {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', (e) => console.log('Error', e.message)); p.on('console', (m) => m.type() === 'error' && !/ERR_|502|500/.test(m.text()) && console.log(m.text().slice(0, 400)));
  const [element, weapon, gender] = (process.env.WHO || 'fire_sword_male').split('_'); await p.addInitScript((me) => { window.__me = me; }, { element, weapon, gender }); await p.goto(`http://127.0.0.1:5203/?debug${query}`); await p.waitForFunction(() => window.__arena?.session, null, { timeout: 60000 }); await p.waitForTimeout(800);
  result[label] = await p.evaluate((seconds) => {
    const g = window.__arena, { renderer } = g.scene, me = window.__me; g.loop.stop(); g.input.requestLock = () => {}; g.scene.adaptive = false;
    let seed = 11; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.account.owns = () => true; if (g.state.is('MENU')) g.state.change('CHARACTER_SELECT'); for (const [k, v] of Object.entries(me)) document.querySelector(`input[name="${k}"][value="${v}"]`).click();
    const begin = () => { if (g.state.is('BATTLE')) g.state.change('PAUSED'); g.choice = { ...me }; g.rival = { ...me }; g.startBattle(); g.countdown.finish(); const s = g.session.simulation; for (const c of s.characters) c.hp = c.stats.maxHp = 1e8; return s; };
    const paint = g.scene.render.bind(g.scene), GL = renderer.info; GL.autoReset = false; // 含後製的所有繪製都累計
    const run = (n, stride, each) => { let tris = 0, calls = 0; for (let i = 0; i < n; i++) { each?.(i); const draw = i % stride === 0; g.scene.render = draw ? (d, f) => { GL.reset(); paint(d, f); tris = Math.max(tris, GL.render.triangles); calls = Math.max(calls, GL.render.calls); } : () => {}; g.loop.onFrame(1 / 60); } return { 面數: tris, 繪製: calls }; };
    const out = { 招式: {} };
    for (const [name, act] of [['站立', null], ['普攻連段', 'attack'], ['重攻擊', 'heavy'], ['閃避', 'dodge'], ['Q', 'skill1'], ['E', 'skill2'], ['大招', 'ultimate'], ['大招滿分身', 'ultimate']].filter(([n]) => n !== '大招滿分身' || me.element + me.gender === 'physicalfemale')) {
      const s = begin(); s.controllers.length = 0; const [a, e] = [s.player, s.enemy]; a.position.x = e.position.x = 0; a.position.z = -1.1; e.position.z = 1.1; for (const c of [a, e]) { s.physics.syncCharacter(c.id, c.position); c.skills.gainEnergy(1e4); }
      if (name === '大招滿分身') for (const [c, z] of [[a, -2.5], [e, 2.5]]) for (let k = 0; k < 5; k++) { s.clones.draw(c, { x: k - 2, y: 0, z }, 0); c.status.apply('alice_ink', c); } // 艾莉絲：雙方各五個分身再一起放大招
      let i = 0; s.controllers.push({ update() { for (const [c, yaw] of [[a, 0], [e, Math.PI]]) { Object.assign(c.command, { moveX: act === 'dodge' ? 1 : 0, moveZ: 0, faceYaw: yaw, attack: false, heavy: false, heavyHold: false, dodge: false, skill1: false, skill2: false, ultimate: false }); if (act && i >= 70 && (act === 'attack' ? i % 12 === 0 : i < 73)) c.command[act] = true; if (act === 'heavy' && i >= 70 && i < 100) c.command.heavyHold = true; } } });
      out.招式[name] = run(act === 'ultimate' ? 330 : 240, 3, (k) => { i = k; });
    }
    const s = begin(), AI = g.session.ai.constructor; s.controllers[0] = new AI({ character: s.player, target: s.enemy, profile: g.session.difficulty, hazards: s.combat.hazards });
    out.對打 = run(seconds * 60, 5, (k) => { if (k % 480 === 0) for (const c of s.characters) c.skills.gainEnergy(1e4); });
    const count = (geo) => (geo.index ? Math.min(geo.drawRange.count, geo.index.count) : geo.attributes.position.count) / 3, m = g.session.views[0].model, held = new Set(Object.values(m.weapons ?? {}).filter(Boolean)), one = { 身體: 0, 武器: 0, 描邊: 0, 陰影: 0, 繪製: 0 };
    const walk = (o, w) => { w ||= held.has(o); if (!o.visible) return; if (o.isMesh) { const n = count(o.geometry), shell = o.material.side === 1; one[shell ? '描邊' : w ? '武器' : '身體'] += n; one.繪製 += 1; if (o.castShadow) { one.陰影 += n; one.繪製 += 1; } } o.children.forEach((c) => walk(c, w)); }; walk(m.group, false); out.單一阿爾 = one;
    out.貼圖數 = GL.memory.textures; out.幾何數 = GL.memory.geometries; return out;
  }, SECONDS);
  console.log(label, JSON.stringify(result[label])); await p.close();
}
fs.writeFileSync(OUT, JSON.stringify(result, null, 1)); process.exit(0);
