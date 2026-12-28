import { wholeHp } from '../../src/ui/hud/meter.js';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { createLockOn } from '../../src/core/BattleSession.js';
import { edgePoint, layoutPlates, toScreen } from '../../src/ui/hud/plateLayout.js';
import { PICTOGRAMS } from '../../src/ui/hud/pictograms.js';
import { SKILL_ICONS, iconMarkup } from '../../src/ui/hud/skillIcons.js';

const ids = Object.keys(CHARACTER_DATABASE);
const config = (id) => { const [element, weapon] = id.split('_'); return { id, element, weapon }; };

describe('技能圖標', () => {
  it('72 名角色各有一列，用到的符號都存在', () => {
    expect(Object.keys(SKILL_ICONS).sort()).toEqual([...ids].sort());
    for (const id of ids) for (const { name } of Object.values(SKILL_ICONS[id])) expect(PICTOGRAMS, `${id} ${name}`).toHaveProperty(name);
  });
  it('72 × 5 個圖標全部不同，而且沒有畫壞的數值', () => {
    const all = ids.flatMap((id) => ['attack', 'dodge', 'skill1', 'skill2', 'ultimate'].map((a) => iconMarkup(config(id), a)));
    expect(all).toHaveLength(360);
    expect(new Set(all).size).toBe(360);
    for (const svg of all) expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  });
  it('同元素 36 招即使不看數量也幾乎不共用符號：同名符號最多三次', () => {
    for (const element of ['fire', 'wind', 'thunder', 'water', 'earth', 'physical']) {
      const count = {};
      for (const id of ids.filter((i) => i.startsWith(element))) for (const { name } of Object.values(SKILL_ICONS[id])) count[name] = (count[name] ?? 0) + 1;
      expect(Math.max(...Object.values(count)), element).toBeLessThanOrEqual(3);
    }
  });
});

const BOUNDS = { l: 8, t: 8, r: 1272, b: 660 };
const box = ({ x, y }, { w, h }) => ({ l: x - w / 2, r: x + w / 2, t: y - h, b: y });
const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

describe('名牌位置', () => {
  it('沒有擋住時，底邊中點正好在頭頂', () => {
    expect(layoutPlates([{ id: 'a', x: 500, y: 300, w: 190, h: 40 }], BOUNDS).get('a')).toEqual({ x: 500, y: 300 });
  });
  it('六人擠在同一點也完全不重疊，且都在畫面內；鎖定目標不被推開', () => {
    const plates = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, x: 600 + i * 3, y: 300 + i * 2, w: i ? 148 : 222, h: 40 }));
    const spots = layoutPlates(plates, BOUNDS);
    expect(spots.get('p0')).toEqual({ x: 600, y: 300 });
    const boxes = plates.map((p) => box(spots.get(p.id), p));
    boxes.forEach((a, i) => boxes.forEach((b, j) => i < j && expect(hit(a, b), `${i} ${j}`).toBe(false)));
    for (const b of boxes) expect(b.l >= BOUNDS.l && b.r <= BOUNDS.r && b.t >= BOUNDS.t && b.b <= BOUNDS.b).toBe(true);
  });
  it('一千種隨機站位（五張名牌＋玩家資訊與按鈕）都不重疊', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const fixed = [{ l: 18, t: 16, r: 390, b: 100 }, { l: 860, t: 590, r: 1262, b: 700 }];
    for (let k = 0; k < 1000; k++) {
      const plates = Array.from({ length: 5 }, (_, i) => ({ id: `${i}`, x: rnd() * 1280, y: rnd() * 500, w: i ? 148 : 222, h: 34 + rnd() * 20 }));
      const spots = layoutPlates(plates, BOUNDS, fixed);
      const boxes = [...plates.map((p) => box(spots.get(p.id), p)), ...fixed];
      boxes.forEach((a, i) => boxes.forEach((b, j) => i < j && expect(hit(a, b), `第 ${k} 組 ${i} ${j}`).toBe(false)));
    }
  });
  it('世界座標換算：正前方在畫面中央，鏡頭後方會標示 behind，邊緣箭頭指向正確的一側', () => {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    camera.updateMatrixWorld();
    const ahead = toScreen(new THREE.Vector3(0, 0, -5), camera, 1280, 720);
    expect(ahead).toMatchObject({ x: 640, y: 360, behind: false });
    expect(ahead.depth).toBeCloseTo(5);
    const back = toScreen(new THREE.Vector3(3, 0, 5), camera, 1280, 720); // 右後方
    expect(back.behind).toBe(true);
    const spot = edgePoint(back, BOUNDS);
    expect(spot.x).toBeGreaterThan(640);
    const left = edgePoint(toScreen(new THREE.Vector3(-20, 0, -5), camera, 1280, 720), BOUNDS);
    expect(left.x).toBeCloseTo(BOUNDS.l);
    expect(Math.abs(left.angle)).toBeCloseTo(Math.PI, 0);
  });
});

describe('鎖定目標', () => {
  const at = (id, z) => ({ id, isAlive: true, position: { x: 0, y: 0, z } });
  it('目標倒地後自動改鎖定最近的另一名敵人；全部倒地才解除', () => {
    const [a, b, c] = [at('a', 3), at('b', 6), at('c', 9)];
    const lock = createLockOn(at('me', 0), () => [c, a, b]);
    expect(lock.acquireNearest().id).toBe('a');
    a.isAlive = false;
    lock.update();
    expect(lock.target.id).toBe('b');
    b.isAlive = false;
    lock.update();
    expect(lock.target.id).toBe('c');
    c.isAlive = false;
    lock.update();
    expect(lock.target).toBeNull();
  });
  it('Tab 依序切換；只剩一人時解除，解除後不會自己鎖回去', () => {
    const [a, b] = [at('a', 3), at('b', 6)];
    const lock = createLockOn(at('me', 0), () => [a, b]);
    lock.acquireNearest();
    expect(lock.cycle().id).toBe('b');
    expect(lock.cycle().id).toBe('a');
    b.isAlive = false;
    lock.update();
    expect(lock.cycle()).toBeNull();
    lock.update();
    expect(lock.target).toBeNull();
  });
});

describe('Safari 核心的當機防範', () => {
  const css = readFileSync(new URL('../../src/ui/hud/hud.css', import.meta.url), 'utf8');
  it('HP 一律顯示整數：百分比回復的小數不外露，活著不會顯示 0', () => {
    expect([4349.200000000001, 3142.0000000000014, 0.2, 0, 4500].map(wholeHp)).toEqual(['4350', '3142', '1', '0', '4500']);
  });

  it('HUD 的動畫都不使用 filter：和其他轉場同時發生時，Safari 核心的頁面會當掉', () => {
    for (const [, name, body] of css.matchAll(/@keyframes ([\w-]+) \{((?:[^{}]*\{[^{}]*\})*)/g)) expect(body, name).not.toContain('filter');
    for (const file of ['VitalsBar.js', 'Nameplates.js', 'ActionBar.js', 'LockMarker.js', '../HUD.js']) expect(readFileSync(new URL(`../../src/ui/hud/${file}`, import.meta.url), 'utf8'), file).not.toContain('filter:');
    expect(readdirSync(new URL('../../src/ui/hud/', import.meta.url))).toContain('VitalsBar.js');
  });
});
