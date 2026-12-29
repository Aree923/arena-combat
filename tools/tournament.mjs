/**
 * 全員循環賽：72 名角色兩兩對打，雙方由同一種 AI 操作，位置互換各一場。
 * 用法：node tools/tournament.mjs [normal|hard] [輸出.json] [亂數種子] [只打幾分之一的場次]
 * 這是 AI 對 AI，不是真人；只用來找出明顯過強或過弱的角色。每人 142 場，誤差約正負 8 個百分點（95%）。
 */
import { availableParallelism } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { DIFFICULTY } from '../src/ai/difficultyProfiles.js';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../src/characters/characterFactory.js';
import { BattleSimulation } from '../src/combat/BattleSimulation.js';
import { AIController } from '../src/controllers/AIController.js';
import { createRng } from '../src/core/math.js';
import { initPhysics } from '../src/physics/PhysicsWorld.js';

const IDS = Object.keys(CHARACTER_DATABASE);
const LIMIT = 180; // 秒；時間到以剩餘血量比例判定
// 環境變數 OVERLAY 指向 {角色: {attack, maxHp}} 倍率檔，用來試算還沒寫進角色資料的調整
const OVERLAY = process.env.OVERLAY ? JSON.parse(readFileSync(process.env.OVERLAY)) : {};
const config = (id, rival) => {
  const [element, weapon, gender] = id.split('_');
  const c = createCharacterConfig({ element, weapon, gender, rival });
  const { attack = 1, maxHp = 1 } = OVERLAY[id] ?? {};
  return { ...c, stats: { ...c.stats, attack: c.stats.attack * attack, maxHp: Math.round(c.stats.maxHp * maxHp) } };
};

function fight(i, j, profile, salt) {
  const sim = new BattleSimulation({ playerConfig: config(IDS[i]), enemyConfig: config(IDS[j], true) });
  const seed = (i * 72 + j) * 13 + salt * 100_003 + 1;
  for (const [c, t, s] of [[sim.player, sim.enemy, 1], [sim.enemy, sim.player, 2]]) sim.controllers.push(new AIController({ character: c, target: t, profile, hazards: sim.combat.hazards, random: createRng(seed * 7 + s) }));
  let time = 0;
  while (sim.player.isAlive && sim.enemy.isAlive && time < LIMIT) { sim.step(1 / 60); time += 1 / 60; }
  const [a, b] = [sim.player, sim.enemy].map((c) => c.hp / c.stats.maxHp);
  sim.dispose();
  return { i, j, win: a > b ? 1 : a < b ? 0 : 0.5, margin: a - b, time };
}

if (!isMainThread) {
  await initPhysics();
  const { profile, salt, part, parts, stride } = workerData;
  const out = [];
  for (let i = 0; i < IDS.length; i++) for (let j = 0; j < IDS.length; j++) if (i !== j && (i + j) % stride === salt % stride && (i * 72 + j) % parts === part) out.push(fight(i, j, DIFFICULTY[profile], salt));
  parentPort.postMessage(out);
} else {
  const [profile = 'normal', file, salt = '1', stride = '1'] = process.argv.slice(2);
  const parts = availableParallelism();
  const games = (await Promise.all(Array.from({ length: parts }, (_, part) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { profile, salt: +salt, part, parts, stride: +stride } });
    w.on('message', ok).on('error', no);
  })))).flat();
  const tally = (key) => {
    const t = {};
    for (const g of games) for (const [me, foe, win] of [[g.i, g.j, g.win], [g.j, g.i, 1 - g.win]]) {
      const [a, b] = [key(IDS[me]), key(IDS[foe])];
      if (a === b) continue; // 同類互打一定是五成，不計
      (t[a] ??= [0, 0])[0] += win; t[a][1] += 1;
    }
    return Object.entries(t).map(([k, [w, n]]) => [k, w / n]).sort((x, y) => y[1] - x[1]);
  };
  const chars = tally((id) => id);
  const pct = (v) => `${(v * 100).toFixed(0)}%`;
  console.log(`${profile}：${games.length} 場，平均 ${(games.reduce((s, g) => s + g.time, 0) / games.length).toFixed(0)} 秒，時間到 ${games.filter((g) => g.time >= LIMIT).length} 場`);
  console.log('角色', chars.map(([id, v]) => `${CHARACTER_DATABASE[id].name.split('・')[1]}(${id.split('_')[1]}) ${pct(v)}`).join('、'));
  console.log('武器', tally((id) => id.split('_')[1]).map(([k, v]) => `${k} ${pct(v)}`).join('、'));
  console.log('屬性', tally((id) => id.split('_')[0]).map(([k, v]) => `${k} ${pct(v)}`).join('、'));
  if (file) writeFileSync(file, JSON.stringify({ profile, rates: Object.fromEntries(chars), games }));
}
