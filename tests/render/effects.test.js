import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CharacterView } from '../../src/entities/CharacterView.js';
import { VFXManager } from '../../src/effects/VFXManager.js';
import { MODE } from '../../src/effects/elementStyles.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
let stage;
afterEach(() => { stage?.sim.dispose(); stage = null; });
function open(id) {
  const [element, weapon, gender] = id.split('_');
  const sim = createBattle({ player: { element, weapon, gender } });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, 4, Math.PI);
  sim.enemy.hp = 1e6;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const views = sim.characters.map((c) => new CharacterView(c, scene));
  const before = scene.children.length;
  const vfx = new VFXManager(scene, sim.events, views, sim.combat.hazards);
  stage = { sim, scene, views, vfx, before };
  stage.play = (slot, seconds, look) => {
    if (slot === 'ultimate') sim.player.skills.gainEnergy(100);
    run(sim, seconds, (i) => {
      setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 });
      for (const v of views) v.update(1 / 60, 1);
      vfx.update(1 / 60, camera);
      look?.();
    });
  };
  return stage;
}
const visible = (o) => { let shown = false; o.traverse((m) => { if (m.isMesh && m.visible) shown = true; }); return o.visible && shown; };

describe('專屬特效', () => {
  it.each([['wind_daggers_female', 'skill1'], ['fire_daggers_male', 'ultimate'], ['fire_daggers_female', 'skill2']])('%s：殘影真的有可見的身體，不是空的群組', (id, slot) => {
    const { play, vfx } = open(id);
    let most = 0;
    play(slot, 2.6, () => { for (const g of vfx.exclusive.phantoms) if (visible(g.copy) && g.material.opacity > 0.1) { let n = 0; g.copy.traverse((o) => { if (o.isSkinnedMesh) n += o.geometry.index.count / 3; }); most = Math.max(most, n); } });
    expect(most).toBeGreaterThan(5000);
  });
  it.each([
    ['fire_bow_male', (f) => f.birds.some((b) => b.group.visible)], ['fire_bow_female', (f) => f.birds.some((b) => b.group.visible)],
    ['fire_pistol_male', (f) => f.suns.some((s) => s.group.visible)], ['fire_greatsword_female', (f) => f.suns.some((s) => s.group.visible)],
  ])('%s：大招的火鳥或太陽會出現，結束後消失', (id, shown) => {
    const { play, vfx } = open(id);
    let seen = false;
    play('ultimate', 2.4, () => { seen ||= shown(vfx.fire); });
    expect(seen).toBe(true);
    play('none', 6);
    expect(shown(vfx.fire)).toBe(false);
  });
  it('熾鏈與光核會出現', () => {
    let { play, vfx } = open('fire_axe_male');
    let links = 0;
    play('skill2', 0.8, () => { links = Math.max(links, vfx.fire.chain.count); });
    expect(links).toBeGreaterThan(5);
    stage.sim.dispose();
    ({ play, vfx } = open('fire_pistol_female'));
    play('skill2', 0.6);
    expect(vfx.fire.cores.some((c) => c.mesh.visible)).toBe(true);
  });
  it.each(Object.keys(CHARACTER_DATABASE))('%s：特效釋放後場景不留物件', (id) => {
    const { scene, vfx, before } = open(id);
    vfx.dispose();
    expect(scene.children.length).toBe(before);
  });
});

describe('元素特效接到戰鬥事件', () => {
  it.each([['fire_axe_male', 'fire'], ['water_axe_male', 'water'], ['earth_axe_male', 'earth']])('%s：命中與範圍技能用自己元素的圖形，之後完全消失', (id, element) => {
    const { play, vfx, sim } = open(id);
    place(sim, sim.enemy, 0, 1.4, Math.PI);
    const seen = new Set();
    play('skill1', 2, () => vfx.marks.marks.forEach((m) => m.visible && seen.add(m.material.uniforms.mode.value)));
    expect(seen.has(MODE[element])).toBe(true);
    play('none', 6);
    expect(vfx.marks.marks.some((m) => m.visible)).toBe(false);
  });
  it('持續區域第一次出現時只通知一次（音效用）', () => {
    const { play, sim } = open('fire_sword_male');
    const shown = [];
    sim.events.on('zoneShown', ({ zone }) => shown.push(zone));
    play('ultimate', 5);
    expect(shown.length).toBeGreaterThan(0);
    expect(new Set(shown).size).toBe(shown.length);
  });
  it('閃避會留下拖尾；走路不會', () => {
    const { vfx, sim, views } = open('wind_sword_female');
    const camera = new THREE.PerspectiveCamera();
    const count = (command) => {
      let most = 0;
      run(sim, 0.5, (i) => { setCommand(sim.player, command(i)); for (const v of views) v.update(1 / 60, 1); vfx.update(1 / 60, camera); most = Math.max(most, vfx.particles.active); });
      return most;
    };
    expect(count(() => ({ moveZ: -1 }))).toBe(0);
    expect(count((i) => ({ moveZ: -1, dodge: i === 0 }))).toBeGreaterThan(15);
  });
});
