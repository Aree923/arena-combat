import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CLONE } from '../../src/config/balanceConfig.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { ARENA } from '../../src/config/gameConfig.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { addAI, createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
const ALICE = { element: 'physical', weapon: 'sword', gender: 'female' };
let sim;
afterEach(() => sim?.dispose());
/** 艾莉絲在原點，對手在 distance 公尺外，不會倒下 */
const setup = (distance = 1.6, enemy = { element: 'earth', weapon: 'sword', gender: 'male' }) => {
  sim = createBattle({ player: ALICE, enemy });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.enemy.hp = sim.enemy.stats.maxHp = 1e6;
  return sim;
};
const mine = () => sim.clones.of(sim.player);
const ink = () => sim.player.status.stacks('alice_ink');
const faceFoe = () => Math.atan2(sim.enemy.position.x - sim.player.position.x, sim.enemy.position.z - sim.player.position.z);
const play = (seconds, command = () => ({}), foe = () => ({})) => run(sim, seconds, (i) => { setCommand(sim.player, { faceYaw: faceFoe(), ...command(i) }); setCommand(sim.enemy, foe(i)); });
const count = (event) => { const list = []; sim.events.on(event, (e) => list.push(e)); return list; };

describe('畫出分身的時機', () => {
  it('普攻只有最後一段命中才會畫出一個', () => {
    setup();
    const drawn = [];
    sim.events.on('cloneDrawn', () => drawn.push(sim.player.attack?.def));
    play(3.2, () => ({ attack: drawn.length === 0 }));
    expect(drawn).toHaveLength(1);
    expect(drawn[0]).toBe(sim.player.weapon.attacks.at(-1));
  });
  it('重攻擊命中畫出一個，揮空不畫', () => {
    setup();
    play(1, (i) => ({ heavy: i === 0 }));
    expect(mine()).toHaveLength(1);
    setup(7);
    play(1, (i) => ({ heavy: i === 0 }));
    expect(mine()).toHaveLength(0);
  });
  it('Q 畫出三個，場上所有分身都到對手面前，引爆前看得到、定在原地', () => {
    setup(9);
    for (let i = 0; i < 2; i++) sim.clones.draw(sim.player, { x: -4, z: -4 }, 0);
    play(0.35, (i) => ({ skill1: i === 0 }));
    expect(mine()).toHaveLength(5);
    const { position: foe, forward } = sim.enemy;
    for (const { position } of mine()) {
      const [x, z] = [position.x - foe.x, position.z - foe.z];
      expect(Math.hypot(x, z)).toBeLessThan(2.3);
      expect(x * forward.x + z * forward.z).toBeGreaterThan(0); // 在正面，不在背後
    }
    const before = mine().map((c) => ({ ...c.position }));
    play(0.35);
    expect(mine().map((c) => c.position)).toMatchObject(before);
    expect(ink()).toBe(5);
  });
  it('E 命中只在原地留一個；沒打中時身旁再畫一個', () => {
    setup(4);
    play(0.8, (i) => ({ skill2: i === 0 }));
    expect(mine()).toHaveLength(1);
    setup(11);
    const drawn = count('cloneDrawn').length;
    const places = [];
    sim.events.on('cloneDrawn', ({ clone }) => places.push({ ...clone.position }));
    play(0.8, (i) => ({ skill2: i === 0 }));
    expect(drawn).toBe(0);
    expect(places).toHaveLength(2);
    expect(Math.hypot(places[0].x, places[0].z)).toBeLessThan(0.3);
    expect(Math.hypot(places[1].x - sim.player.position.x, places[1].z - sim.player.position.z)).toBeLessThan(1.6);
  });
});

describe('Q 引爆', () => {
  const cast = (foe, { extra = 2, distance = 9 } = {}) => {
    setup(distance);
    for (let i = 0; i < extra; i++) sim.clones.draw(sim.player, { x: -4, z: -4 }, 0);
    const [bursts, hits, gone] = ['cloneBurst', 'hit', 'cloneErased'].map(count);
    play(1.6, (i) => ({ skill1: i === 0 }), foe);
    return { bursts, hits, gone };
  };
  it('站著不動會吃到每一個；分身爆完就消失，餘墨留著', () => {
    const { bursts, hits, gone } = cast(() => ({}));
    expect(bursts).toHaveLength(5);
    for (const { clone, owner, position, radius } of bursts) { expect(owner).toBe(sim.player); expect(position).toMatchObject({ x: clone.position.x, z: clone.position.z }); expect(radius).toBe(SKILLS.alice_burst.strike.radius); }
    expect(hits.map((h) => h.attack.id)).toEqual(Array(5).fill('alice_burst'));
    expect(gone.map((g) => g.reason)).toEqual(Array(5).fill('burst'));
    expect(mine()).toHaveLength(0);
    expect(ink()).toBe(5);
  });
  it('看準時機閃避一次，五個全部躲掉', () => {
    expect(cast((i) => ({ dodge: i === 42, moveZ: 1 })).hits).toHaveLength(0);
  });
  it('引爆前被打掉的分身不會爆', () => {
    setup(9);
    const bursts = count('cloneBurst');
    play(0.4, (i) => ({ skill1: i === 0 }));
    mine()[0].receiveTick(999);
    play(1);
    expect(bursts).toHaveLength(2);
    expect(sim.combat.hazards.strikes).toHaveLength(0);
  });
  it('疊滿五個全中，也不到最脆的角色一成五的血', () => {
    const { hits } = cast(() => ({}));
    const total = hits.reduce((sum, h) => sum + h.damage, 0);
    expect(total).toBeLessThan(0.15 * Math.min(...Object.keys(CHARACTER_DATABASE).map((id) => { const [element, weapon, gender] = id.split('_'); return createCharacterConfig({ element, weapon, gender }).stats.maxHp; })));
  });
});

describe('分身本身', () => {
  it('會自己走向對手並用本體的普攻打完整套，但不會再生分身、不用技能', () => {
    setup(6);
    sim.clones.draw(sim.player, { x: 1, z: 0 }, 0);
    const [clone] = mine();
    const used = new Set();
    const hits = count('cloneHit');
    play(6, () => { if (clone.attack) used.add(clone.attack.def.id); return {}; });
    expect([...used]).toEqual(sim.player.weapon.attacks.map((a) => a.id));
    expect(hits.length).toBeGreaterThanOrEqual(5);
    expect(mine()).toHaveLength(1);
    expect(ink()).toBe(1);
  });
  it.each(['daggers', 'greatsword'])('不分輕重，被打兩下就消失（%s）；時間到也會消失', (weapon) => {
    setup(1.6, { element: 'physical', weapon, gender: 'male' });
    place(sim, sim.player, 0, -8, 0);
    const [gone, hurt] = [count('cloneErased'), count('cloneHurt')];
    sim.clones.draw(sim.player, { x: 0, z: 0 }, 0);
    play(4, () => ({}), () => ({ attack: gone.length === 0, faceYaw: Math.PI }));
    expect(gone[0]?.reason).toBe('broken');
    expect(hurt).toHaveLength(2);
    sim.clones.draw(sim.player, { x: 0, z: -9 }, 0);
    play(CLONE.life + 0.2);
    expect(gone.at(-1).reason).toBe('faded');
    expect(mine()).toHaveLength(0);
  });
  it('最多同時五個，再畫就換掉最舊的；餘墨照樣累積，最多十點', () => {
    setup(9);
    sim.clones.draw(sim.player, { x: 0, z: 0 }, 0);
    const [first] = mine();
    for (let i = 0; i < 12; i++) sim.clones.draw(sim.player, { x: 0, z: 0 }, 0);
    expect(mine()).toHaveLength(CLONE.limit);
    expect(mine()).not.toContain(first);
    expect(ink()).toBe(10);
  });
  it('不擋投射物，打到分身也不會給對手大招能量', () => {
    setup(8, { element: 'wind', weapon: 'bow', gender: 'male' });
    sim.clones.draw(sim.player, { x: 0, z: 4 }, 0);
    const [hits, hurt] = [count('hit'), count('cloneHurt')];
    play(0.9, () => ({}), (i) => ({ attack: i === 0, faceYaw: Math.PI }));
    expect(hurt.length).toBeGreaterThan(0);
    expect(hits.length).toBeGreaterThan(0);
    expect(sim.enemy.skills.energy).toBeLessThanOrEqual(5 * hits.length);
  });
  it('分身的攻擊不會打斷對手出招，閃避的無敵時間也躲得掉', () => {
    setup(1.6);
    place(sim, sim.player, 0, -8, 0);
    for (let i = 0; i < 4; i++) sim.clones.draw(sim.player, { x: i - 2, z: 0 }, 0);
    const hits = count('cloneHit');
    const states = new Set();
    play(2, () => ({}), () => { states.add(sim.enemy.state.current); return {}; });
    expect(hits.length).toBeGreaterThan(3);
    expect(states).not.toContain('Hit');
    for (const { target } of hits) expect(target).toBe(sim.enemy);
  });
});

describe('大招：餘墨追加', () => {
  for (const stacks of [0, 4, 10]) it(`${stacks} 點餘墨刺 ${stacks + 1} 次，用掉全部餘墨`, () => {
    setup(7);
    for (let i = 0; i < stacks; i++) sim.player.status.apply('alice_ink', sim.player);
    sim.player.skills.gainEnergy(100);
    const [hits, left] = [count('hit'), []];
    sim.events.on('rushed', (e) => e.stab && left.push(ink()));
    play(5, (i) => ({ ultimate: i === 0 }));
    expect(hits).toHaveLength(stacks + 1);
    expect(left).toEqual(Array.from({ length: stacks + 1 }, (_, i) => stacks - i));
  });
  it('刺完會瞬身到離對手一小段距離的不同位置', () => {
    setup(7);
    for (let i = 0; i < 6; i++) sim.player.status.apply('alice_ink', sim.player);
    sim.player.skills.gainEnergy(100);
    const spots = [];
    let stabbed = true;
    sim.events.on('rushed', (e) => { stabbed ||= e.stab; });
    play(4, (i) => {
      const gap = Math.hypot(sim.player.position.x - sim.enemy.position.x, sim.player.position.z - sim.enemy.position.z);
      if (stabbed && sim.player.attack?.scatters > spots.length) { spots.push({ gap, yaw: faceFoe() }); stabbed = false; }
      return { ultimate: i === 0 };
    });
    expect(spots).toHaveLength(7);
    for (const { gap } of spots) { expect(gap).toBeGreaterThan(1.5); expect(gap).toBeLessThan(3.8); }
    expect(new Set(spots.map((s) => s.yaw.toFixed(1))).size).toBeGreaterThan(4);
  });
  it('過程不會被打斷', () => {
    setup(1.6);
    for (let i = 0; i < 5; i++) sim.player.status.apply('alice_ink', sim.player);
    sim.player.skills.gainEnergy(100);
    const stabs = count('rushed');
    play(3, (i) => ({ ultimate: i === 0 }), () => ({}));
    const calm = stabs.length;
    setup(1.6);
    for (let i = 0; i < 5; i++) sim.player.status.apply('alice_ink', sim.player);
    sim.player.skills.gainEnergy(100);
    const again = count('rushed');
    play(3, (i) => { if (i % 12 === 5) sim.player.receiveHit({ damage: 1, direction: { x: 0, z: 1 }, knockback: 9, reaction: 'knockback', poise: 200 }); return { ultimate: i === 0 }; });
    expect(again.length).toBe(calm);
  });
});

it('兩名艾莉絲對打：分身一直留在場內，同樣的亂數種子結果完全相同', () => {
  const battle = () => {
    sim = createBattle({ player: ALICE, enemy: ALICE });
    addAI(sim, sim.player, sim.enemy, 5, 'hard');
    addAI(sim, sim.enemy, sim.player, 6, 'hard');
    let most = 0;
    run(sim, 60, () => {
      most = Math.max(most, sim.clones.list.length);
      for (const { position: p } of sim.clones.list) expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(ARENA.radius + 1e-6);
    });
    return { most, hp: [sim.player.hp, sim.enemy.hp], at: [sim.player.position, sim.enemy.position, ...sim.clones.list.map((c) => c.position)].map((p) => ({ ...p })) };
  };
  const first = battle();
  sim.dispose();
  expect(first.most).toBeGreaterThan(CLONE.limit - 1);
  expect(battle()).toEqual(first);
});
