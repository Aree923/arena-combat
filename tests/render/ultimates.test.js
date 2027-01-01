import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createDornBlades } from '../../src/animation/dornClips.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { MountainSlash, mountainTimes } from '../../src/effects/MountainSlash.js';
import { StormShot } from '../../src/effects/StormShot.js';
import { Character } from '../../src/entities/Character.js';
import { ART_SPECS } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';

const STEP = 1 / 60;
const tools = () => { const marks = []; return { marks, mark: (_, p, o) => marks.push({ ...o, at: p.clone() }), emitter: { dust() {}, burst() {} }, particles: { spawn({ position, velocity }) { expect([...position.toArray(), ...velocity.toArray()].every(Number.isFinite)).toBe(true); } } }; };
function cast(element, weapon, spec) {
  const character = new Character({ id: 'a', config: createCharacterConfig({ element, weapon, gender: 'male' }), spawn: { x: 0, z: 0, yaw: 0.4 }, events: { emit() {} } });
  const { bones, root } = createSkeleton({ extra: spec.bones, shoulder: spec.shoulder });
  const group = new THREE.Group().add(root);
  group.updateMatrixWorld(true);
  return { character, position: new THREE.Vector3(), model: { bones, group, slashBeats: spec.slashBeats } };
}
const camera = new THREE.PerspectiveCamera();
camera.position.set(0, 2, -7);
const instances = (mesh) => Array.from({ length: mesh.count }, (_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; }).filter((m) => m.getMaxScaleOnAxis() > 0.01).map((m) => new THREE.Vector3().setFromMatrixPosition(m));

describe('多恩大招「擎天群岳」的畫面', () => {
  const view = cast('earth', 'greatsword', ART_SPECS.dorn);
  const def = view.character.skills.list.find((s) => s.slot === 'ultimate');
  view.model.bladePath = createDornBlades(view.character.weapon, ART_SPECS.dorn.scale, view.character.skills.list);
  const make = () => { const scene = new THREE.Scene(); const t = tools(); return { scene, t, fx: new MountainSlash(scene, view, { glow: 1, light: 2 }, () => { throw new Error('拔劍不該有落地震波'); }, () => {}, t) }; };

  it('壓劍的時刻就是岩柱出現的時刻，山崩的畫面對準判定', () => {
    const { pulses, fall, rip } = mountainTimes(def);
    expect(pulses).toEqual([0, 1, 2, 3].map((i) => def.windup + i * def.waves.interval));
    expect(fall).toBeCloseTo(def.windup + def.zone.duration + SKILLS.dorn_quake.strike.delay, 5);
    expect(rip[0] + rip[1]).toBeLessThan(def.windup + def.active + def.recovery);
  });

  it('群山只升在外圈與鏡頭對面，結束後全部收乾淨', () => {
    const { scene, fx } = make();
    const whole = def.windup + def.active + def.recovery;
    const attack = { def, elapsed: 0 };
    let seen = 0;
    for (let t = 0; t < 4; t += STEP) {
      view.character.attack = t < whole ? Object.assign(attack, { elapsed: t }) : null;
      fx.update(STEP, view, camera);
      if (!fx.peaks.visible) continue;
      for (const p of instances(fx.peaks)) {
        seen += 1;
        expect(Math.hypot(p.x - fx.center.x, p.z - fx.center.z)).toBeGreaterThan(5.5);
        if (t < 2) expect(p.z).toBeGreaterThan(-4); // 鏡頭在 -Z 這一側
      }
    }
    expect(seen).toBeGreaterThan(100);
    for (const mesh of [fx.peaks, fx.cracks, fx.glow]) expect(mesh.visible).toBe(false);
    fx.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('起手時被打斷，就不會升山也不會山崩', () => {
    const { fx, t } = make();
    const attack = { def, elapsed: 0 };
    for (let s = 0; s < 3; s += STEP) {
      view.character.attack = s < def.windup * 0.6 ? Object.assign(attack, { elapsed: s }) : null;
      fx.update(STEP, view, camera);
      expect(fx.peaks.visible).toBe(false);
    }
    expect(t.marks).toHaveLength(0);
    fx.dispose();
  });
});

describe('伊森大招「追獵雷雲」的畫面', () => {
  it('每次落雷判定都劈一道閃電；雷羽在外圈，雷雲散了就消失', () => {
    const view = cast('thunder', 'bow', ART_SPECS.ethan);
    const { character } = view;
    const def = character.skills.list.find((s) => s.slot === 'ultimate');
    const scene = new THREE.Scene();
    const hazards = { zones: [], strikes: [] };
    const t = tools();
    const fx = new StormShot(() => {}, { ...t, scene, hazards });
    const attack = { def, elapsed: 0 };
    const whole = def.windup + def.active + def.recovery;
    const zone = { owner: character, def, position: { x: 0, z: 4 } };
    const strike = (id, at) => ({ owner: character, def: SKILLS[id], position: { x: 1, z: 4 }, at, remaining: 1 });
    const list = [strike('ethan_bolt', 2), strike('ethan_bolt', 2.6), strike('ethan_judgement', 5.8)];
    let winged = 0;
    for (let s = 0; s < 8; s += STEP) {
      character.attack = s < whole ? Object.assign(attack, { elapsed: s }) : null;
      hazards.zones = s > def.windup && s < def.windup + def.zone.duration ? [zone] : [];
      hazards.strikes = list.filter((k) => s < k.at && s > k.at - 0.6).map((k) => Object.assign(k, { remaining: k.at - s }));
      fx.update(STEP, view, camera);
      if (fx.wings.visible) { winged += 1; expect(s).toBeLessThan(whole + 0.6); }
      if (fx.ring.visible) for (const p of instances(fx.ring)) expect(Math.hypot(p.x - fx.center.x, p.z - fx.center.z)).toBeCloseTo(5.5, 1);
    }
    expect(winged).toBeGreaterThan(20);
    expect(t.marks.filter((m) => Math.abs(m.at.x - 1) < 1e-6)).toHaveLength(3);
    for (const mesh of [fx.wings, fx.ring, ...fx.bolts]) expect(mesh.visible).toBe(false);
    fx.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
