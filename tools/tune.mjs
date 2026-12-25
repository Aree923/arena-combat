/**
 * 能力值微調：反覆讓全部角色以 AI 對打，把勝率偏離五成的角色往回拉。
 * 只輸出建議值，不改動原始碼。用法：node tools/tune.mjs [輪數] [可調整的角色 id 前綴，逗號分隔；預設全部]
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { BattleSimulation } from '../src/combat/BattleSimulation.js';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../src/characters/characterFactory.js';
import { AIController } from '../src/controllers/AIController.js';
import { DIFFICULTY } from '../src/ai/difficultyProfiles.js';
import { createRng } from '../src/core/math.js';
import { initPhysics } from '../src/physics/PhysicsWorld.js';

const ids = Object.keys(CHARACTER_DATABASE);
const THREADS = 2;

if (!isMainThread) {
  await initPhysics();
  const config = (id, scale, rival) => {
    const [element, weapon, gender] = id.split('_');
    const c = createCharacterConfig({ element, weapon, gender, rival });
    return { ...c, stats: { ...c.stats, attack: c.stats.attack * scale ** 0.6, maxHp: c.stats.maxHp * scale ** 0.4 } };
  };
  parentPort.on('message', ({ pairs, scale }) => {
    const results = pairs.map(([a, b, seed]) => {
      const sim = new BattleSimulation({ playerConfig: config(a, scale[a], false), enemyConfig: config(b, scale[b], true) });
      for (const [c, t, s] of [[sim.player, sim.enemy, 1], [sim.enemy, sim.player, 2]]) sim.controllers.push(new AIController({ character: c, target: t, profile: DIFFICULTY.normal, hazards: sim.combat.hazards, random: createRng(seed * 7 + s) }));
      let t = 0;
      while (sim.player.isAlive && sim.enemy.isAlive && t < 200) { sim.step(1 / 60); t += 1 / 60; }
      const [x, y] = [sim.player, sim.enemy].map((c) => c.hp / c.stats.maxHp);
      sim.dispose();
      // 以剩餘血量差當分數，比只看輸贏更快收斂
      return [a, b, 0.5 + 0.35 * Math.sign(x - y) + 0.15 * (x - y)];
    });
    parentPort.postMessage(results);
  });
} else {
  const rounds = +(process.argv[2] ?? 8);
  const free = (process.argv[3] ?? '').split(',').filter(Boolean);
  const movable = (id) => !free.length || free.some((p) => id.startsWith(p));
  const scale = Object.fromEntries(ids.map((id) => [id, 1]));
  const workers = Array.from({ length: THREADS }, () => new Worker(new URL(import.meta.url)));
  const random = createRng(20261225);
  let average = Object.fromEntries(ids.map((id) => [id, 1]));
  for (let round = 0; round < rounds; round++) {
    const pairs = [];
    for (let k = 0; k < 10; k++) {
      const order = [...ids].sort(() => random() - 0.5);
      for (let i = 0; i < order.length; i += 2) pairs.push([order[i], order[i + 1], round * 1000 + k * 100 + i]);
    }
    const results = (await Promise.all(workers.map((w, n) => new Promise((resolve) => { w.once('message', resolve); w.postMessage({ scale, pairs: pairs.filter((_, i) => i % THREADS === n) }); })))).flat();
    const score = Object.fromEntries(ids.map((id) => [id, []]));
    for (const [a, b, s] of results) { score[a].push(s); score[b].push(1 - s); }
    const step = 0.24 / (1 + round * 0.12);
    for (const id of ids.filter(movable)) {
      const mean = score[id].reduce((x, y) => x + y, 0) / score[id].length;
      scale[id] = Math.min(1.4, Math.max(0.72, scale[id] * Math.exp(step * (0.5 - mean))));
      if (round >= rounds / 2) average[id] = round === Math.ceil(rounds / 2) ? scale[id] : average[id] * 0.6 + scale[id] * 0.4;
    }
    const all = ids.map((id) => score[id].reduce((x, y) => x + y, 0) / score[id].length);
    console.log(`第 ${round + 1} 輪：分數標準差 ${Math.sqrt(all.reduce((s, v) => s + (v - 0.5) ** 2, 0) / all.length).toFixed(3)}`);
  }
  for (const id of ids.filter(movable)) console.log(id, average[id].toFixed(3));
  await Promise.all(workers.map((w) => w.terminate()));
}
