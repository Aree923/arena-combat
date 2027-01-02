/**
 * 音效試聽素材：固定操作錄一段對戰，畫面逐格截圖，聲音由遊戲自己的 AudioManager／MusicPlayer 接到離線 context 算出。
 * 先啟動 vite preview（4173）。用法：node tools/soundVideo.mjs <輸出資料夾> <dorn|lise|ui|角色id> <new|old> [nomusic] [noshots] [nosfx]
 * 輸出 <段>_<新舊>.wav 與 <段>/00000.jpg（30 fps）。
 */
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const [out, scene, mode, ...flags] = process.argv.slice(2);
const has = (f) => flags.includes(f);
const FPS = 30;
const dir = `${out}/${scene}`;
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(60_000);
page.on('pageerror', (e) => { console.log('頁面錯誤', e.message); process.exitCode = 1; });
await page.addInitScript(({ seconds, step, music }) => {
  localStorage.setItem('arena-combat.backdrop', '0');
  localStorage.setItem('arena-combat.fullscreen', 'off');
  localStorage.setItem('arena-combat.music', JSON.stringify({ on: music, volume: 0.5, turn: {} }));
  window.AudioContext = function () {
    const ctx = new OfflineAudioContext(2, 44100 * seconds, 44100);
    const waits = []; let at = -1;
    for (let i = 0; i * step < seconds - step; i++) waits.push(ctx.suspend(i * step));
    const resume = ctx.resume.bind(ctx); ctx.resume = async () => {}; // 只由錄影腳本推進
    window.__tick = async () => { at += 1; if (at === 0) window.__done = ctx.startRendering(); else resume(); await waits[at]; };
    window.__finish = async () => { resume(); for (let i = at + 1; i < waits.length; i++) { await waits[i]; resume(); } const b = await window.__done; const a = b.getChannelData(0), c = b.getChannelData(1), o = new Int16Array(a.length * 2); let peak = 0; for (let i = 0; i < a.length; i++) { peak = Math.max(peak, Math.abs(a[i]), Math.abs(c[i])); o[i * 2] = Math.max(-1, Math.min(1, a[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, c[i])) * 32767; } let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { peak, data: btoa(s) }; };
    return ctx;
  };
}, { seconds: 32, step: 1 / FPS, music: !has('nomusic') });
await page.goto('http://127.0.0.1:4173/?debug');
await page.waitForFunction(() => window.__arena?.session && window.__arena.state.is('MENU'));
await page.evaluate(({ old, nosfx }) => {
  const g = window.__arena; g.loop.stop(); g.scene.adaptive = false; g.scene.ratio = 1; g.scene.resize(); g.input.requestLock = () => {};
  let s = 11; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const synth = window.__synth = []; // 沒有音效檔而退回合成的聲音
  if (!old) { const play = g.audio.play.bind(g.audio); g.audio.play = (n, o) => { if (!g.audio.bank.has(n)) synth.push(n); return play(n, o); }; }
  if (old) { g.audio.bank.take = () => null; g.audio.bank.has = () => false; }
  if (nosfx) g.audio.setVolume(0);
  const cap = document.createElement('div'); cap.id = 'cap'; cap.style.cssText = 'position:fixed;left:0;right:0;top:14px;text-align:center;font:700 26px sans-serif;color:#fff;text-shadow:0 0 6px #000,0 2px 3px #000;z-index:9999;pointer-events:none'; document.body.append(cap);
  window.__cap = (t) => { cap.textContent = t; };
  window.__log = [];
}, { old: mode === 'old', nosfx: has('nosfx') });

let frame = 0;
const shoot = async () => { if (!has('noshots')) await page.screenshot({ path: `${dir}/${String(frame).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 }); frame += 1; };
/** 推進一格（兩個模擬步）；keys 為雙方這段期間按住的指令 */
const advance = async (n, act = {}) => {
  for (let i = 0; i < n; i++) {
    await page.evaluate(async ({ act, first, draw }) => {
      const g = window.__arena; if (window.__tick) await window.__tick();
      const paint = g.scene.render;
      for (let k = 0; k < 2; k++) {
        const sim = g.session.simulation;
        if (sim.__scripted) for (const who of ['player', 'enemy']) {
          const c = sim[who].command, want = act[who] ?? {};
          for (const key of ['attack', 'skill1', 'skill2', 'ultimate', 'dodge', 'heavy']) c[key] = want[key] === 'tap' ? first && k === 0 : !!want[key];
          c.heavyHold = !!want.heavyHold; c.moveX = want.moveX ?? 0; c.moveZ = want.moveZ ?? 0; c.faceYaw = Math.atan2(sim[who === 'player' ? 'enemy' : 'player'].position.x - sim[who].position.x, sim[who === 'player' ? 'enemy' : 'player'].position.z - sim[who].position.z);
        }
        if (!draw || k === 0) g.scene.render = () => {};
        g.loop.onFrame(1 / 60); g.scene.render = paint;
      }
    }, { act, first: i === 0, draw: !has('noshots') });
    await shoot();
  }
};
const cap = (t) => page.evaluate((v) => window.__cap(v), t);
const press = (name) => page.evaluate((n) => { [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === n && b.checkVisibility()).at(0).click(); }, name).catch((e) => { throw new Error(`找不到按鈕 ${name}：${e.message}`); });
const sleep = (ms) => page.waitForTimeout(ms);

if (scene === 'ui') {
  await sleep(1500); // 音效檔先載入，和玩家停在主畫面時一樣
  await press('AI 練習'); await sleep(1500);
  await cap('選單按鍵'); await advance(24);
  await press('返回'); await advance(20);
  await press('AI 練習'); await advance(20);
  await page.evaluate(() => { const r = document.querySelector('#character'); r.value = 'earth_greatsword_male'; r.dispatchEvent(new Event('change', { bubbles: true })); });
  await advance(26);
  await press('開始對戰'); await sleep(1500); await cap('開戰倒數');
  await advance(128); await cap('勝利');
  await page.evaluate(() => { const g = window.__arena, s = g.session.simulation; s.controllers.length = 0; s.__scripted = true; s.enemy.hp = 1; s.enemy.position.z = s.player.position.z + 2; s.enemy.position.x = s.player.position.x; s.physics.syncCharacter(s.enemy.id, s.enemy.position); });
  await advance(95, { player: { attack: 'tap' } });
} else {
  const [me, foe] = scene === 'dorn' ? ['earth_greatsword_male', 'wind_daggers_female'] : scene === 'lise' ? ['wind_daggers_female', 'earth_greatsword_male'] : [scene, 'earth_greatsword_male'];
  await page.evaluate(([me, foe]) => {
    const g = window.__arena, parse = (id) => { const [element, weapon, gender] = id.split('_'); return { element, weapon, gender }; };
    g.audio.unlock(); g.choice = parse(me); g.rival = parse(foe); g.startBattle(); g.countdown.finish();
    const s = g.session.simulation; s.controllers.length = 0; s.__scripted = true;
    for (const c of s.characters) { c.hp = c.stats.maxHp = 1e6; }
    for (const n of ['attackStarted', 'released', 'strikeLanded', 'hit', 'skillStarted', 'dodged', 'evaded', 'burst', 'charged']) s.events.on(n, (e) => window.__log.push([n, +s.elapsed.toFixed(3), (e.attack?.def ?? e.attack ?? e.skill ?? e.strike?.def)?.id ?? '']));
    window.__place = (gap) => { const z = gap / 2; s.player.position.x = 0; s.enemy.position.x = 0; s.player.position.z = -z; s.enemy.position.z = z; for (const c of s.characters) s.physics.syncCharacter(c.id, c.position); g.camera.snap(s.player.position, s.enemy.position); };
    window.__ready = () => { s.player.skills.gainEnergy(100); for (const k of ['skill1', 'skill2', 'ultimate', 'dodge']) for (const c of s.characters) c.cooldowns.start(k, 0); };
    window.__place(4);
  }, [me, foe]);
  await sleep(2500);
  const act = async (text, gap, frames, a) => { await cap(text); await page.evaluate((v) => { window.__place(v); window.__ready(); }, gap); await advance(8); for (const [n, keys] of a) await advance(n, keys); await advance(frames); };
  await cap('開戰'); await advance(36);
  const atk = { player: { attack: true } };
  if (scene === 'dorn') {
    await act('大劍普攻三段', 2.6, 22, [[78, atk]]);
    await act('石柱牢籠', 5, 50, [[2, { player: { skill1: 'tap' } }], [26, {}]]);
    await act('負岳突進', 5, 30, [[2, { player: { skill2: 'tap' } }], [26, {}]]);
    await act('大招 擎天群岳', 5, 48, [[2, { player: { ultimate: 'tap' } }], [84, {}]]);
  } else if (scene !== 'lise') {
    const { name, skills, far, hits, ends } = await page.evaluate(() => { const p = window.__arena.session.simulation.player, k = p.skills.skills; return { name: p.config.name, skills: ['skill1', 'skill2', 'ultimate'].map((slot) => [slot, k[slot].name]), far: /bow|pistol/.test(p.config.weapon), hits: p.weapon.attacks.reduce((t, a) => t + a.windup + a.active + (a.chainAfter ?? a.recovery), 0), ends: ['skill1', 'skill2', 'ultimate'].map((slot) => { const d = k[slot]; return d.windup + Math.max(d.active, (d.waves?.count ?? 1) * (d.waves?.interval ?? 0)) + (d.strike?.delay ?? 0) + Math.min(d.zone?.duration ?? 0, slot === 'ultimate' ? 5 : 1.5); }) }; });
    const short = name.split('・').at(-1);
    if (!has('brief')) await act(`${short} 普攻`, far ? 5 : 2.2, 14, [[Math.ceil(hits * FPS), atk]]);
    for (const [i, [slot, skill]] of skills.entries()) if (!has('brief') || slot === 'ultimate') await act(`${short} ${slot === 'ultimate' ? '大招 ' : ''}${skill}`, far ? 5 : 2.8, slot === 'ultimate' ? 38 : 24, [[2, { player: { [slot]: 'tap' } }], [Math.ceil(ends[i] * FPS), {}]]);
  } else {
    await act('匕首普攻六段', 1.7, 16, [[62, atk]]);
    await act('完美閃避對手的大劍，再反擊', 2, 16, [[8, { enemy: { attack: 'tap' } }], [3, { player: { dodge: 'tap', moveX: 1, moveZ: 1 } }], [14, {}], [30, atk]]);
    await act('穿風', 6, 26, [[2, { player: { skill2: 'tap' } }], [18, {}]]);
    await act('雙影隨行', 4, 20, [[2, { player: { skill1: 'tap' } }], [90, {}]]);
    await act('大招 千影亂舞', 5, 44, [[2, { player: { ultimate: 'tap' } }], [60, {}]]);
  }
}
const result = await page.evaluate(() => window.__finish());
const pcm = Buffer.from(result.data, 'base64').subarray(0, Math.round((frame / FPS) * 44100) * 4);
const head = Buffer.alloc(44); head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(`${out}/${scene}_${mode}${has('nomusic') ? '_sfx' : ''}${has('nosfx') ? '_music' : ''}.wav`, Buffer.concat([head, pcm]));
fs.writeFileSync(`${out}/${scene}_${mode}.log.json`, JSON.stringify(await page.evaluate(() => window.__log)));
const missing = await page.evaluate(() => [...new Set(window.__synth)]);
console.log(scene, mode, missing.length ? `合成：${missing}` : '', flags.join(' '), frame, '格', '峰值', result.peak.toFixed(2));
await browser.close();
