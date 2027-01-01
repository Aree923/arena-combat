import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLIP_SPEED, createClips } from '../../src/animation/animationClips.js';
import { AXE_BONES, SPAN } from '../../src/animation/axeRig.js';
import { createLeiaBlades, createLeiaClips } from '../../src/animation/leiaClips.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { LEIA_ART } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';
import { SWING } from '../../src/weapons/weaponDefinitions.js';

const SCALE = LEIA_ART.scale;
const character = new Character({ id: 'a', config: createCharacterConfig({ element: 'physical', weapon: 'axe', gender: 'female' }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const { attacks, heavy, dash } = character.weapon;
const skills = Object.fromEntries(character.skills.list.map((d) => [d.id, d]));
const clips = Object.fromEntries(createLeiaClips(character, { ...CLIP_SPEED, scale: SCALE }).map((c) => [c.name, c]));
const old = Object.fromEntries(createClips([...attacks, heavy, dash, ...character.skills.list], character.dodge).map((c) => [c.name, c]));
const whole = (def) => def.windup + def.active + def.recovery;
const path = createLeiaBlades(character.weapon, SCALE, character.skills.list);

/** 在真正的骨架上逐格播放 */
function frames(clip, visit, step = 1 / 60) {
  const { bones, root } = createSkeleton({ extra: AXE_BONES });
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
const onAxe = (bones, z) => bones.axe.localToWorld(new THREE.Vector3(0, 0, z));
const TIP = 0.955; // 斧刃中心到握柄處

describe('蕾雅的專屬動作', () => {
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

  it('單次橫掃時斧頭掃過的方向就是判定的扇形', () => {
    for (const def of [attacks[0], attacks[2], dash]) for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
      const { blade } = path(def.id)(def.windup + u * def.active);
      const off = Math.atan2(blade.x, blade.z) - (u - 0.5) * def.arc * way;
      expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), `${def.id} ${u}`).toBeLessThan(0.2);
    }
  });

  it('雙旋斬一路往右轉，判定掃過正前方的那一刻斧頭也在正前方', () => {
    const def = attacks[1];
    let last;
    for (let t = def.windup * 0.3; t <= def.windup + def.active; t += 1 / 240) {
      const { blade } = path(def.id)(t);
      const a = Math.atan2(blade.x, blade.z);
      if (last !== undefined) expect(Math.atan2(Math.sin(a - last), Math.cos(a - last)), `${t}`).toBeLessThan(0.02);
      last = a;
    }
    const { blade } = path(def.id)(def.windup + def.active * 0.47);
    expect(Math.abs(Math.atan2(blade.x, blade.z))).toBeLessThan(0.35);
    expect(Math.abs(blade.y)).toBeLessThan(0.2);
  });

  it('重劈在判定結束前劈到地面，大招三次落地都對上三重衝擊', () => {
    const height = (id, t) => { let y; frames(clips[id], (bones, now) => { if (y === undefined && now >= t - 1e-6) y = onAxe(bones, TIP).y; }); return y; };
    for (const def of [attacks[3], heavy, skills.leia_warcry]) expect(height(def.id, def.windup + def.active), def.id).toBeLessThan(0.32);
    const { windup, strike, waves } = skills.leia_anthem;
    for (let i = 0; i < waves.count; i++) {
      const hit = windup + strike.delay + i * waves.interval;
      expect(height('leia_anthem', hit + 0.02), `第 ${i + 1} 重`).toBeLessThan(0.32);
      expect(height('leia_anthem', hit - 0.13), `第 ${i + 1} 重之前`).toBeGreaterThan(1);
    }
  });

  it('雙手持斧的時候，左手一直握在柄上', () => {
    for (const name of ['idle', 'walk', ...attacks.map((d) => d.id), heavy.id, dash.id]) frames(clips[name], (bones, t) => {
      const palm = bones.handL.localToWorld(new THREE.Vector3(0, -0.045, 0));
      const [a, b] = [onAxe(bones, -0.2), onAxe(bones, 0.1)];
      const near = new THREE.Line3(a, b).closestPointToPoint(palm, true, new THREE.Vector3());
      expect(palm.distanceTo(near), `${name} ${t.toFixed(2)}`).toBeLessThan(0.08);
      expect(near.distanceTo(onAxe(bones, -SPAN)), `${name} ${t.toFixed(2)} 沿著柄滑動`).toBeLessThan(0.1);
    });
  });

  it('腳不會踩進地面', () => {
    for (const clip of Object.values(clips)) frames(clip, (bones, t) => { for (const foot of ['footL', 'footR']) expect(at(bones[foot]).y, `${clip.name} ${foot} ${t.toFixed(2)}`).toBeGreaterThan(0.075); });
  });

  it('除了劈進地面的重擊，斧刃不會插進地裡', () => {
    const chops = [attacks[3].id, heavy.id, 'leia_warcry', 'leia_anthem', 'stunned', 'hit_knockback'];
    for (const clip of Object.values(clips)) if (!chops.includes(clip.name)) frames(clip, (bones, t) => {
      for (const p of [[0, 0, 1.3], [0, -0.305, TIP], [0, 0.165, TIP]]) expect(bones.axe.localToWorld(new THREE.Vector3(...p)).y, `${clip.name} ${t.toFixed(2)}`).toBeGreaterThan(-0.02);
    });
  });

  it('斧頭不會在一格之內突然翻面', () => {
    for (const clip of Object.values(clips)) {
      let last;
      frames(clip, (bones, t) => { const q = bones.handR.getWorldQuaternion(new THREE.Quaternion()); if (last) expect(THREE.MathUtils.radToDeg(q.angleTo(last)), `${clip.name} ${t.toFixed(2)}`).toBeLessThan(60); last = q; });
    }
  });

  it('兩格之間的手臂也平順：前臂與手掌不會在半格裡翻面', () => {
    for (const clip of Object.values(clips)) {
      const last = {};
      frames(clip, (bones, t) => { for (const k of ['foreL', 'foreR', 'handL', 'handR']) { const q = bones[k].getWorldQuaternion(new THREE.Quaternion()); if (last[k]) expect(THREE.MathUtils.radToDeg(q.angleTo(last[k])), `${clip.name} ${k} ${t.toFixed(3)}`).toBeLessThan(clip.name === 'leia_anthem' ? 22 : 18); last[k] = q; } }, 1 / 240);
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
