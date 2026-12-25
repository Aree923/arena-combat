import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FighterSpacing } from '../../src/animation/BodyClearance.js';
import { PHYSICS, TIME } from '../../src/config/gameConfig.js';
import { CharacterView } from '../../src/entities/CharacterView.js';
import { BLADES, SOLE, closestPoints } from '../../src/models/bodyVolumes.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { addAI, createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
const depth = (p, q) => p.radius + q.radius - closestPoints(p.p, p.q, q.p, q.q, a, b);

/** 一方貼身連打、另一方由 AI 操作，以真實動畫姿勢逐幀量測 */
function brawl(player, enemy, seed, seconds = 10) {
  const sim = createBattle({ player, enemy });
  addAI(sim, sim.enemy, sim.player, seed);
  const scene = new THREE.Scene();
  const views = sim.characters.map((c) => new CharacterView(c, scene));
  const spacing = new FighterSpacing(...views);
  const count = { frames: 0, bodies: 0, arms: 0, cloth: 0, blades: 0, feet: 0 };
  let closest = Infinity;
  run(sim, seconds, () => {
    const { player: me, enemy: foe } = sim;
    const [x, z] = [foe.position.x - me.position.x, foe.position.z - me.position.z];
    const d = Math.hypot(x, z);
    if (count.frames) closest = Math.min(closest, d);
    setCommand(me, { moveX: x / d, moveZ: z / d, faceYaw: Math.atan2(x, z), attack: d < 2.4 });
    me.hp = foe.hp = 2000;
    for (const v of views) v.update(TIME.step, 1);
    spacing.update(TIME.step);
    count.frames += 1;
    const [one, two] = views.map((v) => v.clearance.volumes);
    if (one.some((p) => two.some((q) => depth(p, q) > 0.03))) count.bodies += 1;
    for (const [k, v] of views.entries()) {
      const part = Object.fromEntries(v.clearance.volumes.map((w) => [w.name, w]));
      if (['foreL', 'foreR', 'handL', 'handR'].some((l) => ['chest', 'pelvis', 'head'].some((t) => depth(part[l], part[t]) > 0.03))) count.arms += 1;
      const { bones } = v.model;
      if (['L', 'R'].some((s) => SOLE.some((o) => new THREE.Vector3(...o).applyMatrix4(bones[`foot${s}`].matrixWorld).y < -0.02))) count.feet += 1;
      const swept = ['L', 'R'].some((s) => {
        const [p, q] = [bones[`tail${s}`], bones[`tail${s}3`]].map((o) => o.getWorldPosition(new THREE.Vector3()));
        const m = bones[`tail${s}2`].getWorldPosition(new THREE.Vector3());
        return ['thighL', 'thighR', 'shinL', 'shinR'].some((n) => part[n].radius - Math.min(closestPoints(p, m, part[n].p, part[n].q, a, b), closestPoints(m, q, part[n].p, part[n].q, a, b)) > 0.01);
      });
      if (swept) count.cloth += 1;
      if (!v.character.attack && BLADES[v.character.weapon.id].some(([s, from, to]) => {
        const matrix = bones[`hand${s}`].matrixWorld;
        const [p, q] = [from, to].map((o) => new THREE.Vector3(...o).applyMatrix4(matrix));
        return [one, two][1 - k].some((w) => w.radius - closestPoints(p, q, w.p, w.q, a, b) > 0.03);
      })) count.blades += 1;
    }
  });
  views.forEach((v) => v.dispose());
  sim.dispose();
  return { ...count, closest };
}

describe('穿模', () => {
  it.each([
    [{ weapon: 'daggers', element: 'wind' }, { weapon: 'axe', element: 'physical' }],
    [{ weapon: 'axe', element: 'physical' }, { weapon: 'sword', element: 'thunder' }],
    [{ weapon: 'greatsword', element: 'earth', gender: 'male' }, { weapon: 'daggers', element: 'wind' }],
    [{ weapon: 'sword', element: 'fire', gender: 'male' }, { weapon: 'pistol', element: 'water' }],
  ])('貼身連打時身體、手臂、衣襬、武器與雙腳都不穿過去 %#', (player, enemy) => {
    const r = brawl(player, enemy, 7);
    expect(r.closest).toBeGreaterThan(PHYSICS.fighterSpacing - 0.02);
    // 允許瞬間動作的少數影格，不允許持續穿模
    for (const kind of ['bodies', 'arms', 'cloth', 'blades', 'feet']) expect(r[kind] / r.frames, kind).toBeLessThan(0.01);
  });
  it('瞬移到貼牆的對手身後，落地當下就不重疊', () => {
    const sim = createBattle({ player: { element: 'wind', weapon: 'daggers', gender: 'female' } });
    place(sim, sim.enemy, 0, 12.9);
    place(sim, sim.player, 0, 10);
    setCommand(sim.player, { faceYaw: 0, skill2: true });
    let closest = Infinity;
    run(sim, 0.8, (i) => { if (i === 1) setCommand(sim.player); closest = Math.min(closest, Math.hypot(sim.player.position.x - sim.enemy.position.x, sim.player.position.z - sim.enemy.position.z)); });
    expect(closest).toBeGreaterThan(PHYSICS.fighterSpacing - 0.02);
    sim.dispose();
  });
});
