import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LIMITS, jointsOf } from '../../art/alice/joints.js';
import { CLIP_SPEED, createClips } from '../../src/animation/animationClips.js';
import { createEntrance } from '../../src/animation/entrances.js';
import { createAliceBlades, createAliceClips } from '../../src/animation/aliceClips.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { ALICE_ART } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';
import { SWING } from '../../src/weapons/weaponDefinitions.js';

const SCALE = ALICE_ART.scale;
const character = new Character({ id: 'a', config: createCharacterConfig({ element: 'physical', weapon: 'sword', gender: 'female' }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const { attacks, heavy, dash } = character.weapon;
const skills = character.skills.list;
const STABS = ['alice_stab', 'alice_stab2', 'alice_stab3']; // 大招連刺：每一刺 0.22 秒，接下一刺
const clips = Object.fromEntries(createAliceClips(character, { ...CLIP_SPEED, scale: SCALE }).map((c) => [c.name, c]));
const old = Object.fromEntries(createClips([...attacks, heavy, dash, ...character.skills.list], character.dodge).map((c) => [c.name, c]));
const whole = (def) => def.windup + def.active + def.recovery;
const path = createAliceBlades(character.weapon, SCALE, character.skills.list);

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
const onBlade = (bones, z) => bones.handR.localToWorld(new THREE.Vector3(0, -0.045, z));
const TIP = 1.08;

describe('艾莉絲的專屬動作', () => {
  it('每個動作都換成專屬的，而且長度與原本完全相同', () => {
    for (const name of Object.keys(old)) if (!['idle', 'walk', 'run', ...skills.map((d) => d.id)].includes(name)) expect(clips[name]?.duration, name).toBeCloseTo(old[name].duration, 5);
    for (const def of [...attacks, heavy, dash, ...skills]) expect(clips[def.id].duration, def.id).toBeCloseTo(whole(def), 5);
  });

  it('控制的骨骼與原本相同，數值都有效', () => {
    const names = (c) => c.tracks.map((t) => t.name).sort();
    for (const clip of Object.values(clips)) {
      expect(names(clip)).toEqual(names(old[clip.name] ?? old.dodge));
      for (const track of clip.tracks) expect(track.values.every(Number.isFinite), `${clip.name} ${track.name}`).toBe(true);
    }
  });

  it('橫斬時劍掃過的方向就是判定的扇形，前兩段一左一右', () => {
    for (const def of [attacks[0], attacks[1], attacks[3], attacks[4]]) for (const u of [0, 0.5, 1]) {
      const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
      const { blade } = path(def.id)(def.windup + u * def.active);
      const off = Math.atan2(blade.x, blade.z) - (u - 0.5) * def.arc * way;
      expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), `${def.id} ${u}`).toBeLessThan(0.26);
    }
  });

  it('第三段與衝刺攻擊筆直刺向正前方，手臂幾乎伸直', () => {
    for (const def of [attacks[2], dash]) {
      const { grip, blade } = path(def.id)(def.windup + def.active * 0.6);
      expect(Math.abs(Math.atan2(blade.x, blade.z)), def.id).toBeLessThan(0.15);
      expect(Math.abs(blade.y), def.id).toBeLessThan(0.2);
      expect(grip.z, def.id).toBeGreaterThan(0.45);
    }
  });

  it('真人做得出來：手腕、前臂、肩膀、手肘的角度都在活動範圍內', () => {
    const entrance = createEntrance('sword', 'alice').clip;
    for (const clip of [...Object.values(clips), entrance]) frames(clip, (bones, t) => {
      for (const [name, angle] of Object.entries(jointsOf(bones))) {
        expect(angle, `${clip.name} ${t.toFixed(2)} ${name}`).toBeGreaterThan(LIMITS[name][0]);
        expect(angle, `${clip.name} ${t.toFixed(2)} ${name}`).toBeLessThan(LIMITS[name][1]);
      }
    });
  });

  it('重攻擊先把劍舉過頭，再劈到正前方的低處', () => {
    let hit, high = 0;
    frames(clips[heavy.id], (bones, t) => { if (t < heavy.windup) high = Math.max(high, onBlade(bones, TIP).y); if (!hit && t >= heavy.windup + heavy.active) hit = onBlade(bones, TIP); });
    expect(high).toBeGreaterThan(2.4);
    expect(hit.y).toBeLessThan(0.6);
    expect(Math.abs(Math.atan2(hit.x, hit.z))).toBeLessThan(0.3);
  });

  it('站立和走路時兩手自然垂下：手腕低於臀部，手肘接近伸直', () => {
    for (const name of ['idle', 'walk']) frames(clips[name], (bones, t) => { for (const s of ['L', 'R']) {
      const [a, b, c] = ['arm', 'fore', 'hand'].map((n) => at(bones[n + s]));
      expect(c.y, `${s} ${t.toFixed(2)}`).toBeLessThan(0.95);
      expect(b.clone().sub(a).angleTo(c.sub(b)), `${s} ${t.toFixed(2)}`).toBeLessThan(0.75);
    } });
  });

  it('腳不會踩進地面', () => {
    for (const clip of Object.values(clips)) frames(clip, (bones, t) => { for (const foot of ['footL', 'footR']) expect(at(bones[foot]).y, `${clip.name} ${foot} ${t.toFixed(2)}`).toBeGreaterThan(0.075); });
  });

  it('劍尖不會插進地裡', () => {
    for (const clip of Object.values(clips)) frames(clip, (bones, t) => {
      expect(onBlade(bones, TIP).y, `${clip.name} ${t.toFixed(2)}`).toBeGreaterThan(clip.name === 'alice_u' ? -0.08 : -0.03); // 大招起手是跪下把劍尖插進墨池
    });
  });

  it('劍不會在一格之內突然翻面', () => {
    for (const clip of Object.values(clips)) {
      let last;
      frames(clip, (bones, t) => { const q = bones.handR.getWorldQuaternion(new THREE.Quaternion()); if (last) expect(THREE.MathUtils.radToDeg(q.angleTo(last)), `${clip.name} ${t.toFixed(2)}`).toBeLessThan(60); last = q; });
    }
  });

  it('兩格之間的手臂也平順：前臂與手掌不會在半格裡翻面', () => {
    for (const clip of Object.values(clips)) {
      const last = {};
      frames(clip, (bones, t) => { for (const k of ['foreL', 'foreR', 'handL', 'handR']) { const q = bones[k].getWorldQuaternion(new THREE.Quaternion()); if (last[k]) expect(THREE.MathUtils.radToDeg(q.angleTo(last[k])), `${clip.name} ${k} ${t.toFixed(3)}`).toBeLessThan(22); last[k] = q; } }, 1 / 240);
    }
  });

  it('每個動作結束時都回到同一個備戰姿勢', () => {
    const first = {};
    frames(clips.idle, (bones, t) => { if (t === 0) for (const k of ['handL', 'handR', 'footL', 'footR', 'head']) first[k] = at(bones[k]); });
    for (const clip of Object.values(clips).filter((c) => !['idle', 'walk', 'run', 'defeated', ...STABS].includes(c.name))) {
      let end;
      frames(clip, (bones) => { end = Object.fromEntries(Object.keys(first).map((k) => [k, at(bones[k])])); }, clip.duration);
      for (const k of Object.keys(first)) expect(end[k].distanceTo(first[k]), `${clip.name} ${k}`).toBeLessThan(k === 'handL' ? 0.1 : 0.05);
    }
  });

  it('連刺的長度就是間隔；每一刺都在刺中的時間伸到最直，三種刺法不同', () => {
    const ult = skills.find((d) => d.rush);
    const hits = STABS.map((name) => {
      expect(clips[name].duration).toBeCloseTo(ult.encore.interval, 5);
      let hit;
      frames(clips[name], (bones, t) => { if (!hit && t >= ult.strike.delay - 1e-6) hit = onBlade(bones, TIP); });
      expect(hit.z, name).toBeGreaterThan(1.3);
      expect(Math.abs(Math.atan2(hit.x, hit.z)), name).toBeLessThan(0.3);
      return hit;
    });
    expect(Math.max(...hits.map((h) => h.y)) - Math.min(...hits.map((h) => h.y))).toBeGreaterThan(0.15);
    expect(clips[`${ult.id}_end`].duration).toBeCloseTo(ult.active + ult.recovery, 5);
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
