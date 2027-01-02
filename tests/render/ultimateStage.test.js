import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CharacterView } from '../../src/entities/CharacterView.js';
import { VFXManager } from '../../src/effects/VFXManager.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { ART_SPECS } from '../../src/models/artSpecs.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

const CAST = [['alder', 'fire_sword_male', 3], ['amy', 'water_pistol_female', 4], ['lise', 'wind_daggers_female', 3], ['phil', 'fire_bow_female', 5], ['nata', 'water_greatsword_female', 3], ['elsa', 'water_bow_female', 5], ['kyle', 'wind_sword_male', 3], ['alice', 'physical_sword_female', 3]];
beforeAll(initPhysics);
let sim;
afterEach(() => { sim?.dispose(); sim = null; });

/** 用原本的模型加上正式模型的大招場景；staged 為 false 時只有共用特效 */
function play(name, id, distance, { staged = true, seconds = 8, slot = 'ultimate', each } = {}) {
  const [element, weapon, gender] = id.split('_');
  sim = createBattle({ player: { element, weapon, gender } });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.enemy.hp = 1e6;
  if (name === 'alice') for (let i = 0; i < 6; i++) sim.player.status.apply('alice_ink', sim.player); // 餘墨越多刺越多下
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.5, -5);
  const views = sim.characters.map((c) => new CharacterView(c, scene));
  const { stage } = ART_SPECS[name];
  if (staged) Object.assign(views[0].model, { createStage: (...o) => new stage.Effect(...o), stageOwns: stage.owns });
  const before = scene.children.length;
  const vfx = new VFXManager(scene, sim.events, views, sim.combat.hazards);
  const hits = [];
  sim.events.on('hit', (e) => hits.push([Math.round(sim.time * 60) || hits.length, e.attack.id, e.damage]));
  sim.player.skills.gainEnergy(100);
  run(sim, seconds, (i) => {
    setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 });
    for (const v of views) v.update(1 / 60, 1);
    vfx.update(1 / 60, camera);
    each?.(vfx.stages[0], i);
  });
  vfx.dispose();
  return { hits, left: scene.children.length - before };
}

describe('大招的專屬場景', () => {
  it.each(CAST)('%s：大招中場景會出現，結束後全部收起來，離場時不留下任何物件', (name, id, distance) => {
    let shown = 0;
    let last;
    const { left } = play(name, id, distance, { each: (stage) => { last = stage.objects.filter((m) => m.visible).length; shown = Math.max(shown, last); } });
    expect(shown).toBeGreaterThanOrEqual(3);
    expect(last).toBe(0);
    expect(left).toBe(0);
  });

  it.each(CAST)('%s：只是畫面，命中的次數、時間與傷害和沒有場景時完全相同', (name, id, distance) => {
    const { hits } = play(name, id, distance);
    sim.dispose();
    expect(hits.length).toBeGreaterThan(3);
    expect(hits).toEqual(play(name, id, distance, { staged: false }).hits);
  });

  it.each(CAST)('%s：位置與大小都是正常的數字；中途倒下也不會卡在畫面上', (name, id, distance) => {
    let last;
    play(name, id, distance, { each: (stage, i) => {
      if (i === 70) { sim.player.hp = 1; sim.player.receiveTick(50); expect(sim.player.isAlive).toBe(false); }
      for (const m of stage.objects) {
        expect([...m.position, ...m.scale, ...m.quaternion].every(Number.isFinite)).toBe(true);
        if (m.isInstancedMesh && m.visible) expect(m.instanceMatrix.array.every(Number.isFinite)).toBe(true);
      }
      last = stage.objects.filter((m) => m.visible).length;
    } });
    expect(last).toBe(0);
  });

  it('elsa：看得到冰的時候就是打不到她的時候；冰擋下攻擊會有反應，破冰後冰就不見', () => {
    let wrong = 0, seen = 0, rays = 0;
    play('elsa', 'water_bow_female', 9, { each: (stage, i) => {
      const { isEncased } = sim.player;
      seen += isEncased;
      if (i > 5 && stage.ice.visible !== isEncased) wrong += 1;
      if (i === 30) { expect(stage.rays.visible).toBe(false); sim.events.emit('shielded', { attacker: sim.enemy, target: sim.player }); }
      if (i === 31) rays = stage.rays.visible;
    } });
    expect(seen).toBeGreaterThan(150);
    expect(wrong).toBeLessThanOrEqual(2); // 破冰的前後一兩幀
    expect(rays).toBe(true);
  });

  it.each(CAST)('%s：場景接手的招式都真的存在，面數與繪製次數很少', (name, id, distance) => {
    for (const skill of ART_SPECS[name].stage.owns) expect(SKILLS[skill]).toBeDefined();
    let faces = 0, draws = 0;
    play(name, id, distance, { each: (stage) => {
      const on = stage.objects.filter((m) => m.visible);
      draws = Math.max(draws, on.length);
      faces = Math.max(faces, on.reduce((n, m) => n + (m.geometry.index.count / 3) * (m.count ?? 1), 0));
    } });
    expect(draws).toBeLessThanOrEqual(6);
    expect(faces).toBeLessThan(1500);
  });

  it.each([2, 5, 12])('娜塔「水壓牽引」：對手在 %d 公尺外，觸手出現後會收起來，也不影響判定', (distance) => {
    const options = { slot: 'skill1', seconds: 2.5 };
    let shown = 0, last = 0, starts = 0;
    const { hits } = play('nata', 'water_greatsword_female', distance, { ...options, each: ({ ropes }) => {
      if (ropes.visible && !last) starts += 1;
      last = ropes.visible ? 1 : 0;
      shown += last;
      expect([...ropes.position, ...ropes.quaternion, ropes.material.uniforms.span.value].every(Number.isFinite)).toBe(true);
    } });
    sim.dispose();
    expect(shown).toBeGreaterThan(15);
    expect(starts).toBe(1);
    expect(last).toBe(0);
    expect(hits).toHaveLength(distance < 8 ? 1 : 0);
    expect(hits).toEqual(play('nata', 'water_greatsword_female', distance, { ...options, staged: false }).hits);
  });
});
