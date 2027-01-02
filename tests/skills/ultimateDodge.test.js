import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { createRng } from '../../src/core/math.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { ELEMENTS } from '../../src/elements/elementDefinitions.js';
import { createBattle, place, setCommand } from '../helpers.js';

beforeAll(initPhysics);

const KITS = [
  ...Object.keys(ELEMENTS).map((element) => ({ name: element, element, weapon: 'sword', gender: 'female', generic: true })),
  ...Object.values(CHARACTER_DATABASE).map(({ id, name }) => {
    const [element, weapon, gender] = id.split('_');
    return { name, element, weapon, gender };
  }),
];
const DODGE_LEAD = 0.07; // 命中前多久按下閃避

/** 距離下一次命中的秒數；沒有威脅時為 Infinity */
function nextImpact(caster, target, hazards) {
  const times = [Infinity];
  const { attack } = caster;
  if (attack && ['area', 'melee'].includes(attack.def.kind)) {
    const { windup, multiHit } = attack.def;
    if (attack.elapsed < windup) times.push(windup - attack.elapsed);
    else if (multiHit && attack.round < multiHit.count - 1) times.push(windup + (attack.round + 1) * multiHit.interval - attack.elapsed);
  }
  const distance = (h) => Math.hypot(target.position.x - h.position.x, target.position.z - h.position.z);
  for (const p of hazards.projectiles) {
    const contact = p.def.projectile.thickness + target.body.radius;
    if (!p.hitIds.has(target.id)) times.push(Math.max(0, distance(p) - contact) / p.def.projectile.speed);
  }
  for (const s of hazards.strikes) if (distance(s) < s.radius + 0.5) times.push(s.remaining);
  return Math.min(...times);
}

/** 平均受到的傷害；evade 為真時，側移遠離，並在每次命中前以正確方向完美閃避 */
function averageDamage(kit, evade, runs = 24) {
  const totals = [];
  for (let seed = 1; seed <= runs; seed++) {
    const random = createRng(seed);
    const sim = createBattle({ player: kit });
    const { player: caster, enemy: target } = sim;
    place(sim, caster, 0, 0, 0);
    place(sim, target, 0, 2 + random() * 2.2, Math.PI);
    caster.skills.gainEnergy(100);
    const { encore } = caster.skills.skills.ultimate;
    if (encore) for (let i = 0; i < encore.worth; i++) caster.status.apply(encore.status, caster); // 靠層數追加的大招，以平常施放的層數計算
    let total = 0;
    sim.events.on('hit', (e) => (total += e.damage));
    sim.events.on('tick', (e) => (total += e.damage));
    const side = random() < 0.5 ? -1 : 1;
    for (let i = 0; i < 480; i++) {
      const dx = target.position.x - caster.position.x;
      const dz = target.position.z - caster.position.z;
      const d = Math.hypot(dx, dz) || 1;
      setCommand(caster, { ultimate: i === 0, faceYaw: Math.atan2(dx, dz) });
      const dodge = target.canDodge && nextImpact(caster, target, sim.combat.hazards) <= DODGE_LEAD;
      // 波浪要迎面穿過；往後閃會一直留在波浪裡
      const away = dodge && sim.combat.hazards.projectiles.length ? -0.8 : 0.8;
      setCommand(target, evade ? { moveX: (dz * side + dx * away) / d, moveZ: (-dx * side + dz * away) / d, dodge } : {});
      sim.step(1 / 60);
    }
    totals.push(total);
    sim.dispose();
  }
  return { average: totals.reduce((a, b) => a + b, 0) / runs, least: Math.min(...totals) };
}

describe('大招很難完全躲開', () => {
  it.each(KITS)('$name：時機完美的閃避能減少傷害，但躲不完', (kit) => {
    const full = averageDamage(kit, false, 6).average;
    const { average, least } = averageDamage(kit, true);
    expect(least).toBeGreaterThan(0);
    expect(average / full).toBeGreaterThan(0.3);
    if (kit.name === '白銀・艾莉絲') expect(average).toBeCloseTo(full, 6); // 使用者指定必中：放出來就躲不掉
    else expect(average / full).toBeLessThan(0.95); // 閃避仍然有意義
  });
});
