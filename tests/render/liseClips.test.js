import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLIP_SPEED, createClips } from '../../src/animation/animationClips.js';
import { createLiseBlades, createLiseClips } from '../../src/animation/liseClips.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { LISE_ART } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';
import { SWING } from '../../src/weapons/weaponDefinitions.js';

const SCALE = LISE_ART.scale;
const character = new Character({ id: 'a', config: createCharacterConfig({ element: 'wind', weapon: 'daggers', gender: 'female' }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const { attacks, heavy, dash } = character.weapon;
const clips = Object.fromEntries(createLiseClips(character, { ...CLIP_SPEED, scale: SCALE }).map((c) => [c.name, c]));
const old = Object.fromEntries(createClips([...attacks, heavy, dash, ...character.skills.list], character.dodge).map((c) => [c.name, c]));
const whole = (def) => def.windup + def.active + def.recovery;

/** 在真正的骨架上逐格播放 */
function frames(clip, visit, step = 1 / 60) {
  const { bones, root } = createSkeleton();
  const group = new THREE.Group().add(root);
  const mixer = new THREE.AnimationMixer(group);
  mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true;
  for (let t = 0; t <= clip.duration; t += step) {
    mixer.setTime(Math.min(t, clip.duration - 1e-4));
    group.updateMatrixWorld(true);
    visit(bones, t);
  }
}
const at = (bone) => bone.getWorldPosition(new THREE.Vector3());

describe('莉絲的專屬動作', () => {
  it('每個動作都換成專屬的，而且長度與原本完全相同', () => {
    const loops = ['idle', 'walk', 'run'], skills = character.skills.list.map((d) => d.id);
    for (const name of Object.keys(old)) expect(clips[name]?.duration, name).toBeCloseTo([...loops, ...skills].includes(name) ? clips[name].duration : old[name].duration, 5);
    for (const def of [...attacks, heavy, dash, ...character.skills.list]) expect(clips[def.id].duration, def.id).toBeCloseTo(whole(def), 5);
    for (const name of ['dodge', 'dodge_back', 'dodge_left', 'dodge_right']) expect(clips[name].duration, name).toBeCloseTo(character.dodge.duration, 5);
  });

  it('控制的骨骼與原本相同，數值都有效', () => {
    const names = (c) => c.tracks.map((t) => t.name).sort();
    for (const clip of Object.values(clips)) {
      expect(names(clip)).toEqual(names(old[clip.name] ?? old.dodge));
      for (const track of clip.tracks) expect(track.values.every(Number.isFinite), `${clip.name} ${track.name}`).toBe(true);
    }
  });

  it('橫斬時出刀的那把匕首掃過的方向就是判定的扇形，連續兩刀各掃一次', () => {
    const path = createLiseBlades(character.weapon, SCALE);
    for (const def of attacks.filter((d) => d.swing !== SWING.THRUST)) {
      const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
      const rounds = def.multiHit ? def.multiHit.count : 1;
      const span = def.multiHit ? def.multiHit.interval : def.active;
      for (let round = 0; round < rounds; round++) for (const u of [0, 0.5, 1]) {
        const { blade } = path(def.id, round)(def.windup + round * span + u * span);
        const off = Math.atan2(blade.x, blade.z) - (u - 0.5) * def.arc * way;
        expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), `${def.id} 第 ${round + 1} 刀 ${u}`).toBeLessThan(0.35); // 20 度
      }
    }
    expect(path('lise_twins')).toBeUndefined();
  });

  it('左右手輪流出刀', () => {
    const path = createLiseBlades(character.weapon, SCALE);
    const lead = (def) => { let side; frames(clips[def.id], (bones, t) => { if (!side && t >= def.windup + def.active * 0.5) { const { grip } = path(def.id, 0)(t); side = at(bones.handL).distanceTo(grip) < at(bones.handR).distanceTo(grip) ? '左' : '右'; } }); return side; };
    expect([0, 1, 3, 4].map((i) => lead(attacks[i]))).toEqual(['右', '左', '右', '左']);
  });

  it('腳不會踩進地面', () => {
    for (const clip of Object.values(clips)) frames(clip, (bones, t) => { for (const foot of ['footL', 'footR']) expect(at(bones[foot]).y, `${clip.name} ${foot} ${t.toFixed(2)}`).toBeGreaterThan(0.075); });
  });

  it('兩把匕首都不會在一格之內突然跑掉或翻面', () => {
    for (const clip of Object.values(clips)) {
      const last = {};
      frames(clip, (bones, t) => { for (const hand of ['handL', 'handR']) { const q = bones[hand].getWorldQuaternion(new THREE.Quaternion()); if (last[hand]) expect(THREE.MathUtils.radToDeg(q.angleTo(last[hand])), `${clip.name} ${hand} ${t.toFixed(2)}`).toBeLessThan(75); last[hand] = q; } });
    }
  });

  it('每個動作結束時都回到同一個備戰姿勢', () => {
    const first = {};
    frames(clips.idle, (bones, t) => { if (t === 0) for (const k of ['handL', 'handR', 'footL', 'footR', 'head']) first[k] = at(bones[k]); });
    for (const clip of Object.values(clips).filter((c) => !['idle', 'walk', 'run', 'defeated'].includes(c.name))) {
      let end;
      frames(clip, (bones) => { end = Object.fromEntries(Object.keys(first).map((k) => [k, at(bones[k])])); }, clip.duration);
      for (const k of Object.keys(first)) expect(end[k].distanceTo(first[k]), `${clip.name} ${k}`).toBeLessThan(0.05);
    }
  });

  it('循環動作首尾相接', () => {
    for (const name of ['idle', 'walk', 'run']) for (const { name: track, values } of clips[name].tracks) {
      const size = track.endsWith('quaternion') ? 4 : 3;
      const [a, b] = [values.slice(0, size), values.slice(-size)];
      const gap = size === 4 ? 1 - Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)) : Math.hypot(...a.map((v, i) => v - b[i]));
      expect(gap, `${name} ${track}`).toBeLessThan(0.002);
    }
  });
});
