import { describe, expect, it } from 'vitest';
import { meleeArcHits } from '../../src/combat/HitDetection.js';

const origin = { x: 0, y: 0, z: 0 };
const attack = { range: 2, arc: Math.PI / 2, height: 1.9 };
const body = { radius: 0.4, height: 1.7 };
const hits = (x, z, y = 0, yaw = 0) => meleeArcHits(origin, yaw, attack, { x, y, z }, body);

describe('近戰扇形判定', () => {
  it('正前方範圍內命中', () => expect(hits(0, 1.8)).toBe(true));
  it('超出距離不命中', () => expect(hits(0, 2.5)).toBe(false));
  it('膠囊邊緣碰到範圍即命中', () => expect(hits(0, 2.39)).toBe(true));
  it('背後不命中，即使距離很近', () => expect(hits(0, -1)).toBe(false));
  it('側面 90 度不命中', () => expect(hits(1.8, 0)).toBe(false));
  it('轉向後可命中側面', () => expect(hits(1.8, 0, 0, Math.PI / 2)).toBe(true));
  it('目標高於判定範圍時不命中', () => expect(hits(0, 1, 2)).toBe(false));
  it('刀鋒由右向左，掃到目標時才命中', () => {
    const at = (x, z, sweep) => meleeArcHits(origin, 0, attack, { x, y: 0, z }, body, sweep);
    expect(at(0, 1.9, 0.1)).toBe(false);
    expect(at(0, 1.9, 0.5)).toBe(true);
    expect(at(-1.2, 1.4, 0.1)).toBe(true); // 右側（-X）先被掃到
    expect(at(1.2, 1.4, 0.5)).toBe(false);
    expect(at(1.2, 1.4, 1)).toBe(true);
  });
  it('朝向跨越 ±PI 時角度計算正確', () => expect(hits(0.1, -1.5, 0, Math.PI)).toBe(true));
});
