import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

let sim;
let hits;
beforeAll(initPhysics);
afterEach(() => { sim?.dispose(); sim = null; });
const setup = (id, distance) => {
  sim?.dispose();
  const [element, weapon, gender] = id.split('_');
  sim = createBattle({ player: { element, weapon, gender } });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.enemy.hp = 1e6;
  hits = [];
  sim.events.on('hit', (e) => e.attacker === sim.player && hits.push(e));
};
const face = () => Math.atan2(sim.enemy.position.x - sim.player.position.x, sim.enemy.position.z - sim.player.position.z);
const cast = (slot, seconds) => { if (slot === 'ultimate') sim.player.skills.gainEnergy(100); run(sim, seconds, (i) => setCommand(sim.player, { [slot]: i === 0, faceYaw: face() })); };
const combo = (seconds) => run(sim, seconds, () => setCommand(sim.player, { attack: true, faceYaw: face() }));
const heavy = (hold, seconds = hold + 1.6) => run(sim, seconds, (i) => setCommand(sim.player, { heavy: i === 0, heavyHold: i < hold * 60, faceYaw: face() }));
const wait = (seconds, enemy = {}) => run(sim, seconds, () => { setCommand(sim.player, { faceYaw: 0 }); setCommand(sim.enemy, enemy); });
const count = (id) => hits.filter((h) => h.attack.id === id).length;
const gap = () => Math.hypot(sim.enemy.position.x - sim.player.position.x, sim.enemy.position.z - sim.player.position.z);

describe('20 赤羽・索恩', () => {
  const ID = 'fire_bow_male';
  it('Q：命中後在目標身上引爆', () => {
    setup(ID, 7);
    cast('skill1', 1.4);
    expect([count('thorne_blaze'), count('thorne_burst')]).toEqual([1, 1]);
  });
  it('被動：蓄力越滿爆炸範圍越大；閃避後的下一箭必定爆炸，只有一次', () => {
    const radius = (hold) => { setup(ID, 6); let r = 0; sim.events.on('strikeLanded', ({ strike }) => { if (strike.def.id === 'thorne_pop') r = strike.radius; }); heavy(hold); return r; };
    expect(radius(1.4)).toBeGreaterThan(radius(0) * 1.8);
    setup(ID, 6);
    run(sim, 0.6, (i) => setCommand(sim.player, { dodge: i === 0, moveX: 1 }));
    expect(sim.player.status.has('hunter')).toBe(true);
    place(sim, sim.player, 0, 0, 0);
    combo(0.9);
    expect(count('thorne_pop')).toBe(1);
    expect(sim.player.status.has('hunter')).toBe(false);
  });
  it('R：火鳥沿路留火，去程回程都能命中，最後俯衝', () => {
    setup(ID, 5);
    cast('ultimate', 1.6);
    expect(sim.combat.hazards.zones.some((z) => z.def.id === 'thorne_trail')).toBe(true);
    wait(4);
    expect(count('thorne_bird')).toBeGreaterThanOrEqual(4);
    expect(count('thorne_dive')).toBe(1);
  });
});

describe('21 熔岩・德洛', () => {
  const ID = 'fire_greatsword_male';
  it('E：沿路留下熔岩，踩到會減速', () => {
    setup(ID, 7);
    cast('skill2', 1.2);
    const pools = sim.combat.hazards.zones.filter((z) => z.def.id === 'delo_pool');
    expect(pools.length).toBe(3);
    place(sim, sim.enemy, pools[0].position.x, pools[0].position.z);
    wait(0.7);
    expect(sim.enemy.status.has('lava')).toBe(true);
    expect(sim.enemy.status.speedScale).toBeLessThan(1);
  });
  it('被動：滿三層熔核後，終結技迸裂並清空層數', () => {
    setup(ID, 1.8);
    for (let i = 0; i < 3; i++) sim.player.status.apply('molten', sim.player);
    combo(3.2);
    expect(count('delo_core')).toBe(1);
    expect(sim.player.status.stacks('molten')).toBeLessThan(3);
  });
});

describe('22 燼影・卡洛', () => {
  const ID = 'fire_daggers_male';
  it('被動與 E：燼痕疊到五層，引燼每層炸一次並清空', () => {
    setup(ID, 1.4);
    combo(1.6);
    expect(sim.enemy.status.stacks('cinder')).toBe(5);
    hits.length = 0;
    wait(0.5);
    cast('skill2', 1.4);
    expect(count('calo_pop')).toBe(5);
    expect(sim.enemy.status.has('cinder')).toBe(false);
  });
  it('燼痕層數越多，持續傷害越高', () => {
    const burn = (n) => { setup(ID, 9); let total = 0; sim.events.on('tick', (e) => (total += e.damage)); for (let i = 0; i < n; i++) sim.enemy.status.apply('cinder', sim.player); wait(3); return total; };
    expect(burn(5) / burn(1)).toBeCloseTo(5, 1);
  });
  it('Q：人到對手背後，爆炸留在原地', () => {
    setup(ID, 2);
    cast('skill1', 0.4);
    expect(sim.player.position.z).toBeGreaterThan(sim.enemy.position.z);
    const [trace] = sim.combat.hazards.strikes;
    expect(Math.hypot(trace.position.x, trace.position.z)).toBeLessThan(0.4);
    wait(0.8);
    expect(count('calo_trace')).toBe(1);
  });
});

describe('23 日耀・雷恩', () => {
  const ID = 'fire_pistol_male';
  it('被動：熱能六成以上增傷，跑動會散熱', () => {
    setup(ID, 6);
    sim.player.resource.value = 70;
    wait(0.1);
    expect(sim.player.bonus.damage).toBe(1.18);
    run(sim, 3, (i) => setCommand(sim.player, { moveX: Math.sin(i / 30) > 0 ? 1 : -1 }));
    expect(sim.player.resource.value).toBeLessThan(64);
  });
  it('Q：熱能越多，光球與爆炸都越痛', () => {
    const damage = (heat) => { setup(ID, 5); sim.player.resource.value = heat; cast('skill1', 1.6); return ['rein_orb', 'rein_flare'].map((id) => hits.find((h) => h.attack.id === id).damage); };
    const [cold, hot] = [damage(0), damage(59)];
    expect(hot[0]).toBeGreaterThan(cold[0] * 1.3);
    expect(hot[1]).toBeGreaterThan(cold[1] * 1.3);
  });
  it('E：往前滑步射擊，並重置閃避', () => {
    setup(ID, 7);
    sim.player.cooldowns.start('dodge', 5);
    cast('skill2', 0.8);
    expect(gap()).toBeLessThan(4.5);
    expect(sim.player.cooldowns.isReady('dodge')).toBe(true);
    expect(count('rein_slide')).toBeGreaterThan(1);
  });
});

describe('24 炎獄・布魯克', () => {
  const ID = 'fire_axe_male';
  it('被動：重攻擊與連段終結技會烙印對手，前兩段普攻不會', () => {
    setup(ID, 1.6);
    const { attacks, heavy: heavyDef } = sim.player.weapon;
    const brands = (attack) => {
      setup(ID, 1.6);
      sim.events.emit('hit', { attacker: sim.player, target: sim.enemy, damage: 1, direction: { x: 0, z: 1 }, attack });
      return sim.enemy.status.has('brand');
    };
    expect([...attacks, heavyDef].map(brands)).toEqual([false, false, true, true]);
  });
  it('E：鎖鏈把對手拖到面前並烙印', () => {
    setup(ID, 7);
    cast('skill2', 1.2);
    expect(count('bruk_chain')).toBe(1);
    expect(gap()).toBeLessThan(4.2);
    expect(sim.enemy.status.has('brand')).toBe(true);
  });
  it('R：火山把人往中心吸，反覆噴發後崩落', () => {
    setup(ID, 6);
    cast('ultimate', 7);
    expect(count('bruk_erupt')).toBeGreaterThanOrEqual(5);
    expect(hits.at(-1).attack.id).toBe('bruk_collapse');
  });
});

describe('55 赤焰・艾娜', () => {
  const ID = 'fire_sword_female';
  it('Q：接下來五次普攻各引爆一次，用完就沒有', () => {
    setup(ID, 1.6);
    cast('skill1', 0.4);
    expect(sim.player.status.stacks('blaze')).toBe(5);
    combo(5);
    expect(count('aina_spark')).toBe(5);
    expect(sim.player.status.has('blaze')).toBe(false);
  });
  it('被動：熱能足夠時整套連段追加火柱並消耗熱能；不足時沒有', () => {
    setup(ID, 1.6);
    combo(2.45);
    const without = count('aina_pillar');
    setup(ID, 1.6);
    sim.player.resource.value = 60;
    combo(2.8);
    expect(count('aina_pillar')).toBe(1);
    expect(without).toBeLessThanOrEqual(1);
  });
});

describe('56 鳳羽・菲爾', () => {
  const ID = 'fire_bow_female';
  it('Q：對手橫移，火羽仍會追上', () => {
    setup(ID, 7);
    run(sim, 1.8, (i) => { setCommand(sim.player, { skill1: i === 0, faceYaw: face() }); setCommand(sim.enemy, { moveX: 1 }); });
    expect(count('phil_plumes')).toBeGreaterThanOrEqual(2);
  });
  it('被動：HP 首次低於三成時重生並震開對手，每場只有一次', () => {
    setup(ID, 1.5);
    const low = sim.player.stats.maxHp * 0.25;
    sim.player.hp = low;
    wait(0.4);
    expect(sim.player.hp).toBeGreaterThan(low);
    expect(count('phil_rebirth')).toBe(1);
    wait(6);
    sim.player.hp = low;
    wait(0.4);
    expect(count('phil_rebirth')).toBe(1);
  });
});

describe('57 熾陽・薇恩', () => {
  const ID = 'fire_greatsword_female';
  it('被動：重攻擊命中點亮日輪，火環跟著她移動並灼傷附近的人', () => {
    setup(ID, 1.8);
    heavy(0, 1.5);
    const wheel = sim.combat.hazards.zones.find((z) => z.def.id === 'vayne_wheel');
    expect(wheel).toBeDefined();
    run(sim, 0.6, () => setCommand(sim.player, { moveX: 1 }));
    expect(Math.hypot(wheel.position.x - sim.player.position.x, wheel.position.z - sim.player.position.z)).toBeLessThan(0.2);
    expect(sim.combat.hazards.zones.filter((z) => z.def.id === 'vayne_wheel')).toHaveLength(1);
  });
  it('E：躍斬落點預判對手的移動', () => {
    setup(ID, 5);
    run(sim, 1.2, (i) => { setCommand(sim.player, { skill2: i === 0, faceYaw: face() }); setCommand(sim.enemy, { moveX: 1 }); });
    expect(count('vayne_leap')).toBe(1);
  });
  it('R：烈日吸人，最後大爆炎', () => {
    setup(ID, 5);
    cast('ultimate', 5);
    expect(hits.at(-1).attack.id).toBe('vayne_nova');
  });
});

describe('58 焰舞・莉娜', () => {
  const ID = 'fire_daggers_female';
  it('被動：越打越快；被擊退後恢復原速', () => {
    setup(ID, 1.4);
    combo(2);
    expect(sim.player.stats.attackSpeed).toBeGreaterThan(1.1);
    sim.events.emit('hit', { attacker: sim.enemy, target: sim.player, damage: 0, attack: { reaction: 'knockback' } });
    place(sim, sim.enemy, 0, 11);
    run(sim, 0.3, () => setCommand(sim.player)); // 等命中停頓結束
    expect(sim.player.stats.attackSpeed).toBe(1);
  });
  it('Q：旋轉四擊，最後一擊才擊退', () => {
    setup(ID, 1.6);
    cast('skill1', 1.4);
    expect(count('lina_whirl')).toBe(4);
    expect(hits.filter((h) => h.attack.id === 'lina_whirl').at(-1).damage).toBeGreaterThan(hits[0].damage);
  });
  it('E：三道殘影依序引爆', () => {
    setup(ID, 4);
    cast('skill2', 1.6);
    expect(count('lina_echo')).toBe(3);
  });
});

describe('59 日炎・艾薇', () => {
  const ID = 'fire_pistol_female';
  it('被動：連續命中逐層增傷，停手後歸零', () => {
    setup(ID, 5);
    combo(2.4);
    expect(sim.player.bonus.damage).toBeCloseTo(1.18, 2);
    wait(3.4);
    expect(sim.player.bonus.damage).toBe(1);
  });
  it('E：光核跟著她走，並自動攻擊附近對手', () => {
    setup(ID, 5);
    cast('skill2', 0.5);
    run(sim, 3, (i) => setCommand(sim.player, { moveX: i < 90 ? 1 : -1 }));
    const zone = sim.combat.hazards.zones.find((z) => z.def.id === 'evi_cores');
    expect(Math.hypot(zone.position.x - sim.player.position.x, zone.position.z - sim.player.position.z)).toBeLessThan(0.2);
    expect(count('evi_ray')).toBeGreaterThanOrEqual(2);
  });
  it('R：光柱越來越大', () => {
    setup(ID, 5);
    const radii = [];
    sim.events.on('strikeLanded', ({ strike }) => strike.def.id === 'evi_corona' && radii.push(strike.radius));
    cast('ultimate', 4);
    expect(radii).toHaveLength(4);
    expect(radii.at(-1)).toBeGreaterThan(radii[0] + 1);
  });
});

describe('60 火山・芮卡', () => {
  const ID = 'fire_axe_female';
  it('被動與 Q：採到的熔晶在地裂命中時每顆多炸一次', () => {
    const shards = (n) => { setup(ID, 4); for (let i = 0; i < n; i++) sim.player.status.apply('magma', sim.player); cast('skill1', 1.8); expect(count('rika_fissure')).toBe(1); return count('rika_shard'); };
    expect(shards(0)).toBe(0);
    expect(shards(3)).toBe(3);
    setup(ID, 1.8);
    heavy(0, 1.6);
    expect(sim.player.status.stacks('magma')).toBe(1);
  });
});

describe('共同規則', () => {
  it('對手是另一名火屬性角色時保留外觀、只換特效色；同一名角色才換成對手配色', () => {
    const kit = { element: 'fire', weapon: 'bow', gender: 'male' };
    const own = createCharacterConfig(kit).appearance;
    const other = createCharacterConfig({ ...kit, rival: true, mirror: true }).appearance;
    const twin = createCharacterConfig({ ...kit, rival: true, mirror: true, twin: true }).appearance;
    expect(other.coat).toBe(own.coat);
    expect(other.glow).not.toBe(own.glow);
    expect(twin.coat).not.toBe(own.coat);
  });
  it('引用的衍生技能全部存在', () => {
    for (const s of Object.values(SKILLS)) for (const id of [s.blast, s.projectile?.trail?.skill, s.strike?.skill, s.strike?.zone, s.zone?.eruption, s.zone?.finale]) if (id) expect(SKILLS[id], `${s.id} → ${id}`).toBeDefined();
  });
});
