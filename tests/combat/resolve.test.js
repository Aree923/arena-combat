import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { STATUS_EFFECTS } from '../../src/config/balanceConfig.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { addAI, createBattle, place, run, setCommand } from '../helpers.js';

/** 不能永控：任何人用任何武器無縫連打，對手都會定期得到可以行動的時間 */
let sim;
beforeAll(initPhysics);
afterEach(() => { sim?.dispose(); sim = null; });
const pick = (id) => { const [element, weapon, gender] = id.split('_'); return { element, weapon, gender }; };
const WINDOW = 0.4; // 連續這麼久沒有被控，才算真的有機會還手；子彈之間 0.06 秒的空隙不算
const controlled = (c) => c.state.is('Hit', 'Stunned');

/** 攻擊方只按普攻，並一直站在剛好打得到的地方；對手什麼都不做 */
function pin(id, seconds) {
  sim = createBattle({ player: pick(id), enemy: pick('earth_axe_male') });
  const { player, enemy } = sim;
  const out = { longest: 0, hits: 0 };
  let waiting = 0; // 距離上一次「有時間還手」過了多久
  let window = 0;
  sim.events.on('hit', () => out.hits++);
  run(sim, seconds, () => {
    enemy.hp = enemy.stats.maxHp;
    place(sim, enemy, player.position.x, player.position.z + (player.weapon.keepDistance ? 3 : player.weapon.preferredRange * 0.8), Math.PI);
    setCommand(player, { attack: true, faceYaw: 0 });
    if (sim.hitStop > 0) return;
    window = controlled(enemy) ? 0 : window + 1 / 60;
    waiting = window >= WINDOW ? 0 : waiting + 1 / 60;
    out.longest = Math.max(out.longest, waiting);
  });
  return out;
}

describe('不屈：不能把對手控到死', () => {
  it.each(Object.keys(CHARACTER_DATABASE).filter((id) => /pistol|daggers/.test(id)))('%s 無縫連打：對手隔幾秒就一定有還手的機會', (id) => {
    const r = pin(id, 20);
    expect(r.hits).toBeGreaterThan(20);
    // 不屈的計時上限，加上最後一次剛好失衡或擊飛；子彈之間的空隙不計時，所以會再長一點
    expect(r.longest, '多久才有一次還手的機會').toBeLessThanOrEqual(6);
  });

  it('不屈期間照樣受傷，但不會被打斷；時間一到就恢復正常', () => {
    sim = createBattle({ player: { weapon: 'sword' }, enemy: { weapon: 'sword' } });
    const { player, enemy } = sim;
    enemy.status.apply('resolve', enemy);
    const hit = { damage: 50, direction: { x: 0, z: 1 }, knockback: 5, reaction: 'heavy', poise: 30 };
    const before = enemy.hp;
    enemy.receiveHit(hit);
    expect(enemy.hp).toBe(before - 50);
    expect(controlled(enemy)).toBe(false);
    place(sim, player, 0, -10, 0);
    place(sim, enemy, 0, 10, Math.PI);
    run(sim, STATUS_EFFECTS.resolve.duration + 0.05);
    enemy.receiveHit(hit);
    expect(enemy.state.is('Hit')).toBe(true);
  });

  it('一套完整的單手劍連段不會觸發不屈；中間有喘息就重新計算', () => {
    sim = createBattle({ player: { weapon: 'sword' }, enemy: {} });
    const { player, enemy } = sim;
    let seen = false;
    for (let i = 0; i < 3; i++) {
      place(sim, player, 0, 0, 0);
      place(sim, enemy, 0, 1.6, Math.PI);
      run(sim, 2.2, () => { setCommand(player, { attack: true }); seen ||= enemy.status.has('resolve'); });
      run(sim, 1.6, () => { setCommand(player); seen ||= enemy.status.has('resolve'); });
    }
    expect(seen).toBe(false);
  });
});

describe('普通射擊', () => {
  it.each(['sword', 'greatsword', 'daggers', 'axe'])('被手槍貼臉連射時，%s 仍然打得出招並命中', (weapon) => {
    sim = createBattle({ player: pick('water_pistol_male'), enemy: pick(`physical_${weapon}_female`) });
    const { player, enemy } = sim;
    let landed = 0;
    sim.events.on('hit', (e) => { if (e.attacker === enemy) landed++; });
    run(sim, 15, () => {
      enemy.hp = enemy.stats.maxHp;
      player.hp = player.stats.maxHp;
      if (sim.hitStop > 0) return;
      // 攻擊方不會被打斷：只看對手能不能在火線下出手
      player.status.apply('resolve', player);
      place(sim, enemy, player.position.x, player.position.z + 1.4, Math.PI);
      setCommand(player, { attack: true, faceYaw: 0 });
      setCommand(enemy, { attack: true, faceYaw: Math.PI });
    });
    expect(landed).toBeGreaterThanOrEqual(5);
  });
  const flinch = { damage: 10, direction: { x: 0, z: 1 }, knockback: 1, reaction: 'flinch', poise: 8 };
  const swing = () => {
    sim = createBattle({ player: { weapon: 'sword' }, enemy: {} });
    place(sim, sim.enemy, 0, 10, Math.PI);
    setCommand(sim.player, { attack: true });
    run(sim, 2 / 60);
    expect(sim.player.attack).toBeTruthy();
    return sim.player;
  };
  it('打不斷正在出的招，但傷害與削韌照算', () => {
    const c = swing();
    const { attack, hp, poise } = c;
    c.receiveHit(flinch);
    expect(c.attack).toBe(attack);
    expect(c.hp).toBe(hp - 10);
    expect(c.poise).toBe(poise - 8);
  });
  it('韌性被打光一樣會失衡；較重的命中一樣會打斷', () => {
    const c = swing();
    c.poise = 5;
    c.receiveHit(flinch);
    expect(c.state.is('Stunned')).toBe(true);
    sim.dispose();
    const d = swing();
    d.receiveHit({ ...flinch, reaction: 'heavy' });
    expect(d.state.is('Hit')).toBe(true);
  });
});

it('近戰 AI 面對遠程：會逼近到打得到的距離，而不是在射程外繞圈', () => {
  let far = 0;
  let steps = 0;
  for (let seed = 1; seed <= 6; seed++) {
    sim?.dispose();
    sim = createBattle({ player: pick('water_pistol_male'), enemy: pick('physical_sword_male') });
    const { player, enemy } = sim;
    addAI(sim, enemy, player, seed, 'hard');
    run(sim, 20, (i) => {
      player.hp = player.stats.maxHp;
      enemy.hp = enemy.stats.maxHp;
      setCommand(player, { attack: true, faceYaw: Math.atan2(enemy.position.x - player.position.x, enemy.position.z - player.position.z) });
      if (i < 180) return;
      steps++;
      if (Math.hypot(player.position.x - enemy.position.x, player.position.z - enemy.position.z) > 5) far++;
    });
  }
  expect(far / steps).toBeLessThan(0.6);
});
