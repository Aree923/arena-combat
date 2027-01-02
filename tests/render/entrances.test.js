import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createClips } from '../../src/animation/animationClips.js';
import { createEntrance } from '../../src/animation/entrances.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { Character } from '../../src/entities/Character.js';
import { ART_SPECS } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';

const make = (element, weapon, gender) => new Character({ id: 'a', config: createCharacterConfig({ element, weapon, gender }), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
const CASES = [
  ...['sword', 'greatsword', 'axe', 'daggers', 'bow', 'pistol'].map((w) => [w, undefined, make('earth', w, 'female')]),
  ['sword', 'alder', make('fire', 'sword', 'male')], ['daggers', 'lise', make('wind', 'daggers', 'female')], ['bow', 'ethan', make('thunder', 'bow', 'male')], ['pistol', 'amy', make('water', 'pistol', 'female')],
  ['greatsword', 'dorn', make('earth', 'greatsword', 'male')], ['axe', 'leia', make('physical', 'axe', 'female')], ['bow', 'phil', make('fire', 'bow', 'female')], ['bow', 'elsa', make('water', 'bow', 'female')], ['greatsword', 'nata', make('water', 'greatsword', 'female')], ['sword', 'kyle', make('wind', 'sword', 'male')], ['sword', 'alice', make('physical', 'sword', 'female')],
];

describe.each(CASES)('登場演出 %s %s', (weapon, design, character) => {
  const spec = ART_SPECS[design];
  const entrance = createEntrance(weapon, design);
  const all = spec ? spec.createClips(character, { walk: 2.6, run: 5.2, scale: spec.scale }) : createClips([], character.dodge);
  const idle = all.find((c) => c.name === 'idle');

  it('長度適中、數值有效，控制的骨骼與待機相同', () => {
    expect(entrance.duration).toBeGreaterThan(1.2);
    expect(entrance.duration).toBeLessThanOrEqual(2);
    expect(entrance.clip.tracks.map((t) => t.name).sort()).toEqual(idle.tracks.map((t) => t.name).sort());
    for (const t of entrance.clip.tracks) expect(t.values.every(Number.isFinite), t.name).toBe(true);
    for (const [at] of entrance.cues) expect(at).toBeLessThan(entrance.duration);
    expect(entrance.offset(entrance.duration)).toEqual([0, 0, 0]);
  });

  it('腳不會穿進地面，最後停在待機姿勢', () => {
    const play = (clip, times, visit) => {
      const { bones, root } = createSkeleton({ extra: spec?.bones, shoulder: spec?.shoulder });
      const group = new THREE.Group().add(root);
      const mixer = new THREE.AnimationMixer(group);
      mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true;
      for (const t of times) { mixer.setTime(t); group.updateMatrixWorld(true); visit(bones, t); }
    };
    const v = new THREE.Vector3();
    const where = (bones) => Object.fromEntries(['handL', 'handR', 'footL', 'footR', 'head'].map((n) => [n, bones[n].getWorldPosition(v).clone()]));
    let rest, last, low = 1;
    play(idle, [0], (bones) => { rest = where(bones); });
    const floor = Math.min(rest.footL.y, rest.footR.y);
    play(entrance.clip, Array.from({ length: Math.floor(entrance.duration * 60) + 1 }, (_, i) => Math.min(i / 60, entrance.duration - 1e-4)), (bones, t) => {
      last = where(bones);
      low = Math.min(low, Math.min(last.footL.y, last.footR.y) + entrance.offset(t)[1]);
    });
    expect(low).toBeGreaterThan(floor - 0.06);
    for (const name of Object.keys(rest)) expect(last[name].distanceTo(rest[name]), name).toBeLessThan(0.04);
  });
});
