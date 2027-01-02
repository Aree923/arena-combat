import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLIP_SPEED, createClips } from '../../src/animation/animationClips.js';
import { createNataBlades, createNataClips } from '../../src/animation/nataClips.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { NATA_ART } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';
import { SWING } from '../../src/weapons/weaponDefinitions.js';

const SCALE = NATA_ART.scale;
const character = new Character({ id: 'a', config: createCharacterConfig({ element: 'water', weapon: 'greatsword', gender: 'female' }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const { attacks, heavy, dash } = character.weapon;
const skills = Object.fromEntries(character.skills.list.map((d) => [d.id, d]));
const clips = Object.fromEntries(createNataClips(character, { ...CLIP_SPEED, scale: SCALE }).map((c) => [c.name, c]));
const old = Object.fromEntries(createClips([...attacks, heavy, dash, ...character.skills.list], character.dodge).map((c) => [c.name, c]));
const whole = (def) => def.windup + def.active + def.recovery;
const path = createNataBlades(character.weapon, SCALE, character.skills.list);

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
const FIST = new THREE.Vector3(0, -0.045, 0); // 劍柄穿過拳心
const onBlade = (bones, z) => bones.handR.localToWorld(new THREE.Vector3(0, -0.045, z));
const GAP = 0.16;
const TIP = 1.58;

describe('娜塔的專屬動作', () => {
  it('每個動作都換成專屬的，而且長度與原本完全相同', () => {
    for (const name of Object.keys(old)) if (!['idle', 'walk', 'run', ...Object.keys(skills)].includes(name)) expect(clips[name]?.duration, name).toBeCloseTo(old[name].duration, 5);
    for (const def of [...attacks, heavy, dash, ...character.skills.list]) expect(clips[def.id].duration, def.id).toBeCloseTo(whole(def), 5);
  });

  it('控制的骨骼與原本相同，數值都有效', () => {
    const names = (c) => c.tracks.map((t) => t.name).sort();
    for (const clip of Object.values(clips)) {
      expect(names(clip)).toEqual(names(old[clip.name] ?? old.dodge));
      for (const track of clip.tracks) expect(track.values.every(Number.isFinite), `${clip.name} ${track.name}`).toBe(true);
    }
  });

  it('橫斬時劍掃過的方向就是判定的扇形，三段連段一左一右再轉身砸下', () => {
    for (const def of [attacks[0], attacks[1], heavy]) for (const u of [0, 0.33, 0.66, 1]) {
      const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
      const { blade } = path(def.id)(def.windup + u * def.active);
      const off = Math.atan2(blade.x, blade.z) - (u - 0.5) * def.arc * way;
      expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), `${def.id} ${u}`).toBeLessThan(0.26);
    }
  });

  it('下劈在判定結束前砸到地面，而且是往正前方', () => {
    for (const def of [attacks[2], dash]) {
      let hit;
      frames(clips[def.id], (bones, t) => { if (!hit && t >= def.windup + def.active) hit = onBlade(bones, TIP); });
      expect(hit.y, def.id).toBeLessThan(0.3);
      expect(Math.abs(Math.atan2(hit.x, hit.z)), def.id).toBeLessThan(0.3);
    }
  });

  it('揮劍的時候左手握在劍柄上，平常單手拖著', () => {
    for (const def of [...attacks, heavy, dash]) frames(clips[def.id], (bones, t) => {
      if (t < def.windup || t > def.windup + def.active) return;
      const [l, r] = ['handL', 'handR'].map((n) => bones[n].localToWorld(FIST.clone()));
      const hilt = new THREE.Vector3(0, 0, 1).applyQuaternion(bones.handR.getWorldQuaternion(new THREE.Quaternion()));
      const along = l.sub(r).dot(hilt);
      expect(Math.abs(-along - GAP), `${def.id} ${t.toFixed(2)}`).toBeLessThan(0.05);
      expect(l.addScaledVector(hilt, -along).length(), `${def.id} ${t.toFixed(2)}`).toBeLessThan(0.03);
    });
    for (const name of ['idle', 'walk', 'run']) frames(clips[name], (bones) => { expect(onBlade(bones, TIP).z, name).toBeLessThan(-0.3); });
  });

  it('大招先壓到最低、再把劍指到天上，最後側過身', () => {
    const def = skills.nata_u;
    let low = 9, high = 0;
    frames(clips.nata_u, (bones, t) => { if (t < def.windup * 0.4) low = Math.min(low, at(bones.hips).y); if (t >= def.windup * 0.9 && t <= def.windup + def.active) high = Math.max(high, onBlade(bones, TIP).y); });
    expect(low).toBeLessThan(0.62);
    expect(high).toBeGreaterThan(2.9);
  });

  it('腳不會踩進地面', () => {
    for (const clip of Object.values(clips)) frames(clip, (bones, t) => { for (const foot of ['footL', 'footR']) expect(at(bones[foot]).y, `${clip.name} ${foot} ${t.toFixed(2)}`).toBeGreaterThan(0.075); });
  });

  it('除了砸進地面的重擊，劍尖不會插進地裡', () => {
    const chops = [attacks[2].id, dash.id, 'hit_knockback'];
    for (const clip of Object.values(clips)) if (!chops.includes(clip.name)) frames(clip, (bones, t) => {
      expect(onBlade(bones, TIP).y, `${clip.name} ${t.toFixed(2)}`).toBeGreaterThan(-0.03);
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
    for (const clip of Object.values(clips).filter((c) => !['idle', 'walk', 'run', 'defeated'].includes(c.name))) {
      let end;
      frames(clip, (bones) => { end = Object.fromEntries(Object.keys(first).map((k) => [k, at(bones[k])])); }, clip.duration);
      for (const k of Object.keys(first)) expect(end[k].distanceTo(first[k]), `${clip.name} ${k}`).toBeLessThan(k === 'handL' ? 0.1 : 0.05);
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
