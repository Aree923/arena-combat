import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createAmyClips } from '../../src/animation/amyClips.js';
import { CLIP_SPEED, createClips } from '../../src/animation/animationClips.js';
import { MUZZLE } from '../../src/animation/gunRig.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { AMY_ART } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';

const character = new Character({ id: 'a', config: createCharacterConfig({ element: 'water', weapon: 'pistol', gender: 'female' }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const { attacks, heavy, dash } = character.weapon;
const shots = [...attacks, heavy, dash, ...character.skills.list];
const clips = Object.fromEntries(createAmyClips(character, { ...CLIP_SPEED, scale: AMY_ART.scale }).map((c) => [c.name, c]));
const old = Object.fromEntries(createClips(shots, character.dodge).map((c) => [c.name, c]));
const whole = (def) => def.windup + def.active + def.recovery;
const LOOPS = ['idle', 'walk', 'run'];

/** 在真正的骨架上播放到指定時間 */
function play(clip) {
  const { bones, root } = createSkeleton({ extra: AMY_ART.bones });
  const group = new THREE.Group().add(root);
  const mixer = new THREE.AnimationMixer(group);
  mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true;
  return (t) => { mixer.setTime(Math.min(t, clip.duration - 1e-4)); group.updateMatrixWorld(true); return bones; };
}
function frames(clip, visit) { const at = play(clip); for (let t = 0; t <= clip.duration; t += 1 / 60) visit(at(t), t); }
const pos = (bone) => bone.getWorldPosition(new THREE.Vector3());
const muzzle = (bones) => bones.handR.localToWorld(new THREE.Vector3(...MUZZLE));
const aimOf = (bones) => new THREE.Vector3(0, -1, 0).applyQuaternion(bones.handR.getWorldQuaternion(new THREE.Quaternion()));

describe('艾米的專屬動作', () => {
  it('每個動作都換成專屬的，而且長度與原本完全相同', () => {
    for (const name of Object.keys(old)) expect(clips[name], name).toBeDefined();
    for (const name of Object.keys(old).filter((n) => !LOOPS.includes(n) && !shots.some((d) => d.id === n))) expect(clips[name].duration, name).toBeCloseTo(old[name].duration, 5);
    for (const def of shots) expect(clips[def.id].duration, def.id).toBeCloseTo(whole(def), 5);
    for (const name of ['dodge', 'dodge_back', 'dodge_left', 'dodge_right']) expect(clips[name].duration, name).toBeCloseTo(character.dodge.duration, 5);
  });

  it('所有動作控制同一組骨骼，數值都有效', () => {
    const names = (c) => c.tracks.map((t) => t.name).sort();
    for (const clip of Object.values(clips)) {
      expect(names(clip)).toEqual(names(old.idle));
      for (const track of clip.tracks) expect(track.values.every(Number.isFinite), `${clip.name} ${track.name}`).toBe(true);
    }
  });

  it('子彈產生的瞬間槍口朝正前方（雨星水域朝前上方、星墜暴雨朝天）', () => {
    for (const def of shots) for (let i = 0; i < (def.waves?.count ?? 1); i++) {
      const aim = aimOf(play(clips[def.id])(def.windup + i * (def.waves?.interval ?? 0)));
      if (def.id === 'amy_downpour') expect(aim.y, def.id).toBeGreaterThan(0.95);
      else if (def.id === 'amy_pool') expect(aim.y, def.id).toBeGreaterThan(0.6);
      else expect(Math.hypot(aim.x, aim.y), `${def.id} 第 ${i + 1} 發`).toBeLessThan(0.12);
    }
  });

  it('開槍之後才有後座：槍口往上跳', () => {
    for (const def of [...attacks, heavy, dash]) {
      const at = play(clips[def.id]);
      const before = muzzle(at(def.windup)).y;
      expect(muzzle(at(def.windup + 0.035)).y - before, def.id).toBeGreaterThan(0.02);
    }
  });

  it('手槍輕：待機、走路、跑步都站直，不會微蹲', () => {
    for (const name of LOOPS) {
      let sum = 0, n = 0;
      frames(clips[name], (bones) => { sum += 0.9 - pos(bones.hips).y; n += 1; });
      expect(sum / n, name).toBeLessThan(name === 'idle' ? 0.012 : 0.045);
    }
  });

  it('腳與槍口都不會插進地面', () => {
    for (const clip of Object.values(clips)) frames(clip, (bones, t) => {
      for (const foot of ['footL', 'footR']) expect(pos(bones[foot]).y, `${clip.name} ${foot} ${t.toFixed(2)}`).toBeGreaterThan(0.075);
      expect(muzzle(bones).y, `${clip.name} 槍口 ${t.toFixed(2)}`).toBeGreaterThan(0.02);
    });
  });

  it('雙手都不會在一格之內突然翻面', () => {
    for (const clip of Object.values(clips)) {
      const last = {};
      frames(clip, (bones, t) => { for (const hand of ['handL', 'handR']) { const q = bones[hand].getWorldQuaternion(new THREE.Quaternion()); if (last[hand]) expect(THREE.MathUtils.radToDeg(q.angleTo(last[hand])), `${clip.name} ${hand} ${t.toFixed(2)}`).toBeLessThan(60); last[hand] = q; } });
    }
  });

  it('每個動作結束時都回到同一個備戰姿勢', () => {
    const first = play(clips.idle)(0);
    for (const clip of Object.values(clips).filter((c) => ![...LOOPS, 'defeated'].includes(c.name))) {
      const end = play(clip)(clip.duration);
      for (const k of ['handL', 'handR', 'footL', 'footR', 'head']) expect(pos(end[k]).distanceTo(pos(first[k])), `${clip.name} ${k}`).toBeLessThan(0.05);
    }
  });

  it('循環動作首尾相接', () => {
    for (const name of LOOPS) for (const { name: track, values } of clips[name].tracks) {
      const size = track.endsWith('quaternion') ? 4 : 3;
      const [a, b] = [values.slice(0, size), values.slice(-size)];
      const gap = size === 4 ? 1 - Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)) : Math.hypot(...a.map((v, i) => v - b[i]));
      expect(gap, `${name} ${track}`).toBeLessThan(0.002);
    }
  });
});
