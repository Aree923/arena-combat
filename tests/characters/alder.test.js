import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { createPassive } from '../../src/characters/passives.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { addAI, createBattle, place, run, setCommand } from '../helpers.js';

const ALDER = { gender: 'male', element: 'fire', weapon: 'sword' };
let sim;
let hits;
beforeAll(initPhysics);
beforeEach(() => {
  sim = createBattle({ player: ALDER });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, 1.8, Math.PI);
  sim.enemy.hp = 1e6;
  hits = [];
  sim.events.on('hit', (e) => e.attacker === sim.player && hits.push(e));
});
afterEach(() => sim.dispose());
const cast = (slot, seconds) => run(sim, seconds, (i) => setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 }));
const combo = (seconds) => run(sim, seconds, () => setCommand(sim.player, { attack: true, faceYaw: 0 }));

describe('角色資料庫', () => {
  it('每筆資料欄位完整，技能與被動真實存在', () => {
    for (const [id, c] of Object.entries(CHARACTER_DATABASE)) {
      expect(c.id).toBe(id);
      for (const key of ['number', 'name', 'personality', 'description', 'role', 'difficulty', 'playstyle']) expect(c[key]).toBeTruthy();
      expect(SKILLS[c.skills.skill1]).toBeDefined();
      expect(SKILLS[c.skills.skill2]).toBeDefined();
      expect(SKILLS[c.skills.ultimate]).toBeDefined();
      expect(new Set(Object.values(c.skills)).size).toBe(3);
      expect(() => createPassive(c.passive.id)).not.toThrow();
    }
  });
  it('專屬角色與測試用的通用組合分得清楚', () => {
    expect(createCharacterConfig(ALDER)).toMatchObject({ exclusive: true, name: '焰心・阿爾' });
    expect(createCharacterConfig({ gender: 'female', element: 'wind', weapon: 'sword', generic: true }).exclusive).toBe(false);
  });
});

describe('19 焰心・阿爾', () => {
  it('被動：連續命中時每擊獲得的熱能遞增', () => {
    const gains = [];
    let before = 0;
    sim.events.on('hit', () => {
      gains.push(sim.player.resource.value - before);
      before = sim.player.resource.value;
    });
    combo(1.4);
    expect(gains.length).toBeGreaterThanOrEqual(3);
    expect(gains[1]).toBeGreaterThan(gains[0]);
    expect(gains[2]).toBeGreaterThan(gains[1]);
  });
  it('Q 附刃：普攻傷害提高並附加燃燒，熱能越多持續越久', () => {
    const duration = (heat) => {
      sim.player.resource.value = heat;
      sim.player.cooldowns.start('skill1', 0);
      place(sim, sim.enemy, 0, 9);
      cast('skill1', 0.6);
      let t = 0;
      while (sim.player.status.has('ember_edge') && t < 20) {
        run(sim, 0.1, () => setCommand(sim.player));
        t += 0.1;
      }
      return t;
    };
    const cold = duration(0);
    expect(sim.player.resource.value).toBeLessThan(5);
    const hot = duration(60);
    expect(hot - cold).toBeCloseTo(4, 0);
  });
  it('附刃期間打完整套連段會引爆目標，平時不會', () => {
    combo(2.6);
    expect(hits.some((h) => h.attack.id === 'ember_burst')).toBe(false);
    run(sim, 2, () => setCommand(sim.player));
    place(sim, sim.player, 0, 0, 0);
    place(sim, sim.enemy, 0, 1.6, Math.PI);
    sim.player.status.apply('ember_edge', sim.player);
    hits.length = 0;
    combo(2.7);
    expect(hits[0].damage).toBe(Math.round(sim.player.stats.attack * 0.59 * 1.22));
    expect(hits.some((h) => h.attack.id === 'ember_burst')).toBe(true);
  });
  it('專屬連段：五段六擊，節奏與標準單手劍不同', () => {
    combo(2.6);
    expect(hits.map((h) => h.attack.id).slice(0, 6)).toEqual(['alder_1', 'alder_2', 'alder_3', 'alder_3', 'alder_4', 'alder_5']);
  });
  it('專屬閃避：起步處留下火焰灼傷追擊者，並有無敵時間', () => {
    run(sim, 0.1, (i) => setCommand(sim.player, { dodge: i === 0, moveX: 1 }));
    expect(sim.player.isInvulnerable).toBe(true);
    expect(sim.combat.hazards.zones).toHaveLength(1);
    place(sim, sim.enemy, 0, 0.3);
    run(sim, 1, () => setCommand(sim.player));
    expect(sim.enemy.status.has('burn')).toBe(true);
    run(sim, 1, () => setCommand(sim.player));
    expect(sim.combat.hazards.zones).toHaveLength(0);
  });
  it('E 突襲：切入命中，沿路火焰隨後引爆；與 Q 冷卻獨立', () => {
    place(sim, sim.enemy, 0, 5, Math.PI);
    cast('skill2', 0.5);
    expect(hits.map((h) => h.attack.id)).toEqual(['ember_rush']);
    expect(sim.player.position.z).toBeGreaterThan(3);
    expect(sim.player.skills.isReady('skill1')).toBe(true);
    run(sim, 0.6, () => setCommand(sim.player));
    expect(hits.some((h) => h.attack.id === 'ember_trail')).toBe(true);
  });
  it('E 的沿路火焰可以躲開', () => {
    place(sim, sim.enemy, 0, 5, Math.PI);
    cast('skill2', 0.45);
    place(sim, sim.enemy, 6, 6);
    run(sim, 1, () => setCommand(sim.player));
    expect(hits.some((h) => h.attack.id === 'ember_trail')).toBe(false);
  });
  it('R 領域：連續在目標腳下引爆，最後終結擊退；熱能越多越強', () => {
    const total = (heat) => {
      place(sim, sim.player, 0, 0, 0);
      place(sim, sim.enemy, 0, 1.8, Math.PI);
      sim.player.skills.gainEnergy(100);
      sim.player.resource.value = heat;
      hits.length = 0;
      cast('ultimate', 8);
      return hits.reduce((n, h) => n + h.damage, 0);
    };
    const cold = total(0);
    const ids = hits.map((h) => h.attack.id);
    expect(ids.filter((id) => id === 'domain_eruption').length).toBeGreaterThanOrEqual(4);
    expect(hits.at(-1).attack).toMatchObject({ id: 'domain_finale', reaction: 'knockback' });
    expect(total(100)).toBeGreaterThan(cold * 1.2);
  });
  it('領域會追人；還沒追上之前不會被引爆，追上後引爆', () => {
    sim.player.skills.gainEnergy(100);
    cast('ultimate', 1);
    place(sim, sim.enemy, 0, 11);
    hits.length = 0;
    const [zone] = sim.combat.hazards.zones;
    const z = zone.position.z;
    run(sim, 0.9, () => setCommand(sim.player));
    expect(hits).toEqual([]);
    expect(zone.position.z).toBeGreaterThan(z + 3);
    run(sim, 4, () => setCommand(sim.player));
    expect(hits.length).toBeGreaterThan(0);
  });
  it('AI 能使用他的附刃、領域與重攻擊', () => {
    const used = new Set();
    sim.dispose();
    sim = createBattle({ enemy: ALDER });
    sim.player.hp = sim.enemy.hp = 1e6;
    addAI(sim, sim.enemy, sim.player, 4);
    addAI(sim, sim.player, sim.enemy, 9);
    const mine = (key) => (e) => e.character === sim.enemy && used.add(e.skill?.id ?? e.attack.def.id ?? key);
    sim.events.on('skillStarted', mine('skill'));
    sim.events.on('attackStarted', mine('attack'));
    run(sim, 90);
    for (const id of ['ember_edge', 'ember_rush', 'blazing_domain', 'sword_heavy', 'alder_5']) expect(used).toContain(id);
  });
});
