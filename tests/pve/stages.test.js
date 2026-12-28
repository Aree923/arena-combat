import { beforeAll, describe, expect, it } from 'vitest';
import { DIFFICULTY } from '../../src/ai/difficultyProfiles.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { BattleSimulation } from '../../src/combat/BattleSimulation.js';
import { INPUT_BYTES } from '../../src/net/protocol.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { BOSS_DIFFICULTY, bossProfile, describeBoss } from '../../src/pve/bossProfiles.js';
import { BASE_CHARACTERS, REGIONS, STAGES, getStage, parseId } from '../../src/pve/stages.js';
import { StageBattle, stageFighters } from '../../src/pve/StageBattle.js';
import { playStage } from './helpers.js';

beforeAll(initPhysics);
const ALL = Object.keys(CHARACTER_DATABASE);

describe('關卡資料', () => {
  it('72 名＝6 名基礎＋66 名 Boss，沒有遺漏也沒有重複', () => {
    expect(ALL).toHaveLength(72);
    expect(Object.keys(STAGES)).toHaveLength(66);
    expect([...BASE_CHARACTERS, ...Object.values(STAGES).map((s) => s.character)].sort()).toEqual([...ALL].sort());
  });
  it('六個區域各 1 名基礎、11 名 Boss，元素正確', () => {
    expect(REGIONS).toHaveLength(6);
    for (const r of REGIONS) {
      expect(parseId(r.base).element).toBe(r.id);
      expect(r.stages).toHaveLength(11);
      expect(r.stages.map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      for (const s of r.stages) expect(parseId(s.character).element).toBe(r.id);
    }
  });
  it('基礎角色涵蓋六元素、六武器、三男三女', () => {
    const parts = BASE_CHARACTERS.map(parseId);
    expect(new Set(parts.map((p) => p.element)).size).toBe(6);
    expect(new Set(parts.map((p) => p.weapon)).size).toBe(6);
    expect(parts.filter((p) => p.gender === 'male')).toHaveLength(3);
  });
  it('Boss 與解鎖後的角色是同一份資料：能力、技能、被動、連段都相同', () => {
    for (const { id, character } of Object.values(STAGES)) {
      const boss = stageFighters(id, 'fire_sword_male').enemyConfig;
      const mine = createCharacterConfig(parseId(character));
      for (const key of ['id', 'name', 'gender', 'element', 'weapon', 'stats', 'skills', 'passive', 'combo', 'dodge']) expect(boss[key], `${id}.${key}`).toEqual(mine[key]);
    }
  });
  it('不存在的關卡與基礎角色都沒有關卡', () => {
    for (const id of ['nope', 'fire_sword_male', '__proto__', 'constructor']) expect(getStage(id)).toBe(null);
  });
});

describe('Boss 的 AI', () => {
  it('難度與打法只有決策參數，沒有任何戰鬥數值', () => {
    const allowed = new Set([...Object.keys(DIFFICULTY.normal), 'comboUltimate']);
    for (const id of Object.keys(STAGES)) for (const d of Object.keys(BOSS_DIFFICULTY)) {
      const profile = bossProfile(id, d);
      for (const [key, value] of Object.entries(profile)) {
        expect(allowed.has(key), key).toBe(true);
        if (/Chance$|retreat|resourceSense/.test(key)) expect(value).toBeLessThanOrEqual(1);
      }
    }
  });
  it('不同武器與元素有不同的打法', () => {
    const styles = new Set(Object.keys(STAGES).map((id) => describeBoss(id).style));
    expect(styles.size).toBe(36);
    expect(bossProfile('fire_axe_male', 'normal').retreat).toBeLessThan(bossProfile('fire_bow_male', 'normal').retreat);
    expect(bossProfile('fire_greatsword_male', 'normal').heavyChance).toBeGreaterThan(bossProfile('fire_daggers_male', 'normal').heavyChance * 2);
  });
  it('遠程 Boss 會保持距離，近戰 Boss 會靠近', () => {
    const average = (stageId) => {
      let sum = 0;
      let n = 0;
      playStage({ stageId, character: 'earth_greatsword_male', limit: 1500, seed: 4, bot: () => () => ({ x: 0, y: 0, yaw: 0, hold: false, pressed: new Set() }), onStep: (s) => { sum += Math.hypot(s.player.position.x - s.enemy.position.x, s.player.position.z - s.enemy.position.z); n += 1; } });
      return sum / n;
    };
    expect(average('fire_bow_female')).toBeGreaterThan(average('fire_daggers_male') + 1.5);
  });
  it('難度越高，Boss 對同一個對手的輸出越高（同樣的 HP 與攻擊力）', () => {
    const ids = Object.keys(STAGES).filter((_, i) => i % 3 === 0);
    const [normal, hard, extreme] = ['normal', 'hard', 'extreme'].map((difficulty) => ids.reduce((sum, stageId, i) => {
      const r = playStage({ stageId, difficulty, character: BASE_CHARACTERS[i % 6], seed: i + 1 });
      expect(r.outcome, `${stageId} ${difficulty}`).not.toBe(null);
      return sum + r.report.damageTaken / r.steps;
    }, 0));
    expect(hard).toBeGreaterThan(normal * 1.05);
    expect(extreme).toBeGreaterThan(hard * 1.05);
  }, 90_000);
});

describe('重現', () => {
  const replay = (options, record) => {
    const simulation = new BattleSimulation(stageFighters(options.stageId, options.character));
    const battle = new StageBattle(simulation, options);
    const view = new DataView(record.buffer, record.byteOffset, record.length);
    for (let at = 0; at < record.length; at += INPUT_BYTES) battle.step(view, at);
    const result = { outcome: simulation.outcome, hp: simulation.player.hp, bossHp: simulation.enemy.hp, x: simulation.player.position.x, bx: simulation.enemy.position.x };
    simulation.dispose();
    return result;
  };
  it('只用種子與操作紀錄重打，HP、位置與勝負完全相同；換種子就不同', () => {
    for (const [stageId, character, difficulty] of [['water_bow_female', 'fire_sword_male', 'normal'], ['wind_daggers_male', 'thunder_bow_male', 'extreme'], ['earth_axe_male', 'wind_daggers_female', 'hard']]) {
      let last;
      const played = playStage({ stageId, character, difficulty, seed: 99, onStep: (s) => { last = { x: s.player.position.x, bx: s.enemy.position.x }; } });
      const options = { stageId, character, difficulty, seed: 99 };
      expect(replay(options, played.record)).toEqual({ outcome: played.outcome, hp: played.hp, bossHp: played.bossHp, ...last });
      expect(replay({ ...options, seed: 100 }, played.record)).not.toMatchObject({ hp: played.hp, bossHp: played.bossHp, ...last });
    }
  });
});
