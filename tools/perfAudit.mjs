/**
 * 效能稽核：在真實瀏覽器裡跑建置好的遊戲，逐幀記錄面數、繪製次數、記憶體與耗時。只量測，不修改遊戲。
 * 用法：npm run build 之後
 *   node tools/perfAudit.mjs skills            每名角色的重攻擊、Q、E、大招逐一施放，找出面數峰值
 *   node tools/perfAudit.mjs scenes [每場秒數]   一般戰鬥、技能密集、大招密集
 *   node tools/perfAudit.mjs fps [每段秒數]      即時 FPS（1280×720）；加 --gpu 會開啟你電腦上的 Chrome 並使用顯示卡
 * 結果寫到 perf-results/<模式>.json。沒有 --gpu 時為軟體渲染，FPS 不代表玩家的電腦。
 */
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';
import { SKILLS } from '../src/skills/skillDefinitions.js';

const [mode = 'skills', arg] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const gpu = process.argv.includes('--gpu');
const roster = Object.values(CHARACTER_DATABASE).sort((a, b) => a.number - b.number);
const choice = (id) => { const [element, weapon, gender] = id.split('_'); return { element, weapon, gender }; };

const server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({
  headless: !gpu,
  ...(gpu ? { channel: process.env.PERF_BROWSER || 'chrome' } : { executablePath: process.env.CHROME_PATH || undefined }),
  args: ['--enable-precise-memory-info', ...(gpu ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])],
});
const page = await browser.newPage({ viewport: mode === 'fps' ? { width: 1280, height: 720 } : { width: 320, height: 180 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://127.0.0.1:4179/?debug');
await page.getByRole('button', { name: '選擇角色' }).click();

/** 頁面內的量測工具：手動逐幀推進整個遊戲迴圈（模擬、動畫、特效、HUD、渲染），每 stride 幀才真的渲染 */
await page.evaluate(() => {
  const g = window.__arena;
  const { renderer } = g.scene;
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const paint = g.scene.render.bind(g.scene);
  g.input.requestLock = () => {}; // 沒有滑鼠鎖定，才不會因為失去鎖定而在量測中途暫停
  const AI = () => g.session.ai.constructor;
  const P = (window.__perf = {
    gpuName: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unknown',
    begin(player, enemy, controllers) {
      if (!g.state.is('PAUSED')) g.state.change('PAUSED');
      g.choice = player;
      g.rival = enemy;
      g.difficulty = 'normal';
      g.startBattle(); g.countdown.finish();
      const s = g.session.simulation;
      if (controllers === 'none') s.controllers.length = 0;
      else s.controllers[0] = new (AI())({ character: s.player, target: s.enemy, profile: g.session.difficulty, hazards: s.combat.hazards });
      s.player.hp = s.enemy.hp = 1e9; // 只避免中途分出勝負
      return s;
    },
    memory: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) }),
    /** 逐類隱藏再重畫，差值就是該類的面數（含描邊與陰影重畫） */
    breakdown() {
      const { views, vfx } = g.session;
      const flat = (o) => (Array.isArray(o) ? o : [o]).filter((x) => x?.isObject3D);
      const known = { 玩家角色: [views[0].model.group], 對手角色: [views[1].model.group], 場景: [g.scene.arena.group], 殘影: g.scene.scene.children.filter((o) => !o.isLight && vfx.exclusive.phantoms.some((p) => Object.values(p).includes(o))), 岩柱冰柱: (vfx.exclusive.rocks ?? []).flatMap((m) => [m, m.userData.outline]) };
      const taken = new Set(Object.values(known).flat());
      known.其他特效 = g.scene.scene.children.filter((o) => !taken.has(o) && !o.isLight && (o.isMesh || o.isGroup));
      const tris = () => { renderer.render(g.scene.scene, g.scene.camera); return renderer.info.render.triangles; };
      const total = tris();
      const out = { 合計: total };
      for (const [name, objects] of Object.entries(known)) {
        const was = objects.map((o) => o.visible);
        flat(objects).forEach((o) => (o.visible = false));
        out[name] = total - tris();
        objects.forEach((o, i) => (o.visible = was[i]));
      }
      const { sun } = g.scene.lighting;
      sun.castShadow = false;
      out['其中陰影重畫'] = total - tris();
      sun.castShadow = true;
      return out;
    },
    /** @returns 每次渲染的面數與次數，以及 CPU 耗時（不含渲染） */
    frames(count, stride, onFrame, over = Infinity) {
      const tris = [], calls = [], cpu = [];
      let worst = null;
      let late = 0;
      let ready = null; // 第一幀畫完時已編譯好的著色器；之後才多出來的，就是玩家會感覺到的停頓
      for (let i = 0; i < count; i++) {
        onFrame?.(i);
        const draw = i % stride === 0;
        g.scene.render = () => {};
        const t = performance.now();
        g.loop.onFrame(1 / 60);
        cpu.push(performance.now() - t);
        g.scene.render = paint;
        if (!draw) continue;
        g.scene.lighting.follow(g.session.views[0].position);
        renderer.render(g.scene.scene, g.scene.camera);
        const { triangles, calls: c } = renderer.info.render;
        const keys = renderer.info.programs.map((p) => p.cacheKey);
        ready ??= new Set(keys);
        for (const k of keys) if (!ready.has(k)) { ready.add(k); late += 1; }
        if (triangles > over && triangles > (worst?.合計 ?? 0)) {
          worst = { 秒: +(i / 60).toFixed(2), ...P.breakdown() };
          for (const p of renderer.info.programs) ready.add(p.cacheKey); // 分解時會關掉陰影重畫，那些著色器不算遊戲造成的
        }
        tris.push(triangles);
        calls.push(c);
      }
      return { tris, calls, cpu, worst, late };
    },
  });
  g.scene.adaptive = false;
});
const stat = (list) => { const s = [...list].sort((a, b) => a - b); const at = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))]; return { 平均: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2), 中位: +at(0.5).toFixed(2), p95: +at(0.95).toFixed(2), 最高: +s.at(-1).toFixed(2) }; };
const result = { 模式: mode, 顯示裝置: await page.evaluate(() => window.__perf.gpuName), 視窗: page.viewportSize() };
fs.mkdirSync('perf-results', { recursive: true });

if (mode === 'skills') {
  await page.evaluate(() => window.__arena.loop.stop());
  result.角色 = [];
  for (const c of roster) {
    const row = { 編號: c.number, 名字: c.name, id: c.id, 招式: {} };
    for (const slot of ['idle', 'heavy', 'skill1', 'skill2', 'ultimate']) {
      const def = SKILLS[c.skills[slot]];
      const ranged = /bow|pistol/.test(c.id);
      const distance = def ? Math.min(3.5, Math.max(1.6, def.ai[0] + 0.5), def.ai[1] - 0.2) : ranged ? 5 : 2;
      const r = await page.evaluate(({ me, slot, distance, seconds }) => {
        const s = window.__perf.begin(me, { element: 'fire', weapon: 'sword', gender: 'male' }, 'none');
        const { player, enemy } = s;
        Object.assign(player.position, { x: 0, z: -distance / 2 });
        Object.assign(enemy.position, { x: 0, z: distance / 2 });
        for (const p of [player, enemy]) s.physics.syncCharacter(p.id, p.position);
        player.skills.gainEnergy(100);
        const { tris, calls, worst, late } = window.__perf.frames(seconds * 60, 3, (i) => {
          player.command.faceYaw = 0;
          for (const k of ['heavy', 'skill1', 'skill2', 'ultimate']) player.command[k] = k === slot && i >= 6 && i < 9;
          player.command.heavyHold = slot === 'heavy' && i < 80;
        }, 195000);
        return { 面數: Math.max(...tris), 起始面數: tris[0], 繪製: Math.max(...calls), 分解: worst, 戰鬥中才編譯: late };
      }, { me: choice(c.id), slot, distance, seconds: slot === 'idle' ? 0.5 : slot === 'ultimate' ? 7 : 4.5 });
      row.招式[slot] = { 名稱: def?.name ?? (slot === 'idle' ? '站立' : '重攻擊'), ...r };
    }
    result.角色.push(row);
    console.log(String(c.number).padStart(2, '0'), c.name, Object.entries(row.招式).map(([k, v]) => `${k} ${(v.面數 / 1000).toFixed(0)}k/${v.繪製}${v.戰鬥中才編譯 ? `!${v.戰鬥中才編譯}` : ''}`).join('  '));
  }
}

/** 三種場景的操作方式；技能與大招密集是刻意超過正常規則的壓力測試 */
const SCENES = {
  一般戰鬥: '雙方普通難度 AI，正常冷卻與能量',
  技能密集: '雙方 AI，Q 與 E 冷卻歸零並持續施放（壓力測試，正常遊玩不會這麼密）',
  大招密集: '雙方 AI，能量永遠全滿並持續施放大招（壓力測試，正常遊玩不會這麼密）',
};
const drive = `(name) => { const { player, enemy } = window.__arena.session.simulation; let n = 0;
  return () => { n += 1; if (name === '一般戰鬥') return; for (const c of [player, enemy]) {
    if (name === '技能密集') { c.cooldowns.start('skill1', 0); c.cooldowns.start('skill2', 0); const slot = Math.floor(n / 45) % 2 ? 'skill1' : 'skill2'; if (c.canCast(slot)) c.command[slot] = true; }
    else { c.skills.gainEnergy(100); if (c.canCast('ultimate')) c.command.ultimate = true; } } }; }`;

if (mode === 'scenes') {
  const seconds = +(arg ?? 15);
  await page.evaluate(() => window.__arena.loop.stop());
  // 72 名兩兩一組共 36 組，每人都上場；另加面數最重的組合
  const half = roster.length / 2;
  const pairs = roster.slice(0, half).map((c, i) => [c, roster[half + ((i * 7 + 3) % half)]]);
  pairs.push([roster.find((c) => c.id === 'fire_daggers_female'), roster.find((c) => c.id === 'wind_daggers_female')]);
  result.每場秒數 = seconds;
  result.場景 = {};
  for (const name of Object.keys(SCENES)) {
    const all = { tris: [], calls: [], cpu: [] };
    const rows = [];
    let used = 0;
    const before = await page.evaluate(() => window.__perf.memory());
    let peakHeap = 0;
    for (const [a, b] of pairs) {
      const r = await page.evaluate(({ a, b, name, seconds, drive }) => {
        const s = window.__perf.begin(a, b, 'ai');
        let casts = 0;
        s.events.on('skillStarted', () => (casts += 1));
        // AI 決策在模擬步進內寫入指令，所以施放指令包在最後一個控制器之後
        const act = eval(drive)(name);
        s.controllers.push({ update: act });
        const f = window.__perf.frames(seconds * 60, 5, null, 200000);
        return { ...f, casts, memory: window.__perf.memory() };
      }, { a: choice(a.id), b: choice(b.id), name, seconds, drive });
      for (const k of ['tris', 'calls', 'cpu']) all[k].push(...r[k]);
      used += r.casts;
      peakHeap = Math.max(peakHeap, r.memory.heapMB);
      rows.push({ 對戰: `${a.name} vs ${b.name}`, 面數最高: Math.max(...r.tris), 面數平均: Math.round(r.tris.reduce((x, y) => x + y, 0) / r.tris.length), 超過200k比例: +(r.tris.filter((t) => t > 2e5).length / r.tris.length).toFixed(3), 繪製最高: Math.max(...r.calls), 施放次數: r.casts, 分解: r.worst });
    }
    const after = await page.evaluate(() => window.__perf.memory());
    result.場景[name] = { 說明: SCENES[name], 場數: pairs.length, 施放次數: used, 面數: stat(all.tris), 超過200k比例: +(all.tris.filter((t) => t > 2e5).length / all.tris.length).toFixed(4), 繪製次數: stat(all.calls), CPU毫秒每幀_不含渲染: stat(all.cpu), 記憶體_開始: before, 記憶體_結束: after, 堆積最高MB: peakHeap, 各場: rows };
    const { 各場, ...summary } = result.場景[name];
    console.log(name, JSON.stringify(summary));
  }
}

if (mode === 'fps') {
  const seconds = +(arg ?? 15);
  result.場景 = {};
  const pairs = [['earth_sword_male', 'fire_sword_male'], ['fire_daggers_female', 'wind_daggers_female'], ['water_greatsword_female', 'thunder_greatsword_female']];
  for (const name of Object.keys(SCENES)) {
    result.場景[name] = [];
    for (const [a, b] of pairs) {
      const r = await page.evaluate(async ({ a, b, name, seconds, drive, adaptive }) => {
        const g = window.__arena;
        const s = window.__perf.begin(a, b, 'ai');
        s.controllers.push({ update: eval(drive)(name) });
        g.scene.adaptive = adaptive;
        g.loop.start();
        await new Promise((r) => setTimeout(r, 1500)); // 略過著色器首次編譯
        const times = [];
        await new Promise((done) => {
          let last = performance.now();
          const end = last + seconds * 1000;
          const tick = (now) => { times.push(now - last); last = now; now < end ? requestAnimationFrame(tick) : done(); };
          requestAnimationFrame(tick);
        });
        return { times: times.slice(1), ratio: g.scene.ratio, ...window.__perf.memory(), flow: g.state.current };
      }, { a: choice(a), b: choice(b), name, seconds, drive, adaptive: true });
      const total = r.times.reduce((x, y) => x + y, 0);
      const slow = [...r.times].sort((x, y) => y - x).slice(0, Math.max(1, Math.ceil(r.times.length * 0.01)));
      const row = { 對戰: `${CHARACTER_DATABASE[a].name} vs ${CHARACTER_DATABASE[b].name}`, 平均FPS: +(1000 * r.times.length / total).toFixed(1), 最慢1百分比FPS: +(1000 / (slow.reduce((x, y) => x + y, 0) / slow.length)).toFixed(1), 渲染解析度比例: +r.ratio.toFixed(2), 堆積MB: r.heapMB, 狀態: r.flow };
      if (r.flow !== 'BATTLE') throw new Error(`量測中途離開戰鬥（${r.flow}），數據無效`);
      result.場景[name].push(row);
      console.log(name, JSON.stringify(row));
    }
  }
}

result.頁面錯誤 = errors;
fs.writeFileSync(`perf-results/${mode}.json`, JSON.stringify(result, null, 1));
console.log(`顯示裝置：${result.顯示裝置}；頁面錯誤 ${errors.length}；結果在 perf-results/${mode}.json`);
await browser.close();
await server.close();
