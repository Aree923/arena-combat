import { beforeAll, describe, expect, it } from 'vitest';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { BattleSimulation } from '../../src/combat/BattleSimulation.js';
import { Modifiers, appliesTo, attackType } from '../../src/combat/Modifiers.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { AFTERMATH, BOSS_BOOST, bossEffects, describeBoost } from '../../src/pve/bossSkills.js';
import { STRENGTH, formatValue, stageEffects, wardOf } from '../../src/pve/stageEffects.js';
import { BASE_CHARACTERS, REGIONS, STAGES, grantsCharacter, parseId } from '../../src/pve/stages.js';
import { StageBattle, stageFighters } from '../../src/pve/StageBattle.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { effectIcon } from '../../src/ui/effectIcons.js';
import { place, run } from '../helpers.js';

beforeAll(initPhysics);
const IDS = Object.keys(STAGES);
const config = (id) => createCharacterConfig(parseId(id));

/** 讓一方對另一方打出一下指定的招式，回傳造成的傷害。兩邊都不會自己行動 */
function strike({ attacker, target = 'earth_sword_male', def = { multiplier: 1 }, mine = [], theirs = [], prepare }) {
  const sim = new BattleSimulation({ playerConfig: config(attacker), enemyConfig: config(target) });
  if (mine) new Modifiers(sim.player, mine);
  if (theirs) new Modifiers(sim.enemy, theirs);
  prepare?.(sim);
  let damage = 0;
  sim.events.on('hit', (e) => { if (e.attacker === sim.player) damage = e.damage; });
  sim.player.bonus.damage = 1;
  place(sim, sim.player, 0, -1);
  place(sim, sim.enemy, 0, 1);
  const base = { id: 't', kind: 'strike', height: 3, reaction: 'light', knockback: 0, poise: 0, dodgeable: true, strike: { delay: 0.01, radius: 3 }, ...def };
  sim.combat.hazards.spawnStrike(sim.player, base, sim.enemy.position);
  run(sim, 0.1);
  sim.dispose();
  return damage;
}
const plain = (attacker, def) => strike({ attacker, def, mine: null, theirs: null });
const buff = (stage, key, difficulty = 'hard') => stageEffects(stage, difficulty).buffs.filter((e) => e.id === `${stage}:${key}`);

describe('驗收：Buff 只對符合的角色與攻擊生效', () => {
  it('火屬性角色得到火屬性加成；非火屬性完全沒有', () => {
    const fire = buff('fire_axe_male', 'element');
    expect(fire[0]).toMatchObject({ stat: 'damage', element: 'fire', value: 0.2 });
    expect(strike({ attacker: 'fire_sword_male', mine: fire })).toBe(Math.round(config('fire_sword_male').stats.attack * 1.2));
    for (const other of ['water_sword_male', 'physical_axe_female', 'thunder_bow_male']) expect(strike({ attacker: other, mine: fire }), other).toBe(plain(other));
  });
  it('大劍角色得到大劍加成；其他武器沒有', () => {
    const greatsword = buff('water_greatsword_male', 'weapon');
    expect(greatsword[0]).toMatchObject({ weapon: 'greatsword', value: 0.2 });
    expect(strike({ attacker: 'earth_greatsword_male', mine: greatsword })).toBe(Math.round(createCharacterConfig(parseId('earth_greatsword_male')).stats.attack * 1.2));
    for (const other of ['fire_sword_male', 'physical_axe_female']) expect(strike({ attacker: other, mine: greatsword }), other).toBe(plain(other));
  });
  it('攻擊類型：普攻、技能、大招的加成各管各的，持續傷害不屬於任何一種', () => {
    expect([{ multiplier: 1 }, { heavy: true }, { slot: 'skill1' }, { slot: 'skill2' }, { slot: 'ultimate' }, null].map(attackType)).toEqual(['normal', 'normal', 'skill', 'skill', 'ultimate', null]);
    const only = (attack) => [{ id: 'x', stat: 'damage', attack, value: 0.5 }];
    const [normal, skill, ultimate] = [{ multiplier: 1 }, { multiplier: 1, slot: 'skill1' }, { multiplier: 1, slot: 'ultimate' }];
    const base = plain('fire_sword_male');
    for (const [attack, hit] of [['normal', normal], ['skill', skill], ['ultimate', ultimate]]) for (const def of [normal, skill, ultimate]) {
      expect(strike({ attacker: 'fire_sword_male', def, mine: only(attack) })).toBe(def === hit ? Math.round(config('fire_sword_male').stats.attack * 1.5) : base);
    }
  });
  it('多個 Buff 先相加再乘一次；同一個 Buff 重複給也只算一次', () => {
    const both = [...buff('fire_greatsword_male', 'element'), ...buff('fire_greatsword_male', 'weapon')];
    const { attack } = config('fire_greatsword_female').stats;
    expect(strike({ attacker: 'fire_greatsword_female', mine: both })).toBe(Math.round(attack * 1.4));
    expect(strike({ attacker: 'fire_greatsword_female', mine: [...both, ...both, both[0]] })).toBe(Math.round(attack * 1.4));
  });
  it('持續傷害也套用元素與武器加成，而且只套用一次', () => {
    const burn = (mine) => {
      const sim = new BattleSimulation({ playerConfig: config('fire_sword_male'), enemyConfig: config('earth_sword_male') });
      if (mine) new Modifiers(sim.player, mine);
      const ticks = [];
      sim.events.on('tick', (e) => ticks.push(e.damage));
      sim.enemy.status.apply('burn', sim.player);
      run(sim, 1);
      sim.dispose();
      return ticks[0];
    };
    expect(burn(null)).toBe(9);
    expect(burn(buff('fire_axe_male', 'element'))).toBe(11);
    expect(burn([{ id: 's', stat: 'damage', attack: 'skill', value: 1 }])).toBe(9);
  });
});

describe('其他增益與壓制真的有作用', () => {
  const character = (effects, id = 'wind_sword_male') => { const sim = new BattleSimulation({ playerConfig: config(id), enemyConfig: config('earth_sword_male') }); const before = { speed: sim.player.stats.moveSpeed, dodge: sim.player.dodge.cooldown, skill: sim.player.skills.skills.skill1.cooldown }; new Modifiers(sim.player, effects); return { sim, before, player: sim.player }; };
  it('移動速度、閃避與技能冷卻', () => {
    const { player, before } = character([{ id: 'a', stat: 'moveSpeed', value: -0.2 }, { id: 'b', stat: 'dodgeCooldown', value: 0.25 }, { id: 'c', stat: 'skillCooldown', value: 0.1 }]);
    expect(player.stats.moveSpeed).toBeCloseTo(before.speed * 0.8);
    expect(player.dodge.cooldown).toBeCloseTo(before.dodge * 1.25);
    expect(player.skills.skills.skill1.cooldown).toBeCloseTo(before.skill * 1.1);
    expect(SKILLS[player.config.skills.skill1].cooldown).toBe(before.skill); // 角色技能資料沒有被改到
  });
  it('充能、回復、受到的傷害與削韌', () => {
    const { player } = character([{ id: 'a', stat: 'energy', value: 0.3 }, { id: 'b', stat: 'healing', value: -0.5 }]);
    player.skills.gainEnergy(10);
    expect(player.skills.energy).toBeCloseTo(13);
    player.hp = 1000;
    expect(player.heal(100)).toBeCloseTo(50);
    expect(strike({ attacker: 'fire_sword_male', theirs: [{ id: 't', stat: 'taken', value: 0.1 }] })).toBe(Math.round(config('fire_sword_male').stats.attack * 1.1));
    let poise;
    strike({ attacker: 'fire_sword_male', def: { multiplier: 1, poise: 20 }, theirs: [{ id: 'p', stat: 'poiseTaken', value: 0.5 }], prepare: (s) => s.events.on('hit', ({ target }) => { poise = target.poise; }) });
    expect(poise).toBeCloseTo(140 - 30);
  });
  it('成功閃避後才有乘隙加成，時間到就消失', () => {
    const { player } = character([{ id: 'a', stat: 'evadeDamage', value: 0.3, duration: 3 }]);
    expect(player.modifiers.damage(null)).toBe(1);
    player.modifiers.evaded();
    expect(player.modifiers.damage({ slot: 'skill1' })).toBeCloseTo(1.3);
    player.modifiers.tick(3.01);
    expect(player.modifiers.damage(null)).toBe(1);
  });
  it('戰意回流：每損失四分之一回復一次，同一段不重複，倒下時不回復', () => {
    const { sim, player } = character([{ id: 'a', stat: 'milestoneHeal', every: 0.25, value: 0.1 }]);
    const { enemy } = sim;
    const heals = [0.8, 0.74, 0.7, 0.4, 0.2, 0.1, 0].map((ratio) => { player.hp = 100; enemy.hp = enemy.stats.maxHp * ratio; return Math.round((player.modifiers.dealt(enemy) / player.stats.maxHp) * 100); });
    expect(heals).toEqual([0, 10, 0, 10, 10, 0, 0]);
  });
});

describe('關卡資料', () => {
  it('66 關 × 3 種難度都有效果，圖標、名稱、數值齊全；強度隨難度增加', () => {
    for (const id of IDS) {
      const [normal, hard, extreme] = ['normal', 'hard', 'extreme'].map((d) => stageEffects(id, d));
      for (const { buffs, debuffs } of [normal, hard, extreme]) {
        const all = [...buffs, ...debuffs];
        expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
        for (const e of all) { expect(effectIcon(e.icon)).toContain('<svg'); expect(e.name && e.text).toBeTruthy(); expect(formatValue(e)).toMatch(/^[+−]?\d+(\.\d)?%$/); }
      }
      normal.buffs.forEach((b, i) => { expect(hard.buffs[i].value).toBeGreaterThan(b.value); expect(extreme.buffs[i].value).toBeGreaterThan(hard.buffs[i].value); });
      expect(Math.abs(hard.debuffs[0].value)).toBeGreaterThan(Math.abs(normal.debuffs[0].value));
      expect(Math.abs(extreme.debuffs[0].value)).toBeGreaterThan(Math.abs(hard.debuffs[0].value));
      const ward = wardOf(id) ? 1 : 0; // 有武器抗性的關卡多一項
      expect([normal, hard, extreme].map((e) => e.debuffs.length)).toEqual([1 + ward, 2 + ward, 2 + ward]);
    }
    expect(STRENGTH.hard.match).toBe(0.2);
  });
  it('不同關卡套用各自的 Buff；每一關至少有兩名基礎角色對得上，或一名同時對上', () => {
    const signature = (id) => stageEffects(id, 'hard').buffs.map((e) => `${e.element ?? ''}${e.weapon ?? ''}${e.stat}${e.attack ?? ''}`).join('|');
    expect(new Set(IDS.map(signature)).size).toBeGreaterThan(30);
    for (const id of IDS) {
      const matched = stageEffects(id, 'hard').buffs.slice(0, 2).map((e) => BASE_CHARACTERS.filter((c) => appliesTo(e, parseId(c))).length);
      expect(matched, id).toEqual([1, 1]);
    }
  });
  it('增益與壓制不互相抵銷：同一項不會一加一減，也不會一邊鼓勵某種打法、一邊又限制它', () => {
    // 壓制的項目 → 會被它抵銷的增益
    const CANCELS = {
      energy: (b) => b.stat === 'energy' || b.attack === 'ultimate',
      healing: (b) => b.stat === 'healing' || b.stat === 'milestoneHeal',
      dodgeCooldown: (b) => b.stat === 'dodgeCooldown' || b.stat === 'evadeDamage',
      skillCooldown: (b) => b.stat === 'skillCooldown' || b.attack === 'skill',
    };
    for (const id of IDS) for (const d of ['normal', 'hard', 'extreme']) {
      const { buffs, debuffs } = stageEffects(id, d);
      for (const debuff of debuffs) for (const b of buffs) {
        expect(b.stat, `${id} ${d}：${b.name} 與 ${debuff.name}`).not.toBe(debuff.stat);
        expect(CANCELS[debuff.stat]?.(b) ?? false, `${id} ${d}：${b.name} 被 ${debuff.name} 抵銷`).toBe(false);
      }
    }
  });
  it('武器抗性不會被增益抵銷：就算元素與戰鬥增益全部對上，被抵擋的武器仍明顯較弱', () => {
    for (const id of IDS.filter(wardOf)) for (const d of ['normal', 'hard', 'extreme']) {
      const { element } = parseId(id);
      const { buffs, debuffs } = stageEffects(id, d);
      expect(buffs.some((b) => b.weapon === wardOf(id)), id).toBe(false);
      const sim = new BattleSimulation({ playerConfig: config(`${element}_${wardOf(id)}_male`), enemyConfig: config(id) });
      new Modifiers(sim.player, [...buffs, ...debuffs]);
      for (const slot of [undefined, 'skill1', 'ultimate']) expect(sim.player.modifiers.damage({ slot }), `${id} ${d}`).toBeLessThan(0.95);
      sim.dispose();
    }
  });
  it('同一區相鄰的兩關，戰鬥增益不同', () => {
    for (const { stages } of REGIONS) stages.slice(1).forEach((s, i) => {
      const [a, b] = [stages[i].id, s.id].map((id) => stageEffects(id, 'hard').buffs[2].name);
      expect(a, `${stages[i].id} 與 ${s.id}`).not.toBe(b);
    });
  });
  it('打贏困難或極限才會取得角色', () => expect(['normal', 'hard', 'extreme'].map(grantsCharacter)).toEqual([false, true, true]));
});

describe('Boss 技能強化', () => {
  const battle = (stageId, difficulty) => { const simulation = new BattleSimulation(stageFighters(stageId, 'fire_sword_male')); return { simulation, stage: new StageBattle(simulation, { stageId, difficulty, seed: 1 }) }; };
  it('HP、攻擊力、前搖與普攻都不變；範圍、投射物與冷卻依難度改變', () => {
    for (const id of IDS) {
      const original = config(id);
      for (const d of ['normal', 'hard', 'extreme']) {
        const { simulation: s } = battle(id, d);
        expect(s.enemy.stats).toEqual({ ...original.stats, moveSpeed: s.enemy.stats.moveSpeed });
        expect(s.enemy.hp).toBe(original.stats.maxHp);
        for (const slot of ['skill1', 'skill2', 'ultimate']) {
          const [now, was] = [s.enemy.skills.skills[slot], SKILLS[original.skills[slot]]];
          expect([now.windup, now.active, now.recovery, now.dodgeable, now.multiplier]).toEqual([was.windup, was.active, was.recovery, was.dodgeable, was.multiplier]);
          if (d === 'normal') expect(now).toEqual(was);
          else if (slot !== 'ultimate') expect(now.cooldown).toBeCloseTo(was.cooldown * (1 + BOSS_BOOST[d].cooldown));
          if (d !== 'normal' && was.strike) expect(now.strike.radius ?? 0).toBeCloseTo((was.strike.radius ?? 0) * BOSS_BOOST[d].area);
        }
        s.dispose();
      }
    }
  });
  it('同一份資料只放大一次；普攻不放大；玩家的技能不受影響', () => {
    const { simulation: s } = battle('fire_bow_male', 'extreme');
    const once = s.enemy.skills.skills.skill1;
    expect(s.enemy.tune(once)).toBe(once);
    const arrow = s.enemy.weapon.attacks[0];
    expect(s.enemy.tune(arrow)).toBe(arrow);
    expect(s.player.tune).toBe(null);
    expect(s.player.skills.skills.ultimate).toEqual(SKILLS[s.player.config.skills.ultimate]);
    s.dispose();
  });
  it('餘威：困難只有兩個技能、極限再加上大招，都有預警時間而且可以閃避', () => {
    for (const [d, slots] of [['normal', []], ['hard', ['skill1', 'skill2']], ['extreme', ['skill1', 'skill2', 'ultimate']]]) {
      const { simulation: s } = battle('thunder_axe_male', d);
      for (const slot of ['skill1', 'skill2', 'ultimate']) {
        s.combat.hazards.clear();
        s.events.emit('released', { character: s.enemy, attack: { def: s.enemy.skills.skills[slot] }, index: 0 });
        expect(s.combat.hazards.strikes.length, `${d} ${slot}`).toBe(slots.includes(slot) ? AFTERMATH.thunder.hits.length : 0);
      }
      s.dispose();
    }
    for (const { hits } of Object.values(AFTERMATH)) for (const h of hits) { expect(h.dodgeable).toBe(true); expect(h.strike.delay).toBeGreaterThanOrEqual(0.8); }
    expect(describeBoost('fire_bow_male', 'normal')).toEqual([]);
  });
  it('玩家與 Boss 的效果完全分開', () => {
    const { simulation: s, stage } = battle('fire_axe_male', 'extreme');
    const ids = (c) => c.modifiers.active.map((e) => e.id);
    expect(ids(s.enemy)).toEqual(bossEffects('fire_axe_male', 'extreme').map((e) => e.id));
    expect(ids(s.player).some((id) => id.includes(':boss:'))).toBe(false);
    expect(ids(s.player).sort()).toEqual([...stage.effects.buffs, ...stage.effects.debuffs].filter((e) => appliesTo(e, s.player.config)).map((e) => e.id).sort());
    expect(s.enemy.modifiers.damage(null)).toBe(1); // Boss 也是火屬性，但吃不到玩家的火屬性加成
    expect(s.enemy.modifiers.taken).toBe(1);
    s.dispose();
  });
});

describe('原有模式不受影響', () => {
  it('AI 練習與真人對戰沒有任何加成', () => {
    for (const id of Object.keys(CHARACTER_DATABASE)) {
      const sim = new BattleSimulation({ playerConfig: config(id), enemyConfig: config('fire_sword_male') });
      expect([sim.player.modifiers, sim.player.tune, sim.player.healScale, sim.player.skills.energyScale]).toEqual([null, null, 1, 1]);
      sim.dispose();
    }
  });
});
