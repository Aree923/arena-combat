/**
 * 平衡稽核：專屬角色兩兩對打（雙方都是普通難度 AI），統計勝率與傷害來源。
 * 用法：node tools/balance.mjs [每組場數] [只看某角色的傷害來源，例如 fire_bow_male]
 */
import { BattleSimulation } from '../src/combat/BattleSimulation.js';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../src/characters/characterFactory.js';
import { AIController } from '../src/controllers/AIController.js';
import { DIFFICULTY } from '../src/ai/difficultyProfiles.js';
import { createRng } from '../src/core/math.js';
import { initPhysics } from '../src/physics/PhysicsWorld.js';

await initPhysics();
const rounds = +(process.argv[2] ?? 2);
const focus = process.argv[3];
const kits = Object.keys(CHARACTER_DATABASE).map((id) => { const [element, weapon, gender] = id.split('_'); return { id, element, weapon, gender }; });
const stat = Object.fromEntries(kits.map((k) => [k.id, { win: 0, n: 0, time: 0, dealt: 0, ult: 0, by: {} }]));

for (const [i, one] of kits.entries()) for (const [j, two] of kits.entries()) {
  if (i === j) continue;
  if (focus && ![one.id, two.id].includes(focus)) continue;
  for (let r = 0; r < rounds; r++) {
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
const rows = kits.filter((k) => !focus || k.id === focus).map((k) => [createCharacterConfig(k).name, stat[k.id]]).sort((a, b) => b[1].win / b[1].n - a[1].win / a[1].n);
for (const [name, s] of rows) {
  const top = Object.entries(s.by).sort((a, b) => b[1] - a[1]).slice(0, focus ? 20 : 4).map(([k, v]) => `${k} ${Math.round((v / s.dealt) * 100)}%`).join('、');
  console.log(`${name.padEnd(8, '　')} 勝率 ${(100 * s.win / s.n).toFixed(0).padStart(3)}%  每場 ${(s.time / s.n).toFixed(0)} 秒  大招 ${(s.ult / s.n).toFixed(1)} 次  ${top}`);
}
