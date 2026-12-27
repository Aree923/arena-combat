import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AnimationController } from '../../src/animation/AnimationController.js';
import { ULTIMATE_POSES } from '../../src/animation/ultimatePoses.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { CASTS, HITS, RELEASES } from '../../src/effects/Choreography.js';
import { FRAMES, GLYPHS } from '../../src/effects/crests.js';
import { IMPACT_FORMS } from '../../src/effects/elementShaders.js';
import { SKILL_LOOKS, getLook, getReleaseForm } from '../../src/effects/skillLooks.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { VFXManager } from '../../src/effects/VFXManager.js';
import { CharacterView } from '../../src/entities/CharacterView.js';
import { CameraController } from '../../src/controllers/CameraController.js';
import { CAMERA } from '../../src/config/gameConfig.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
let sim;
afterEach(() => { sim?.dispose(); sim = null; });
const ids = Object.keys(CHARACTER_DATABASE);
const SLOTS = ['skill1', 'skill2', 'ultimate'];

describe('72 名角色的技能畫面資料', () => {
  it('每名角色都有一列，沒有多餘的列', () => {
    expect(Object.keys(SKILL_LOOKS).sort()).toEqual([...ids].sort());
  });
  it.each(ids)('%s：用到的徽記與編排都存在', (id) => {
    const look = getLook(id);
    expect(GLYPHS).toHaveProperty(look.crest.glyph);
    expect(FRAMES).toHaveProperty(look.crest.frame);
    for (const slot of SLOTS) {
      const [cast, release, hit, pose = 'raise'] = look[slot];
      expect(CASTS).toHaveProperty(cast);
      expect(RELEASES).toHaveProperty(release);
      expect(HITS).toHaveProperty(hit);
      expect(IMPACT_FORMS).toContain(hit);
      expect(IMPACT_FORMS).toContain(getReleaseForm(release));
      if (pose !== 'raise') expect(ULTIMATE_POSES).toHaveProperty(pose);
    }
    expect(new Set(SLOTS.map((s) => look[s][0])).size).toBe(3); // 同一人的三招，起手方式都不同
  });
  it('72 個徽記全部不同', () => {
    expect(new Set(ids.map((id) => JSON.stringify(getLook(id).crest))).size).toBe(72);
  });
  it('同一種元素的 36 招，起手＋施放＋命中的組合全部不同', () => {
    for (const element of ['fire', 'wind', 'thunder', 'water', 'earth', 'physical']) {
      const moves = ids.filter((id) => id.startsWith(element)).flatMap((id) => SLOTS.map((s) => getLook(id)[s].slice(0, 3).join(' ')));
      expect(moves).toHaveLength(36);
      expect(new Set(moves).size, element).toBe(36);
    }
  });
  it('同一種元素裡，原本共用同一個姿勢的大招現在都不同', () => {
    for (const element of ['fire', 'wind', 'thunder', 'water', 'earth', 'physical']) {
      const poses = ids.filter((id) => id.startsWith(element) && SKILLS[CHARACTER_DATABASE[id].skills.ultimate].pose === 'waves1').map((id) => getLook(id).ultimate[3] ?? 'raise');
      expect(new Set(poses).size, `${element} ${poses}`).toBe(poses.length);
    }
  });
});

function open(id) {
  const [element, weapon, gender] = id.split('_');
  sim = createBattle({ player: { element, weapon, gender } });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, 1.9, Math.PI);
  sim.enemy.hp = 1e6;
  const scene = new THREE.Scene();
  const views = sim.characters.map((c) => new CharacterView(c, scene));
  const vfx = new VFXManager(scene, sim.events, views, sim.combat.hazards);
  const play = (slot, seconds, look) => {
    if (slot === 'ultimate') sim.player.skills.gainEnergy(100);
    run(sim, seconds, (i) => {
      setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 });
      for (const v of views) v.update(1 / 60, 1);
      vfx.update(1 / 60, new THREE.PerspectiveCamera());
      look?.();
    });
  };
  return { scene, views, vfx, play };
}

describe('技能畫面接到實際戰鬥', () => {
  it.each(ids)('%s：三招起手都展開自己的徽記，結束後完全消失', (id) => {
    const { vfx, play } = open(id);
    const [mine, foe] = vfx.signature.crests.sets;
    for (const slot of SLOTS) {
      let shown = 0;
      sim.player.skills.cooldowns && Object.keys(sim.player.skills.cooldowns).forEach((k) => { sim.player.skills.cooldowns[k] = 0; });
      play(slot, 0.5, () => { shown = Math.max(shown, mine.ground.visible ? mine.ground.material.uniforms.reveal.value : 0); });
      expect(shown, slot).toBeGreaterThan(0.9);
      play('none', 4);
      expect(mine.ground.visible, slot).toBe(false);
    }
    expect(foe.ground.visible).toBe(false);
  });
  it('命中圖形跟著每一招改變；普通攻擊維持圓形', () => {
    const { vfx, play } = open('water_axe_male');
    const forms = new Set();
    const watch = () => vfx.marks.marks.forEach((m) => m.visible && !m.userData.flat && forms.add(IMPACT_FORMS[m.material.uniforms.form.value]));
    play('attack', 1, watch);
    expect([...forms]).toEqual(['round']);
    play('none', 2);
    forms.clear();
    play('skill1', 1.2, watch);
    expect([...forms]).toContain(getLook('water_axe_male').skill1[2]);
  });
  it('大招用自己的姿勢，但時間長度與技能定義一致', () => {
    const { views } = open('thunder_axe_male');
    const skill = sim.player.skills.skills.ultimate;
    const { actions } = views[0].animation ?? {};
    expect(views[0].animation).toBeInstanceOf(AnimationController);
    const clip = (actions instanceof Map ? actions.get(skill.id) : actions?.[skill.id])?.getClip();
    expect(clip.duration).toBeCloseTo(skill.windup + skill.active + skill.recovery, 1);
  });
});

describe('大招鏡頭', () => {
  it('起手拉近、施放拉遠、之後回到原本的視角', () => {
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1.6, 0.1, 400);
    const control = new CameraController(camera, []);
    const at = new THREE.Vector3();
    const step = (n) => { for (let i = 0; i < n; i++) control.update(1 / 60, { player: at, target: null, look: { x: 0, y: 0 } }); };
    control.snap(at, new THREE.Vector3(0, 0, 4));
    step(10);
    expect(camera.fov).toBeCloseTo(CAMERA.fov, 1);
    control.punch(7, 5);
    step(40);
    expect(camera.fov).toBeLessThan(CAMERA.fov - 4);
    control.punch(-6, 24);
    step(5);
    expect(camera.fov).toBeGreaterThan(CAMERA.fov + 2);
    step(90);
    expect(camera.fov).toBeCloseTo(CAMERA.fov, 1);
    control.punch(7, 5);
    step(20);
    control.snap(at, new THREE.Vector3(0, 0, 4));
    expect(camera.fov).toBeCloseTo(CAMERA.fov, 5);
  });
});
