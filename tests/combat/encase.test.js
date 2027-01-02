import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

const ELSA = { element: 'water', weapon: 'bow', gender: 'female' };
const U = SKILLS.elsa_u, BREAK = SKILLS.elsa_break;
const ICE = U.windup + U.active;
beforeAll(initPhysics);

function duel(enemy, distance = 3) {
  const sim = createBattle({ player: ELSA, enemy });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.player.skills.gainEnergy(100);
  sim.enemy.stats.maxHp = sim.enemy.hp = 1e6;
  const log = [];
  let now = 0;
  for (const name of ['encased', 'iceBroken', 'shielded', 'evaded', 'hit', 'tick', 'cloneHit', 'caught']) sim.events.on(name, (e) => log.push({ name, at: now, ...e }));
  const go = (seconds, me = {}, foe = {}) => run(sim, seconds, () => { now += 1 / 60; setCommand(sim.player, { faceYaw: 0, ...me }); setCommand(sim.enemy, { faceYaw: Math.PI, ...foe }); });
  return { sim, log, go, hurt: () => log.filter((e) => e.target === sim.player && ['hit', 'tick', 'cloneHit'].includes(e.name)) };
}

describe('艾莎大招：冰封', () => {
  it('按下的那一步就結冰，結束時在原地破冰一次', () => {
    const { sim, log, go } = duel({ element: 'earth', weapon: 'sword', gender: 'male' });
    go(1 / 60, { ultimate: true });
    expect(sim.player.isEncased).toBe(true);
    expect(log.filter((e) => e.name === 'encased')).toHaveLength(1);
    let left = -1; // 命中停頓會讓時鐘暫停，所以看她自己的動作進度
    sim.events.on('iceBroken', () => { left = ICE - sim.player.attack.elapsed; });
    go(ICE + 0.9);
    const broken = log.filter((e) => e.name === 'iceBroken');
    expect(broken).toHaveLength(1);
    expect(Math.abs(left)).toBeLessThan(0.02);
    expect(broken[0].radius).toBe(BREAK.strike.radius);
    expect(sim.player.isEncased).toBe(false);
    expect(log.filter((e) => e.name === 'hit' && e.attack.id === 'elsa_break')).toHaveLength(1);
  });

  it.each([
    ['已經飛在空中的箭', { element: 'physical', weapon: 'bow', gender: 'male' }, { attack: true }, 7],
    ['近戰連打', { element: 'earth', weapon: 'sword', gender: 'male' }, { attack: true }, 2],
    ['已放出的持續區域', { element: 'water', weapon: 'greatsword', gender: 'female' }, { ultimate: true }, 3],
    ['艾莉絲必中的大招', { element: 'physical', weapon: 'sword', gender: 'female' }, { ultimate: true }, 4],
  ])('%s：冰封期間完全不扣血', (_, foe, command, distance) => {
    const { sim, log, go, hurt } = duel(foe, distance);
    sim.enemy.skills.gainEnergy(100);
    for (let i = 0; i < 4; i++) sim.clones?.draw(sim.enemy, { x: i - 1.5, z: 2 }, Math.PI);
    go(distance > 2 ? 0.25 : 0.1, {}, command);
    const before = hurt().length;
    const { hp } = sim.player;
    sim.player.status.apply('burn', sim.enemy);
    go(1 / 60, { ultimate: true }, command);
    expect(sim.player.isEncased).toBe(true);
    go(ICE - 0.1, {}, command);
    expect(hurt().length).toBe(before);
    expect(sim.player.hp).toBe(hp);
    expect(log.some((e) => e.name === 'shielded') || command.ultimate).toBeTruthy();
    expect(log.some((e) => e.name === 'evaded')).toBe(false);
    expect(sim.player.bound).toBe(0);
  });

  it('破冰只炸附近，閃避躲得掉；冰封結束後就會受傷', () => {
    const far = duel({ element: 'earth', weapon: 'sword', gender: 'male' }, BREAK.strike.radius + 1.5);
    far.go(ICE + 0.9, { ultimate: true });
    expect(far.log.some((e) => e.name === 'hit' && e.attack.id === 'elsa_break')).toBe(false);
    const near = duel({ element: 'earth', weapon: 'sword', gender: 'male' });
    while (!(near.sim.player.attack?.elapsed > ICE - 0.1)) near.go(1 / 60, { ultimate: true });
    Object.assign(near.sim.enemy.state, { current: 'Idle', time: 0 });
    near.sim.enemy.attack = null;
    near.go(0.3, {}, { dodge: true });
    expect(near.log.some((e) => e.name === 'hit' && e.attack.id === 'elsa_break')).toBe(false);
    near.go(1, {}, { attack: true });
    near.sim.enemy.position.z = 2;
    near.go(1, {}, { attack: true });
    expect(near.hurt().length).toBeGreaterThan(0);
  });
});
