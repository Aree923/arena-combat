import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLIP_SPEED, createClips } from '../../src/animation/animationClips.js';
import { BRACE, fromBow } from '../../src/animation/bowBones.js';
import { createElsaClips } from '../../src/animation/elsaClips.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { ELSA_ART } from '../../src/models/artSpecs.js';
import { encased } from '../../src/animation/elsaActs.js';
import { STONES } from '../../src/models/designs/elsaBones.js';
import { createSkeleton } from '../../src/models/skeleton.js';

const character = new Character({ id: 'a', config: createCharacterConfig({ element: 'water', weapon: 'bow', gender: 'female' }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const { attacks, heavy, dash } = character.weapon;
const clips = Object.fromEntries(createElsaClips(character, { ...CLIP_SPEED, scale: ELSA_ART.scale }).map((c) => [c.name, c]));
const old = Object.fromEntries(createClips([...attacks, heavy, dash, ...character.skills.list], character.dodge).map((c) => [c.name, c]));
const whole = (def) => def.windup + def.active + def.recovery;
const moves = [...attacks, heavy, dash, ...character.skills.list];
const shots = moves.filter((d) => !['elsa_e', 'elsa_u'].includes(d.id)); // 水鏡牆不放箭；大招只放一箭，另外檢查

/** 在真正的骨架上播放到指定時間 */
function play(clip) {
  const { bones, root } = createSkeleton({ extra: ELSA_ART.bones });
  const group = new THREE.Group().add(root);
  const mixer = new THREE.AnimationMixer(group);
  mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true;
  return (t) => { mixer.setTime(Math.min(t, clip.duration - 1e-4)); group.updateMatrixWorld(true); return bones; };
}
function frames(clip, visit) { const at = play(clip); for (let t = 0; t <= clip.duration; t += 1 / 60) visit(at(t), t); }
const pos = (bone) => bone.getWorldPosition(new THREE.Vector3());
const drawn = (bones) => bones.nock.position.distanceTo(fromBow(0, BRACE, 0));

describe('艾莎的專屬動作', () => {
  it('每個動作都換成專屬的，而且長度與原本完全相同', () => {
    const loops = ['idle', 'walk', 'run'];
    for (const name of Object.keys(old)) expect(clips[name], name).toBeDefined();
    for (const name of Object.keys(old).filter((n) => !loops.includes(n) && !moves.some((d) => d.id === n))) expect(clips[name].duration, name).toBeCloseTo(old[name].duration, 5);
    for (const def of moves) expect(clips[def.id].duration, def.id).toBeCloseTo(whole(def), 5);
    for (const name of ['dodge', 'dodge_back', 'dodge_left', 'dodge_right']) expect(clips[name].duration, name).toBeCloseTo(character.dodge.duration, 5);
  });

  it('所有動作控制同一組骨骼，數值都有效', () => {
    const names = (c) => c.tracks.map((t) => t.name).sort();
    for (const clip of Object.values(clips)) {
      expect(names(clip)).toEqual([...names(old.idle), 'nock.position', 'shaft.scale', 'shaft.quaternion', 'limbU.quaternion', 'limbD.quaternion', ...STONES.flatMap(({ name: b }) => ['position', 'quaternion', 'scale'].map((k) => `${b}.${k}`))].sort());
      for (const track of clip.tracks) expect(track.values.every(Number.isFinite), `${clip.name} ${track.name}`).toBe(true);
    }
  });

  it('判定產生箭之前弦拉滿、箭在弦上；箭飛出去之後弦彈回、手上沒有箭', () => {
    for (const def of shots) {
      const at = play(clips[def.id]);
      let bones = at(def.windup - 0.01);
      expect(drawn(bones), `${def.id} 拉開`).toBeGreaterThan(0.18);
      expect(bones.shaft.scale.x, `${def.id} 箭`).toBeGreaterThan(0.9);
      bones = at(def.windup + 0.027);
      expect(drawn(bones), `${def.id} 彈回`).toBeLessThan(0.02);
      expect(bones.shaft.scale.x, `${def.id} 離弦`).toBeLessThan(0.1);
    }
  });

  it('拉弓時右手一直扣在弦上，箭朝正前方', () => {
    const hook = new THREE.Vector3(0.012, -0.068, 0.008);
    for (const def of shots) {
      const bones = play(clips[def.id])(def.windup - 0.01);
      expect(pos(bones.nock).distanceTo(bones.handR.localToWorld(hook.clone())), def.id).toBeLessThan(0.02);
      const aim = bones.handL.localToWorld(fromBow(0, 0, 0)).sub(pos(bones.nock)).normalize();
      expect(Math.hypot(aim.x, aim.y), def.id).toBeLessThan(0.2);
    }
  });

  it('弓不重：待機、走路、跑步都站直，不會微蹲', () => {
    for (const name of ['idle', 'walk', 'run']) {
      let sum = 0, n = 0;
      frames(clips[name], (bones) => { sum += 0.9 - pos(bones.hips).y; n += 1; });
      expect(sum / n, name).toBeLessThan(0.045);
    }
  });

  it('大招：馬上進到冰裡而且完全不動，從頭到尾不拉弓；破冰時兩臂張開，水晶石結束時回到原位', () => {
    const def = character.skills.list.find((d) => d.id === 'elsa_u');
    const { to } = encased(def);
    const at = play(clips.elsa_u);
    const still = { hand: pos(at(0.3).handL), head: pos(at(0.3).head) };
    for (let t = 0.3; t < to - 0.12; t += 0.1) { const b = at(t); expect(pos(b.handL).distanceTo(still.hand), `${t}`).toBeLessThan(0.005); expect(pos(b.head).distanceTo(still.head), `${t}`).toBeLessThan(0.005); }
    for (let t = 0; t < clips.elsa_u.duration; t += 0.05) expect(at(t).shaft.scale.x).toBeLessThan(0.1);
    const width = (b) => pos(b.handL).distanceTo(pos(b.handR));
    expect(width(at(1))).toBeLessThan(0.45);
    expect(width(at(to + 0.12))).toBeGreaterThan(0.85);
    expect(at(def.windup + 0.5).stoneL1.scale.x).toBeLessThan(0.01);
    expect(at(clips.elsa_u.duration).stoneL1.scale.x).toBeGreaterThan(0.95);
  });

  it('六塊水晶石平常就在原本的位置，左右各三塊；任何動作都不會鑽進地面', () => {
    const bones = play(clips.idle)(0);
    for (const { name, at } of STONES) expect(pos(bones[name]).distanceTo(new THREE.Vector3(...at)), name).toBeLessThan(0.03);
    for (const clip of Object.values(clips)) frames(clip, (b, t) => { for (const { name } of STONES) expect(pos(b[name]).y, `${clip.name} ${name} ${t.toFixed(2)}`).toBeGreaterThan(0.07); });
  });

  it('腳不會踩進地面', () => {
    for (const clip of Object.values(clips)) frames(clip, (bones, t) => { for (const foot of ['footL', 'footR']) expect(pos(bones[foot]).y, `${clip.name} ${foot} ${t.toFixed(2)}`).toBeGreaterThan(0.075); });
  });

  it('雙手都不會在一格之內突然翻面', () => {
    for (const clip of Object.values(clips)) {
      const last = {};
      frames(clip, (bones, t) => { for (const hand of ['handL', 'handR']) { const q = bones[hand].getWorldQuaternion(new THREE.Quaternion()); if (last[hand]) expect(THREE.MathUtils.radToDeg(q.angleTo(last[hand])), `${clip.name} ${hand} ${t.toFixed(2)}`).toBeLessThan(75); last[hand] = q; } });
    }
  });

  it('每個動作結束時都回到同一個備戰姿勢', () => {
    const first = play(clips.idle)(0);
    for (const clip of Object.values(clips).filter((c) => !['idle', 'walk', 'run', 'defeated'].includes(c.name))) {
      const end = play(clip)(clip.duration);
      for (const k of ['handL', 'handR', 'footL', 'footR', 'head']) expect(pos(end[k]).distanceTo(pos(first[k])), `${clip.name} ${k}`).toBeLessThan(0.05);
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
