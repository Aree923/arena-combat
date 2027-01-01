import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLIP_SPEED, createClips } from '../../src/animation/animationClips.js';
import { DORN_SHOULDER, createDornBlades, createDornClips } from '../../src/animation/dornClips.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { ribbon } from '../../src/effects/BladeSlash.js';
import { ART_SPECS } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';

const SCALE = ART_SPECS.dorn.scale;
const GAP = 0.16;
const character = new Character({ id: 'a', config: createCharacterConfig({ element: 'earth', weapon: 'greatsword', gender: 'male' }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const { attacks, heavy, dash } = character.weapon;
const strikes = [...attacks, heavy, dash];
const clips = Object.fromEntries(createDornClips(character, { ...CLIP_SPEED, scale: SCALE }).map((c) => [c.name, c]));
const old = Object.fromEntries(createClips([...strikes, ...character.skills.list], character.dodge).map((c) => [c.name, c]));
const each = (clip, run) => { for (let t = 0; t <= clip.duration; t += 1 / 60) run(t); };

/** 在多恩加寬肩膀的骨架上播放，讀出骨骼的位置與旋轉 */
function player(clip) {
  const { bones, root } = createSkeleton({ shoulder: DORN_SHOULDER });
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true;
  const seek = (t) => { mixer.setTime(Math.min(t, clip.duration - 1e-4)); root.updateMatrixWorld(true); };
  return {
    at: (t, name) => { seek(t); return bones[name].getWorldPosition(new THREE.Vector3()); },
    turn: (t, name) => { seek(t); return bones[name].getWorldQuaternion(new THREE.Quaternion()); },
  };
}

describe('多恩的專屬動作', () => {
  it('肩寬與模型設定一致', () => expect(ART_SPECS.dorn.shoulder).toBe(DORN_SHOULDER));

  it('每個動作的長度都與判定規則相同', () => {
    for (const def of [...strikes, ...character.skills.list]) expect(clips[def.id]?.duration, def.id).toBeCloseTo(def.windup + def.active + def.recovery, 5);
    for (const name of ['dodge', 'hit_flinch', 'hit_light', 'hit_heavy', 'hit_knockback', 'stunned', 'defeated']) expect(clips[name]?.duration, name).toBeCloseTo(old[name].duration, 5);
    for (const name of ['dodge_back', 'dodge_left', 'dodge_right']) expect(clips[name]?.duration, name).toBeCloseTo(character.dodge.duration, 5);
  });

  it('控制的骨骼與原本相同，所有數值都有效', () => {
    const names = (c) => c.tracks.map((t) => t.name).sort();
    for (const clip of Object.values(clips)) {
      expect(names(clip), clip.name).toEqual(names(old[clip.name] ?? old.dodge));
      for (const track of clip.tracks) expect(track.values.every(Number.isFinite), `${clip.name} ${track.name}`).toBe(true);
    }
  });

  it('橫斬在判定期間掃過的方向就是判定的扇形', () => {
    const path = createDornBlades(character.weapon, SCALE);
    for (const def of [attacks[0], heavy]) for (const u of [0, 0.33, 0.66, 1]) {
      const { blade } = path(def.id)(def.windup + u * def.active);
      const off = Math.atan2(blade.x, blade.z) - (u - 0.5) * def.arc;
      expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), `${def.id} ${u}`).toBeLessThan(0.26); // 15 度
    }
    expect(path('dorn_pillars')).toBeUndefined();
  });

  it('每一招的刀光形狀都是有效數值，包含沒有 range 的範圍攻擊', () => {
    const path = createDornBlades(character.weapon, SCALE);
    for (const def of strikes) expect(ribbon(def, path(def.id), [def.windup, def.active]).getAttribute('position').array.every(Number.isFinite), def.id).toBe(true);
  });

  it('待機、走路、每一招普攻與大招，左手的拳心都套在劍柄上', () => {
    const FIST = new THREE.Vector3(0, -0.045, 0); // 劍柄穿過拳心，不是手腕
    for (const name of ['idle', 'walk', 'dorn_colossus', ...strikes.map((d) => d.id)]) {
      const { at, turn } = player(clips[name]);
      let worst = 0;
      each(clips[name], (t) => {
        const fist = (s) => at(t, `hand${s}`).add(FIST.clone().applyQuaternion(turn(t, `hand${s}`)));
        const hilt = new THREE.Vector3(0, 0, 1).applyQuaternion(turn(t, 'handR'));
        const gap = fist('L').sub(fist('R'));
        const along = gap.dot(hilt);
        worst = Math.max(worst, gap.addScaledVector(hilt, -along).length());
        expect(Math.abs(-along - GAP), `${name} 兩手間距 ${t.toFixed(2)}`).toBeLessThan(0.05);
      });
      expect(worst, name).toBeLessThan(0.02);
    }
  });

  it('大招插劍之後站得穩：身體只往下沉、不彈回來，雙腳與劍都不移動', () => {
    const { windup, active } = character.skills.list.find((s) => s.id === 'dorn_colossus');
    const { at } = player(clips.dorn_colossus);
    let last = Infinity;
    const feet = ['footL', 'footR'].map((n) => at(windup, n));
    for (let t = windup; t <= windup + active; t += 1 / 60) {
      const { y } = at(t, 'hips');
      expect(y, `臀部 ${t.toFixed(2)}`).toBeLessThan(last + 0.002);
      last = y;
      ['footL', 'footR'].forEach((n, i) => expect(at(t, n).distanceTo(feet[i]), `${n} ${t.toFixed(2)}`).toBeLessThan(0.01));
    }
  });

  it('走與跑著地時腳不滑', () => {
    for (const [name, times] of [['run', [0.03, 0.05, 0.07]], ['walk', [0.06, 0.12, 0.18]]]) {
      const { at } = player(clips[name]);
      const speed = CLIP_SPEED[name] / SCALE;
      for (const t of times) expect(Math.abs((at(t, 'footL').z - at(t + 0.017, 'footL').z) / 0.017 / speed - 1), `${name} ${t}`).toBeLessThan(0.25);
    }
  });

  it('大劍很重：普攻的雙腳有一隻始終踩在地上，腳也不會踩進地面', () => {
    for (const clip of Object.values(clips)) {
      const { at } = player(clip);
      each(clip, (t) => {
        const feet = ['footL', 'footR'].map((n) => at(t, n).y);
        if (clip.name !== 'defeated') expect(Math.min(...feet), `${clip.name} ${t.toFixed(2)}`).toBeGreaterThan(0.075);
        if (strikes.some((d) => d.id === clip.name)) expect(Math.min(...feet), `${clip.name} ${t.toFixed(2)}`).toBeLessThan(0.16);
      });
    }
  });

  it('跑步、向前閃避與突進時，劍始終在身體前面', () => {
    const path = createDornBlades(character.weapon, SCALE);
    expect(path('dorn_1')(0).blade.z).toBeGreaterThan(0.8); // 對照：備戰時劍尖朝前
    for (const name of ['run', 'dodge', 'dorn_charge']) {
      const { at, turn } = player(clips[name]);
      const still = player(clips.idle);
      const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(still.turn(0, 'handR').clone().invert()); // 備戰時朝前的方向，換成手的座標
      each(clips[name], (t) => {
        expect(axis.clone().applyQuaternion(turn(t, 'handR')).z, `${name} ${t.toFixed(2)}`).toBeGreaterThan(0.5);
        expect(at(t, 'handR').z - at(t, 'hips').z, `${name} 手 ${t.toFixed(2)}`).toBeGreaterThan(0);
      });
    }
  });

  it('劍與左手肘不會在一格之內突然跑掉', () => {
    for (const clip of Object.values(clips)) {
      const { at, turn } = player(clip);
      let last = null;
      each(clip, (t) => {
        const q = turn(t, 'handR');
        const [a, b, c] = ['armL', 'foreL', 'handL'].map((n) => at(t, n));
        const bend = THREE.MathUtils.radToDeg(b.clone().sub(a).angleTo(c.clone().sub(b)));
        if (last) {
          expect(THREE.MathUtils.radToDeg(q.angleTo(last.q)), `${clip.name} 劍 ${t.toFixed(2)}`).toBeLessThan(75);
          expect(Math.abs(bend - last.bend), `${clip.name} 左手肘 ${t.toFixed(2)}`).toBeLessThan(24);
        }
        last = { q, bend };
      });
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
