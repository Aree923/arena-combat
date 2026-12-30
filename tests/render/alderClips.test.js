import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Settle } from '../../src/animation/Settle.js';
import { CLIP_SPEED, createClips } from '../../src/animation/animationClips.js';
import { createAlderClips, createBladePath } from '../../src/animation/alderClips.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { createSkeleton } from '../../src/models/skeleton.js';
import { artModelFor } from '../../src/models/artRegistry.js';
import { sceneLook } from '../../src/scene/lookRegistry.js';
import { SWING } from '../../src/weapons/weaponDefinitions.js';

const SCALE = 1.09;
const character = new Character({ id: 'a', config: createCharacterConfig({ element: 'fire', weapon: 'sword', gender: 'male' }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const { attacks, heavy, dash } = character.weapon;
const clips = Object.fromEntries(createAlderClips(character, { ...CLIP_SPEED, scale: SCALE }).map((c) => [c.name, c]));
const old = Object.fromEntries(createClips([...attacks, heavy, dash, ...character.skills.list], character.dodge).map((c) => [c.name, c]));

/** 在真正的骨架上播放到時間 t，讀出骨骼的世界座標 */
function player(clip) {
  const { bones, root } = createSkeleton();
  const group = new THREE.Group().add(root);
  const mixer = new THREE.AnimationMixer(group);
  mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true;
  return (t, name) => { mixer.setTime(Math.min(t, clip.duration)); group.updateMatrixWorld(true); return bones[name].getWorldPosition(new THREE.Vector3()); };
}

describe('阿爾的專屬動作', () => {
  it('平常不啟用：沒有登記時，模型與場景都維持原本的', () => {
    expect(artModelFor({ design: 'alder' })).toBeNull();
    expect(sceneLook()).toBeNull();
  });

  it('每一招的長度與原本完全相同，取代時不影響時間', () => {
    for (const def of [...attacks, heavy, dash]) {
      expect(clips[def.id].duration).toBeCloseTo(old[def.id].duration, 5);
      expect(clips[def.id].duration).toBeCloseTo(def.windup + def.active + def.recovery, 5);
    }
  });

  it('閃避、受擊、倒下與技能也都換成專屬動作，時間與規則相同', () => {
    for (const name of ['dodge', 'hit_flinch', 'hit_light', 'hit_heavy', 'hit_knockback', 'stunned', 'defeated']) expect(clips[name]?.duration, name).toBeCloseTo(old[name].duration, 5);
    for (const def of character.skills.list) expect(clips[def.id]?.duration, def.id).toBeCloseTo(def.windup + def.active + def.recovery, 5);
  });

  it('控制的骨骼與原本相同，混合時不會有骨骼留在舊姿勢', () => {
    const names = (c) => c.tracks.map((t) => t.name).sort();
    for (const name of Object.keys(clips)) expect(names(clips[name])).toEqual(names(old[name] ?? old.dodge)); // 分方向的閃避原本沒有
  });

  it('所有數值都有效', () => {
    for (const clip of Object.values(clips)) for (const track of clip.tracks) expect(track.values.every(Number.isFinite), `${clip.name} ${track.name}`).toBe(true);
  });

  it('判定期間劍掃過的方向就是判定的扇形', () => {
    const path = createBladePath(character.weapon, SCALE);
    for (const def of attacks.filter((d) => [SWING.RIGHT_TO_LEFT, SWING.LEFT_TO_RIGHT].includes(d.swing ?? SWING.RIGHT_TO_LEFT))) {
      const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
      for (const u of [0, 0.33, 0.66, 1]) {
        const { blade } = path(def.id)(def.windup + u * def.active);
        const goal = (u - 0.5) * def.arc * way;
        const off = Math.atan2(blade.x, blade.z) - goal;
        expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), `${def.id} ${u}`).toBeLessThan(0.26); // 15 度
      }
    }
    expect(path('ember_edge')).toBeUndefined();
    expect(createBladePath(character.weapon, SCALE, character.skills.list)('ember_rush')).toBeDefined();
  });

  it('跑步著地時腳不滑：腳往後的速度等於前進速度', () => {
    const at = player(clips.run);
    const speed = CLIP_SPEED.run / SCALE;
    for (const t of [0.03, 0.05, 0.07]) expect((at(t, 'footL').z - at(t + 0.017, 'footL').z) / 0.017).toBeGreaterThan(speed * 0.75);
    for (const t of [0.03, 0.05, 0.07]) expect((at(t, 'footL').z - at(t + 0.017, 'footL').z) / 0.017).toBeLessThan(speed * 1.25);
  });

  it('腳不會踩進地面', () => {
    for (const clip of Object.values(clips)) {
      const at = player(clip);
      for (let i = 0; i <= 24; i++) for (const foot of ['footL', 'footR']) expect(at((i / 24) * clip.duration, foot).y, `${clip.name} ${foot} ${i}`).toBeGreaterThan(0.075);
    }
  });

  it('打到人的那一刻右手伸直、左手不折成直角', () => {
    const bend = (at, t, side) => { const [a, b, c] = ['arm', 'fore', 'hand'].map((n) => at(t, `${n}${side}`)); return THREE.MathUtils.radToDeg(b.clone().sub(a).angleTo(c.clone().sub(b))); };
    for (const def of [...attacks, heavy, dash]) {
      const at = player(clips[def.id]);
      const end = def.windup + def.active;
      expect(bend(at, end, 'R'), `${def.id} 右手肘`).toBeLessThan(45);
      expect(bend(at, end + 0.05, 'L'), `${def.id} 左手肘`).toBeLessThan(65);
    }
  });

  it('雙手下劈時左手真的握在劍柄上', () => {
    for (const def of [attacks[4], heavy]) {
      const at = player(clips[def.id]);
      const path = createBladePath(character.weapon, 1)(def.id);
      for (const t of [def.windup * 0.82, def.windup, def.windup + def.active * 0.8]) {
        const { grip, blade } = path(t);
        expect(at(t, 'handL').distanceTo(grip.addScaledVector(blade, -0.105)), `${def.id} ${t}`).toBeLessThan(0.06);
      }
    }
  });

  it('左手肘的角度變化平順，不會突然折起', () => {
    for (const clip of Object.values(clips)) {
      const at = player(clip);
      let last = null;
      for (let t = 0; t <= clip.duration; t += 1 / 60) {
        const [a, b, c] = ['armL', 'foreL', 'handL'].map((n) => at(t, n));
        const bend = THREE.MathUtils.radToDeg(b.clone().sub(a).angleTo(c.clone().sub(b)));
        if (last !== null) expect(Math.abs(bend - last), `${clip.name} ${t.toFixed(2)}`).toBeLessThan(24);
        last = bend;
      }
    }
  });

  it('四個方向的閃避長度都與原本相同', () => {
    for (const name of ['dodge', 'dodge_back', 'dodge_left', 'dodge_right']) expect(clips[name]?.duration, name).toBeCloseTo(character.dodge.duration, 5);
  });

  it('劍不會在一格之內突然跑掉或翻面', () => {
    for (const clip of Object.values(clips)) {
      const { bones, root } = createSkeleton();
      const mixer = new THREE.AnimationMixer(root);
      mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true;
      let last = null;
      for (let t = 0; t <= clip.duration; t += 1 / 60) {
        mixer.setTime(Math.min(t, clip.duration - 1e-4));
        root.updateMatrixWorld(true);
        const q = bones.handR.getWorldQuaternion(new THREE.Quaternion());
        if (last) expect(THREE.MathUtils.radToDeg(q.angleTo(last)), `${clip.name} ${t.toFixed(2)}`).toBeLessThan(75);
        last = q;
      }
    }
  });

  it('切換動作時從原本的姿勢出發，時間到就完全是新動作', () => {
    const bone = new THREE.Bone();
    const settle = new Settle([bone]);
    const target = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 2.6);
    let last = bone.quaternion.clone();
    let most = 0;
    for (let i = 0; i < 12; i++) {
      bone.quaternion.copy(target);
      settle.update(1 / 60, i === 0 ? 0.12 : 0);
      most = Math.max(most, bone.quaternion.angleTo(last));
      last = bone.quaternion.clone();
    }
    expect(last.angleTo(target)).toBeLessThan(1e-3);
    expect(most).toBeLessThan(1); // 149 度的差距，任何一格都不超過 57 度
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
