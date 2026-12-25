import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ClothFlow, FLOW } from '../../src/animation/ClothFlow.js';
import { allChoices, createCharacterConfig } from '../../src/characters/characterFactory.js';
import { facePalette } from '../../src/face/faceMesh.js';
import { createCharacterModel } from '../../src/models/characterModel.js';
import { TOON_RAMPS, createToonRamp } from '../../src/models/toonMaterials.js';

describe('賽璐璐明暗', () => {
  it.each(Object.keys(TOON_RAMPS))('%s 漸層正好三階、不內插，且由暗到亮', (name) => {
    const texture = createToonRamp(TOON_RAMPS[name]);
    const { data } = texture.image;
    const colors = [];
    for (let i = 0; i < data.length; i += 4) { const key = data.slice(i, i + 3).join(); if (colors.at(-1) !== key) colors.push(key); }
    expect(colors).toEqual(TOON_RAMPS[name].map(([, rgb]) => rgb.join()));
    expect(texture.isDataTexture).toBe(true);
    expect([texture.minFilter, texture.magFilter]).toEqual([THREE.NearestFilter, THREE.NearestFilter]);
    const light = TOON_RAMPS[name].map(([, rgb]) => rgb[0] + rgb[1] + rgb[2]);
    expect(light[0] < light[1] && light[1] < light[2]).toBe(true);
  });
  it('72 名角色的皮膚、頭髮、服裝與武器全部使用 MeshToonMaterial，臉與身體不接收陰影', () => {
    for (const choice of allChoices()) {
      const { appearance, weapon } = createCharacterConfig(choice);
      const model = createCharacterModel(appearance, typeof weapon === 'string' ? weapon : choice.weapon);
      let toon = 0;
      model.group.traverse((o) => {
        if (!o.isMesh) return;
        expect(o.receiveShadow).toBe(false);
        if (o.material.isMeshToonMaterial) { toon += 1; expect(o.material.gradientMap.isDataTexture).toBe(true); }
        else expect(o.material.isMeshBasicMaterial && o.material.side === THREE.BackSide, '其餘只能是描邊外殼').toBe(true);
      });
      expect(toon).toBeGreaterThanOrEqual(3);
      model.dispose();
    }
  });
  it('瞳孔高光在最暗的一階仍是純白', () => {
    const { shine } = facePalette({ skin: 0xffe0cc, eyes: '#2fa58c', hair: 0x9fe6d6, hairDark: 0x5db5a4 });
    const darkest = Math.min(...TOON_RAMPS.face[0][1]) / 255;
    expect(shine[0].r * darkest).toBeGreaterThan(1);
  });
});

describe('衣襬與飄帶', () => {
  const settle = (motion, seconds = 3, dt = 1 / 60) => { const f = new ClothFlow(); for (let t = 0; t < seconds; t += dt) f.update(dt, motion); return f; };
  const total = (f, link) => Array.from({ length: link + 1 }, (_, i) => f.bend(i).x).reduce((a, b) => a + b);
  /** 一段時間內某一節的平均角度與擺動幅度 */
  const observe = (along, link) => {
    const f = settle({ along });
    const list = Array.from({ length: 240 }, () => { f.update(1 / 60, { along }); return total(f, link); });
    return { mean: list.reduce((a, b) => a + b) / list.length, swing: Math.max(...list) - Math.min(...list), list };
  };
  it('移動越快，往後揚起越高、波浪越大', () => {
    const [still, walk, run] = [0, 2.6, 5.2].map((v) => observe(v, 2));
    expect(still.mean).toBeCloseTo(0, 1);
    expect(walk.mean).toBeGreaterThan(still.mean + 0.2);
    expect(run.mean).toBeGreaterThan(walk.mean + 0.2);
    expect(walk.swing).toBeGreaterThan(still.swing * 2);
    expect(run.swing).toBeGreaterThan(walk.swing * 1.3);
  });
  it('起跑時後面的骨節較晚揚起，停下後會回到垂下', () => {
    const f = settle({ along: 0 });
    const reach = [null, null, null];
    for (let i = 0; i < 90; i++) { f.update(1 / 60, { along: 5.2 }); reach.forEach((v, k) => { if (v === null && total(f, k) > 0.3) reach[k] = i; }); }
    expect(reach[0] < reach[1] && reach[1] < reach[2]).toBe(true);
    for (let i = 0; i < 180; i++) f.update(1 / 60, { along: 0 });
    expect(Math.abs(total(f, 2))).toBeLessThan(0.1);
  });
  it('後退時不會穿進腿部；任何速度都不會翻到水平以上', () => {
    for (const along of [-14, -5, 0, 5, 14]) for (const v of observe(along, 2).list) {
      expect(v).toBeGreaterThanOrEqual(FLOW.minLift - 1e-6);
      expect(v).toBeLessThan(Math.PI / 2);
    }
  });
  it('結果與畫面更新率無關', () => {
    const [a, b] = [settle({ along: 5.2 }, 2, 1 / 30), settle({ along: 5.2 }, 2, 1 / 120)];
    expect(Math.abs(total(a, 0) - total(b, 0))).toBeLessThan(0.12);
  });
});
