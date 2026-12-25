import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { allChoices, createCharacterConfig } from '../../src/characters/characterFactory.js';
import { FacialProportionController } from '../../src/face/FacialProportionController.js';
import { EXPRESSIONS, generateFace } from '../../src/face/faceGenerator.js';
import { inspectFace } from '../../src/face/faceInspection.js';
import { createFace, registerFaceProvider } from '../../src/face/faceMesh.js';
import { FACE_DEFAULTS, FACE_KEYS, FACE_PARAMS, FACE_PRESETS, resolveFace } from '../../src/face/faceParams.js';

const failed = (params, parts) => inspectFace(params, parts).filter((r) => !r.pass).map((r) => `${r.id}: ${r.value.toFixed(3)}`);
const look = { gender: 'female', skin: 0xffe0cc, eyes: '#2fa58c', hair: 0x9fe6d6, hairDark: 0x5db5a4 };
const faceOf = (c) => { const a = createCharacterConfig(c).appearance; return { ...FACE_PRESETS[a.gender], ...a.face }; };

describe('臉部生成器', () => {
  it('第一名角色（幻風・莉絲）通過全部驗收項目', () => {
    expect(failed(faceOf({ element: 'wind', weapon: 'daggers', gender: 'female' }))).toEqual([]);
  });
  it('72 名角色的臉全部通過驗收', () => {
    for (const c of allChoices()) expect(failed(faceOf(c)), JSON.stringify(c)).toEqual([]);
  });
  it('中線有一整排頂點，鼻尖正好在中線上', () => {
    const [skin] = generateFace({});
    expect(skin.position.filter(([x]) => x === 0).length).toBeGreaterThan(20);
    expect(skin.position.reduce((a, b) => (b[2] > a[2] ? b : a))[0]).toBe(0);
  });
  it('眨眼與笑使用相同拓樸，而且一樣左右對稱、沒有翻摺', () => {
    const base = generateFace({});
    for (const name of ['blink', 'smile']) {
      const parts = generateFace({}, EXPRESSIONS[name]);
      expect(parts.map((p) => p.position.length)).toEqual(base.map((p) => p.position.length));
      expect(inspectFace({}, parts).filter((r) => ['symmetry', 'eyes', 'center'].includes(r.id) && !r.pass)).toEqual([]);
    }
  });
  it('每個參數調到極限仍保持左右對稱與置中，不會翻摺', () => {
    for (const key of FACE_KEYS) for (const v of FACE_PARAMS[key].slice(1, 3)) {
      const bad = inspectFace({ [key]: v }).filter((r) => ['symmetry', 'eyes', 'center', 'folds', 'lift'].includes(r.id) && !r.pass);
      expect(bad, `${key}=${v}`).toEqual([]);
    }
  });
  it('驗收程式真的抓得到歪斜：移動一側眼睛、鼻子或嘴巴都會不通過', () => {
    const break_ = (name, move) => { const parts = generateFace({}); for (const p of parts) if (p.name === name) p.position = p.position.map(move); return inspectFace({}, parts).filter((r) => !r.pass).map((r) => r.id); };
    expect(break_('irisRim', ([x, y, z]) => [x, x > 0 ? y + 0.002 : y, z])).toContain('symmetry');
    expect(break_('lash', ([x, y, z]) => [x > 0 ? x * 1.05 : x, y, z])).toContain('eyes');
    expect(break_('lip', ([x, y, z]) => [x + 0.0016, y, z])).toContain('center');
    expect(break_('skin', ([x, y, z]) => [x + 0.008, y, z])).toEqual(expect.arrayContaining(['symmetry', 'center']));
  });
});

describe('Facial Proportion Controller', () => {
  it('參數沒有左右分開的欄位；未知欄位會被拒絕', () => {
    expect(FACE_KEYS.some((k) => /left|right/i.test(k))).toBe(false);
    expect(() => new FacialProportionController().set({ leftEyeX: 1 })).toThrow('leftEyeX');
    expect(() => resolveFace({ nope: 1 })).toThrow('nope');
  });
  it('調整、通知與重設', () => {
    const c = new FacialProportionController({ jawWidth: 1.1 });
    const seen = [];
    const off = c.onChange((v) => seen.push(v.eyeSpacing));
    c.set({ eyeSpacing: 0.105 });
    expect(c.values.eyeSpacing).toBeCloseTo(0.105);
    c.reset();
    expect(c.values.eyeSpacing).toBe(FACE_DEFAULTS.eyeSpacing);
    expect(c.values.jawWidth).toBe(1.1); // 回到角色自己的比例，而不是全體預設
    off();
    c.set({ eyeSpacing: 0.1 });
    expect(seen).toHaveLength(2);
  });
  it('防穿插：眼睛放大時自動拉開眼距與眉毛，嘴巴不會碰到鼻子', () => {
    const c = new FacialProportionController();
    c.set({ eyeScale: 1.2, eyeSpacing: 0.088, browHeight: 0.036 });
    const { eyeSpacing, eyeWidth, eyeScale, eyeOpen, browHeight } = c.values;
    expect(eyeSpacing).toBeGreaterThan(eyeWidth * eyeScale * 1.6);
    expect(browHeight).toBeGreaterThan((eyeOpen * eyeScale) / 2 + 0.01);
    expect(c.adjusted).toEqual(expect.arrayContaining(['eyeSpacing', 'browHeight']));
    c.set({ noseHeight: -0.06, mouthHeight: -0.071 });
    expect(c.values.noseHeight - c.values.mouthHeight).toBeGreaterThanOrEqual(0.0219);
  });
});

describe('臉部網格與替換介面', () => {
  const make = (options = {}) => createFace({ appearance: look, material: new THREE.MeshBasicMaterial(), outline: new THREE.MeshBasicMaterial(), ...options });
  it('調整比例會即時換成新的幾何，描邊同步，舊幾何釋放', () => {
    const face = make({ expressions: true });
    const old = face.object.geometry;
    let freed = false;
    old.addEventListener('dispose', () => (freed = true));
    face.setExpression({ smile: 1 });
    face.controller.set({ jawWidth: 1.2 });
    expect(face.object.geometry).not.toBe(old);
    expect(face.line.geometry).toBe(face.object.geometry);
    expect(freed).toBe(true);
    expect(face.object.morphTargetInfluences).toEqual([0, 1]);
  });
  it('可換成其他臉部來源，例如未來的 GLB 臉部', () => {
    const object = new THREE.Object3D();
    registerFaceProvider('test-glb', () => ({ object, materials: [], controller: null, setExpression() {}, dispose() {} }));
    expect(make({ provider: 'test-glb' }).object).toBe(object);
    expect(() => make({ provider: 'missing' })).toThrow('missing');
  });
});
