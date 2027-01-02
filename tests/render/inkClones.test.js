import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { InkClones } from '../../src/effects/InkClones.js';
import { CharacterView } from '../../src/entities/CharacterView.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
const ALICE = { element: 'physical', weapon: 'sword', gender: 'female' };
let sim, ink, views;
const setup = (enemy = ALICE) => {
  const scene = new THREE.Scene();
  sim = createBattle({ player: ALICE, enemy });
  views = [sim.player, sim.enemy].map((c) => new CharacterView(c, scene));
  ink = new InkClones(scene, sim, views);
  return scene;
};
afterEach(() => { ink.dispose(); views.forEach((v) => v.dispose()); sim.dispose(); });
const bodies = () => [...ink.pools.values()].flat();
const faces = (group) => { let n = 0; group.traverse((o) => { if (o.isMesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); return n; };

describe('分身的畫面', () => {
  it('簡化成五千面以內，十個分身同時上場也不到五萬面', () => {
    setup();
    for (const b of bodies()) { expect(faces(b.group)).toBeGreaterThan(900); expect(faces(b.group)).toBeLessThan(5000); }
  });
  it('跟著模擬出現與消失，位置與分身一致；用完的身體會再拿來用', () => {
    setup();
    const camera = new THREE.PerspectiveCamera();
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 5; i++) sim.clones.draw(sim.player, { x: i - 2, z: -3 }, 0);
      run(sim, 0.6, () => ink.update(1 / 60, 1, camera));
      ink.update(0, 1, camera);
      const shown = bodies().filter((b) => b.group.visible);
      expect(shown).toHaveLength(5);
      for (const b of shown) expect(b.group.position.x).toBeCloseTo(b.clone.position.x, 5);
      for (const c of sim.clones.list) c.age = 99;
      run(sim, 0.6, () => ink.update(1 / 60, 1, camera));
      expect(bodies().filter((b) => b.group.visible || b.bar.visible)).toHaveLength(0);
    }
  });
  it('雙方都是艾莉絲時，輪廓顏色不同；沒有艾莉絲的對戰不建立任何東西', () => {
    setup();
    expect(new Set(bodies().map((b) => b.rim)).size).toBe(2);
    ink.dispose(); views.forEach((v) => v.dispose()); sim.dispose();
    const scene = new THREE.Scene();
    sim = createBattle(); views = [sim.player, sim.enemy].map((c) => new CharacterView(c, scene));
    const before = scene.children.length;
    ink = new InkClones(scene, sim, views);
    expect(scene.children).toHaveLength(before);
  });
  it('大招每一刺的動作在打中時剛好刺到底，不會停在起手姿勢', () => {
    setup();
    place(sim, sim.player, 0, 0, 0); place(sim, sim.enemy, 0, 5, Math.PI);
    sim.enemy.hp = 1e6;
    for (let i = 0; i < 5; i++) sim.player.status.apply('alice_ink', sim.player);
    sim.player.skills.gainEnergy(100);
    const clips = [];
    sim.events.on('hit', ({ attack }) => {
      if (attack.id !== 'alice_u') return; // 引爆不是刺擊
      views[0].update(1 / 60, 1); clips.push(views[0].animation.current);
    });
    run(sim, 3, (i) => { setCommand(sim.player, { ultimate: i === 0, faceYaw: 0 }); setCommand(sim.enemy); });
    expect(clips).toEqual(Array(6).fill('alice_3'));
  });
});
