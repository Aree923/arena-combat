/**
 * 平衡稽核：專屬角色兩兩對打（雙方都是普通難度 AI），統計勝率與傷害來源。
 * 用法：node tools/balance.mjs [每人抽幾名對手] [只看某角色或屬性，例如 fire_bow_male、wind] [亂數種子]
 *   每名角色抽出固定間隔的對手，雙方位置各半；同一種子每次結果相同。
 */
import { BattleSimulation } from '../src/combat/BattleSimulation.js';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../src/characters/characterFactory.js';
import { AIController } from '../src/controllers/AIController.js';
import { DIFFICULTY } from '../src/ai/difficultyProfiles.js';
import { createRng } from '../src/core/math.js';
import { initPhysics } from '../src/physics/PhysicsWorld.js';

await initPhysics();
const sample = +(process.argv[2] ?? 12);
const focus = process.argv[3];
const salt = +(process.argv[4] ?? 1);
const kits = Object.keys(CHARACTER_DATABASE).map((id) => { const [element, weapon, gender] = id.split('_'); return { id, element, weapon, gender }; });
const stat = Object.fromEntries(kits.map((k) => [k.id, { win: 0, n: 0, time: 0, dealt: 0, ult: 0, by: {} }]));
const wanted = (k) => !focus || focus === '-' || k.id === focus || k.element === focus;

for (const [i, one] of kits.entries()) for (let step = 1; step <= sample; step++) {
  const j = (i + Math.round((step * kits.length) / (sample + 1)) + salt) % kits.length;
  const two = kits[j];
  if (i === j || !(wanted(one) || (focus !== undefined && kits.find((k) => k.id === focus) && wanted(two)))) continue;
  {
    const r = salt;
    const sim = new BattleSimulation({ playerConfig: createCharacterConfig(one), enemyConfig: createCharacterConfig({ ...two, rival: true }) });
    const seed = i * 1000 + j * 10 + r + 1;
    for (const [c, t, s] of [[sim.player, sim.enemy, 1], [sim.enemy, sim.player, 2]]) sim.controllers.push(new AIController({ character: c, target: t, profile: DIFFICULTY.normal, hazards: sim.combat.hazards, random: createRng(seed * 7 + s) }));
    const note = (attacker, key, damage) => { const s = stat[attacker.config.id]; s.dealt += damage; s.by[key] = (s.by[key] ?? 0) + damage; };
    sim.events.on('hit', (e) => note(e.attacker, e.attack.id, e.damage));
    sim.events.on('tick', (e) => note(e.attacker, `持續:${e.source}`, e.damage));
    sim.events.on('skillStarted', (e) => e.skill.slot === 'ultimate' && (stat[e.character.config.id].ult += 1));
    let t = 0;
    while (sim.player.isAlive && sim.enemy.isAlive && t < 180) { sim.step(1 / 60); t += 1 / 60; }
    for (const [me, foe] of [[sim.player, sim.enemy], [sim.enemy, sim.player]]) {
      const s = stat[me.config.id];
      s.n += 1; s.time += t;
      if (me.isAlive && !foe.isAlive) s.win += 1; else if (me.isAlive === foe.isAlive) s.win += 0.5;
    }
    sim.dispose();
  }
}
const rows = kits.filter(wanted).map((k) => [createCharacterConfig(k).name, stat[k.id]]).sort((a, b) => b[1].win / b[1].n - a[1].win / a[1].n);
for (const [name, s] of rows) {
  const top = Object.entries(s.by).sort((a, b) => b[1] - a[1]).slice(0, kits.some((k) => k.id === focus) ? 20 : 5).map(([k, v]) => `${k} ${Math.round((v / s.dealt) * 100)}%`).join('、');
  console.log(`${name.padEnd(8, '　')} 勝率 ${(100 * s.win / s.n).toFixed(0).padStart(3)}%  每場 ${(s.time / s.n).toFixed(0)} 秒  大招 ${(s.ult / s.n).toFixed(1)} 次  ${top}`);
}
