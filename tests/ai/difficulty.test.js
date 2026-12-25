import { beforeAll, describe, expect, it } from 'vitest';
import { AI_STATE as A } from '../../src/ai/AIStateMachine.js';
import { DIFFICULTY, getDifficulty } from '../../src/ai/difficultyProfiles.js';
import { DODGE, ENERGY, ESCAPE } from '../../src/config/balanceConfig.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { addAI, createBattle, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);

/** 玩家不停接近並連打，統計 AI 的行為 */
function observe(difficulty, seconds = 60, seeds = [1, 2, 3, 4]) {
  const total = { dealt: 0, dodges: 0, attacks: 0, escapes: 0, chances: 0, states: new Set() };
  for (const seed of seeds) {
    const sim = createBattle();
    const ai = addAI(sim, sim.enemy, sim.player, seed, difficulty);
    sim.player.hp = sim.enemy.hp = 1e6;
    const mine = (key) => ({ character }) => character === sim.enemy && (total[key] += 1);
    sim.events.on('dodged', mine('dodges'));
    sim.events.on('attackStarted', mine('attacks'));
    sim.events.on('escaped', mine('escapes'));
    let combo = false;
    run(sim, seconds, () => {
      // 每次受擊中首次可脫身，算一次機會
      const can = sim.enemy.canEscape;
      if (can && !combo) total.chances += 1;
      combo = can || (combo && ai.state === A.HIT);
      const dx = sim.enemy.position.x - sim.player.position.x;
      const dz = sim.enemy.position.z - sim.player.position.z;
      const d = Math.hypot(dx, dz) || 1;
      const go = d > 1.7 ? 1 : 0;
      setCommand(sim.player, { attack: d < 2.5, faceYaw: Math.atan2(dx, dz), moveX: (dx / d) * go, moveZ: (dz / d) * go });
      total.states.add(ai.state);
    });
    total.dealt += sim.report.damageTaken;
    sim.dispose();
  }
  return total;
}

describe('三種難度', () => {
  it('行為有可辨識的差異：越難越常閃避與脫身，造成的傷害越高', () => {
    const [easy, normal, hard] = ['easy', 'normal', 'hard'].map((id) => observe(id));
    expect(normal.dealt).toBeGreaterThan(easy.dealt * 1.5);
    expect(hard.dealt).toBeGreaterThan(normal.dealt * 1.1);
    expect(normal.dodges).toBeGreaterThan(easy.dodges * 1.5);
    // 困難較少被打中，因此比較把握機會的比率，而不是總次數
    const rate = (o) => o.escapes / o.chances;
    expect(rate(normal)).toBeGreaterThan(rate(easy) * 1.5);
    expect(rate(hard)).toBeGreaterThan(rate(normal));
  });

  it('普通與困難會在劣勢時後撤', () => {
    const sim = createBattle();
    const ai = addAI(sim, sim.enemy, sim.player, 3, 'hard');
    addAI(sim, sim.player, sim.enemy, 8, 'hard');
    const states = new Set();
    // 維持低血量：脫身用掉之後就該後撤
    run(sim, 90, () => {
      sim.player.hp = 1e6;
      sim.enemy.hp = sim.enemy.stats.maxHp * 0.3;
      states.add(ai.state);
    });
    sim.dispose();
    expect(states).toContain(A.RETREAT);
  });

  it('難度設定不含任何戰鬥數值，角色屬性不受難度影響', () => {
    const forbidden = /hp|attack$|damage|defense|speed$|cooldown|energy/i;
    for (const profile of Object.values(DIFFICULTY)) {
      const keys = Object.keys(profile).filter((k) => k !== 'strafeSpeed');
      expect(keys.filter((k) => forbidden.test(k))).toEqual([]);
      expect(profile.strafeSpeed).toBeLessThanOrEqual(1);
    }
    const sim = createBattle();
    expect(sim.enemy.stats).toEqual(sim.player.stats);
    sim.dispose();
  });

  it('困難 AI 仍遵守閃避、脫身、技能冷卻與大招能量', () => {
    const sim = createBattle();
    addAI(sim, sim.enemy, sim.player, 7, 'hard');
    sim.player.hp = sim.enemy.hp = 1e6;
    const last = {};
    const spaced = (key, minimum) => {
      if (last[key] !== undefined) expect(sim.elapsed - last[key]).toBeGreaterThan(minimum - 0.05);
      last[key] = sim.elapsed;
    };
    let escaping = false;
    let energy = 0;
    sim.events.on('escaped', ({ character }) => {
      if (character !== sim.enemy) return;
      escaping = true;
      spaced('escape', ESCAPE.cooldown);
    });
    sim.events.on('dodged', ({ character }) => {
      if (character !== sim.enemy) return;
      if (!escaping) spaced('dodge', DODGE.cooldown);
      else last.dodge = sim.elapsed;
      escaping = false;
    });
    sim.events.on('skillStarted', ({ character, skill }) => {
      if (character !== sim.enemy) return;
      if (skill === SKILLS.fire_3) expect(energy).toBe(ENERGY.max);
      else spaced(skill.slot, skill.cooldown);
    });
    run(sim, 120, (i) => {
      energy = sim.enemy.skills.energy;
      setCommand(sim.player, { attack: i % 50 === 0, faceYaw: sim.enemy.yaw + Math.PI });
    });
    expect(last.skill1).toBeDefined();
    expect(last.skill2).toBeDefined();
  });

  it('未知難度會明確報錯', () => expect(() => getDifficulty('nope')).toThrow(/Unknown difficulty/));
});
