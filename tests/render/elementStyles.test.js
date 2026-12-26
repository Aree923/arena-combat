import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SOUNDS } from '../../src/audio/soundDefinitions.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { ElementEmitter } from '../../src/effects/ElementEmitter.js';
import { IMPACT_FRAGMENT, SLASH_FRAGMENT, WAVE_FRAGMENT, ZONE_FRAGMENT } from '../../src/effects/elementShaders.js';
import { ELEMENT_STYLES, MODE } from '../../src/effects/elementStyles.js';
import { ParticlePool } from '../../src/effects/ParticleEffects.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';

const IDS = ['fire', 'wind', 'thunder', 'water', 'earth', 'physical'];
const styles = IDS.map((id) => ELEMENT_STYLES[id]);
/** 只比運動與形狀，不看顏色：這些數值完全相同就代表只是換色 */
const signature = ({ ambient, burst }) => [ambient, burst].map(({ shape, gravity = 0, turn = 0, sway = 0, jitter = 0, bounce = 0, orbit = false, drag, aspect = 0 }) => JSON.stringify({ shape, gravity: Math.sign(gravity), turn: !!turn, sway: !!sway, jitter: !!jitter, bounce: !!bounce, orbit, drag, aspect }));

describe('技能美術規範：六種元素不能只靠顏色區分', () => {
  it('粒子形狀六種都不同，運動方式也都不同', () => {
    for (const part of ['ambient', 'burst']) expect(new Set(styles.map((s) => s[part].shape)).size).toBe(6);
    expect(new Set(styles.map((s) => signature(s).join())).size).toBe(6);
  });
  it.each([['拖尾', SLASH_FRAGMENT], ['命中與落點', IMPACT_FRAGMENT], ['持續區域', ZONE_FRAGMENT], ['飛行攻擊', WAVE_FRAGMENT]])('%s：每種元素各有自己的一段圖形', (_, code) => {
    const branches = code.split(/if\(mode<|else if\(mode<|else \{ \/\/ /).slice(1).map((b) => b.replace(/\s+/g, ''));
    for (const limit of ['1.5', '2.5', '3.5', '4.5', '5.5']) expect(code).toContain(`mode<${limit}`);
    expect(new Set(branches).size).toBe(branches.length);
    expect(new Set(Object.values(MODE)).size).toBe(7);
  });
  it('音效：命中、持續、起手、落點，六種元素各自不同', () => {
    for (const kind of ['hit', 'sustain', 'cast', 'impact']) {
      const recipes = IDS.map((id) => SOUNDS[`${id}_${kind}`]);
      expect(recipes.every((r) => r?.length > 0), kind).toBe(true);
      expect(new Set(recipes.map((r) => JSON.stringify(r))).size, kind).toBe(6);
    }
  });
  it('72 名角色的 216 個技能都有起手與收招', () => {
    const skills = Object.values(CHARACTER_DATABASE).flatMap((c) => ['skill1', 'skill2', 'ultimate'].map((slot) => SKILLS[c.skills[slot]]));
    expect(skills).toHaveLength(216);
    for (const s of skills) {
      expect(s.windup, `${s.name} 起手`).toBeGreaterThanOrEqual(0.1);
      expect(s.recovery, `${s.name} 收招`).toBeGreaterThanOrEqual(0.1);
    }
  });
});

describe('粒子的運動', () => {
  /** 噴一次，記錄每幀的位置平均與數量 */
  const play = (element, method = 'burst', frames = 90) => {
    const pool = new ParticlePool(new THREE.Scene());
    const emitter = new ElementEmitter(pool);
    const owner = { config: { element, appearance: { glow: 0xff0000, light: 0xffffff } } };
    if (method === 'burst') emitter.burst(owner, { x: 0, y: 1, z: 0 }, 60);
    else emitter.ambient(owner, { x: 0, y: 0, z: 0 }, 2, 120);
    const log = [];
    for (let i = 0; i < frames; i++) {
      pool.update(1 / 60);
      const n = pool.active;
      let [y, r, low] = [0, 0, Infinity];
      for (let k = 0; k < n; k++) { y += pool.offset.getY(k); r += Math.hypot(pool.offset.getX(k), pool.offset.getZ(k)); low = Math.min(low, pool.offset.getY(k)); }
      log.push({ n, y: y / n, r: r / n, low });
    }
    pool.dispose();
    return log;
  };
  it('火往上竄、水與土先拋起再落下、土不會掉到地面以下、雷留在原地', () => {
    const fire = play('fire', 'ambient');
    expect(fire[20].y).toBeGreaterThan(fire[0].y + 0.3);
    for (const id of ['water', 'earth']) {
      const log = play(id).filter((l) => l.n > 5);
      const top = Math.max(...log.map((l) => l.y));
      expect(log.at(-1).y, id).toBeLessThan(top - 0.2);
    }
    expect(Math.min(...play('earth').filter((l) => l.n > 0).map((l) => l.low))).toBeGreaterThan(0);
    const thunder = play('thunder', 'ambient');
    expect(Math.abs(thunder[2].y - thunder[0].y)).toBeLessThan(0.15);
  });
  it('所有特效都會在 1.2 秒內完全消散，不殘留', () => {
    for (const id of IDS) for (const how of ['burst', 'ambient']) expect(play(id, how)[72].n, `${id} ${how}`).toBe(0);
  });
  it('粒子總數有上限：連續大量噴發也不會超過 1024', () => {
    const pool = new ParticlePool(new THREE.Scene());
    const emitter = new ElementEmitter(pool);
    const owner = { config: { element: 'earth', appearance: { glow: 1, light: 2 } } };
    for (let i = 0; i < 60; i++) { emitter.burst(owner, { x: 0, y: 1, z: 0 }, 80); pool.update(1 / 60); }
    expect(pool.active).toBeLessThanOrEqual(1024);
    pool.dispose();
  });
});
