import { beforeAll, describe, expect, it } from 'vitest';
import { STATUS_EFFECTS } from '../../src/config/balanceConfig.js';
import { AFTERMATH } from '../../src/pve/bossSkills.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
/** 區域放在原點，施放者站遠；對手站在離中心 from 公尺處 */
const caught = (def, from, command = () => ({})) => {
  const sim = createBattle();
  const { player, enemy } = sim;
  place(sim, player, 0, -14);
  place(sim, enemy, 0, from);
  sim.combat.hazards.spawnZone(player, { ...def, zone: { ...def.zone, attach: false, damage: 0, eruption: undefined, finale: undefined } }, { x: 0, z: 0 });
  const [zone] = sim.combat.hazards.zones;
  const gap = () => Math.hypot(enemy.position.x - zone.position.x, enemy.position.z - zone.position.z);
  return { sim, enemy, gap, go: (seconds) => run(sim, seconds, (i) => setCommand(enemy, command(i))) };
};
const away = () => ({ moveZ: 1 });

describe('牽引', () => {
  it('在範圍內走路變慢，離開後馬上恢復', () => {
    const { sim, enemy, go } = caught(SKILLS.rena_twister, 1, away);
    go(0.3);
    expect(enemy.status.has('dragged')).toBe(true);
    expect(enemy.velocity.z).toBeCloseTo(enemy.stats.moveSpeed * STATUS_EFFECTS.dragged.speed, 1);
    place(sim, enemy, 0, 8);
    go(0.5);
    expect(enemy.status.has('dragged')).toBe(false);
    expect(enemy.velocity.z).toBeCloseTo(enemy.stats.moveSpeed, 1);
    sim.dispose();
  });

  it('不和其他減速疊加：區域自己會減速，或身上已有減速時只算一種', () => {
    const own = caught(SKILLS.ada_q, 1, away);
    own.go(1);
    expect(own.enemy.status.has('dragged')).toBe(false);
    expect(own.enemy.status.speedScale).toBe(STATUS_EFFECTS.mired.speed);
    const other = caught(SKILLS.rena_q, 1, away);
    other.enemy.status.apply('soaked', other.sim.player);
    other.go(0.5);
    expect(other.enemy.status.speedScale).toBe(STATUS_EFFECTS.soaked.speed);
    own.sim.dispose(); other.sim.dispose();
  });

  it.each(['rena_q', 'rena_twister', 'ivan_trap', 'aria_whirl', 'fina_eddy', 'noah_draft', 'ada_q', 'water_2'])('%s：一次閃避就能脫離', (id) => {
    const def = SKILLS[id];
    const { sim, enemy, gap, go } = caught(def, def.zone.radius / 2, (i) => ({ moveZ: 1, dodge: i === 18 }));
    go(0.75);
    expect(gap()).toBeGreaterThan(def.zone.radius + enemy.body.radius);
    sim.dispose();
  });

  it('被吸住時仍可以走動與出招，不是硬控', () => {
    const { sim, enemy, go } = caught(SKILLS.vera_u, 3, (i) => ({ moveX: 1, attack: i === 30 }));
    go(0.4);
    expect(enemy.velocity.x).toBeGreaterThan(3);
    go(0.55);
    expect(enemy.attack).not.toBeNull();
    sim.dispose();
  });

  it('Boss 的餘威「迴風」不加減速', () => {
    const { sim, enemy, go } = caught(AFTERMATH.wind.pull, 2, away);
    go(0.5);
    expect(enemy.status.has('dragged')).toBe(false);
    sim.dispose();
  });
});
