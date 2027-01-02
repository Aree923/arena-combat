import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

/**
 * 72 名角色的逐項檢查，以程式指令直接驅動模擬（不經過鍵盤、滑鼠與畫面）。
 * 普攻連段與 AI 使用情況在 representatives.test.js，被動在各角色自己的測試。
 */
let sim;
beforeAll(initPhysics);
afterEach(() => { sim?.dispose(); sim = null; });

const setup = (id, distance) => {
  sim?.dispose();
  const [element, weapon, gender] = id.split('_');
  sim = createBattle({ player: { element, weapon, gender } });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.enemy.hp = 1e6;
};
const roster = Object.values(CHARACTER_DATABASE).sort((a, b) => a.number - b.number);
const label = (c) => ({ ...c, label: `${String(c.number).padStart(2, '0')} ${c.name}` });

describe('72 名角色逐項檢查（程式指令）', () => {
  it.each(roster.map(label))('$label｜重攻擊：輕放與滿蓄力都命中，蓄力傷害較高', ({ id }) => {
    const damage = (hold) => {
      setup(id, /bow|pistol/.test(id) ? 4 : 1.5);
      let total = 0;
      sim.events.on('hit', (e) => e.attacker === sim.player && e.attack.id === sim.player.weapon.heavy.id && (total += e.damage));
      run(sim, hold + 2, (i) => setCommand(sim.player, { heavy: i === 0, heavyHold: i < hold * 60, faceYaw: 0 }));
      return total;
    };
    const light = damage(0);
    expect(light).toBeGreaterThan(0);
    expect(damage(1.6)).toBeGreaterThan(light);
  });

  it.each(roster.map(label))('$label｜閃避：八個方向平均位移與無敵時間符合設定，結束後恢復可被擊中', ({ id }) => {
    let moved = 0;
    for (let k = 0; k < 8; k++) {
      setup(id, 9);
      const { dodge } = sim.player;
      const angle = (k / 8) * Math.PI * 2;
      let safe = 0;
      run(sim, dodge.duration + 0.1, (i) => {
        setCommand(sim.player, i === 0 ? { dodge: true, moveX: Math.sin(angle), moveZ: Math.cos(angle) } : {});
        if (sim.player.isInvulnerable) safe += 1 / 60;
      });
      expect(Math.abs(safe - (dodge.invulnerableTo - dodge.invulnerableFrom))).toBeLessThan(2.1 / 60);
      expect(sim.player.isInvulnerable).toBe(false);
      moved += Math.hypot(sim.player.position.x, sim.player.position.z) / dodge.distance / 8;
    }
    // 單次位移會因物理引擎偶爾吃掉一步而略短（見 docs/QUALITY_REPORT.md），所以看平均
    expect(moved).toBeGreaterThan(0.85);
    expect(moved).toBeLessThan(1.15);
  });

  it.each(roster.map(label))('$label｜Q、E、大招：造成傷害，或給予說明中的強化', ({ id, skills }) => {
    for (const [slot, skill] of Object.entries(skills)) {
      const def = SKILLS[skill];
      const [near, far] = def.ai;
      const distance = def.projectile?.spread ? Math.min(7, (near + far) / 2) : Math.min(3, Math.max(1.4, near + 0.4), far - 0.2);
      setup(id, distance);
      let damage = 0;
      for (const event of ['hit', 'tick', 'cloneHit']) sim.events.on(event, (e) => e.attacker === sim.player && (damage += e.damage));
      if (slot === 'ultimate') sim.player.skills.gainEnergy(100);
      if (def.encore) for (let i = 0; i < def.encore.worth; i++) sim.player.status.apply(def.encore.status, sim.player); // 靠層數追加的大招，以平常施放的層數計算
      run(sim, slot === 'ultimate' ? 6 : 3.5, (i) => {
        place(sim, sim.enemy, 0, distance, Math.PI); // 對手固定在原地，只檢查招式本身
        setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 });
      });
      if (def.buffs && !damage) for (const buff of def.buffs) expect(sim.player.status.has(buff), `${skill} ${buff}`).toBe(true);
      else expect(damage, skill).toBeGreaterThan(30);
      if (slot === 'ultimate') expect(damage, skill).toBeGreaterThan(180);
    }
  });
});
