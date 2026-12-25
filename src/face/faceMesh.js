import * as THREE from 'three';
import { FACE_CENTER, FACE_PRESETS, HEAD_BONE_Y } from './faceParams.js';
import { FacialProportionController } from './FacialProportionController.js';
import { EXPRESSIONS, generateFace } from './faceGenerator.js';

const color = (c) => new THREE.Color(c);
/** 遠超過 1 的白：即使在暗部，乘上光照後仍是純白 */
const GLINT = new THREE.Color(6, 6, 6);
const shade = (c, l, s = 0) => color(c).offsetHSL(0, s, l);

/** 每個部位的 [起點色, 終點色]；片狀部位由上而下漸層，臉皮的終點色為腮紅 */
export function facePalette({ skin, eyes, hairDark, hair }) {
  return {
    skin: [color(skin), color(skin).lerp(color(0xff7d72), 0.42)], ear: [color(skin), color(skin)],
    white: [color(0xbfd0d6), color(0xfdfefe)], irisRim: [shade(eyes, -0.36), shade(eyes, -0.2)],
    iris: [shade(eyes, -0.27), shade(eyes, 0.17, 0.1)], irisGlow: [shade(eyes, 0.06), shade(eyes, 0.27)],
    pupil: [color(eyes).lerp(color(0x07090f), 0.9), color(eyes).lerp(color(0x07090f), 0.82)], shine: [GLINT, GLINT], // 高光不受明暗影響
    lash: [shade(hairDark, -0.24, -0.1).lerp(color(0x1c1216), 0.55), shade(hairDark, -0.24, -0.1).lerp(color(0x1c1216), 0.55)],
    crease: [color(skin).lerp(color(0x9a4a40), 0.42), color(skin).lerp(color(0x9a4a40), 0.42)], brow: [shade(hairDark, -0.02), shade(hair ?? hairDark, -0.12)],
    noseShade: [color(skin).lerp(color(0xb2554a), 0.42), color(skin).lerp(color(0xb2554a), 0.42)],
    lip: [color(0x96403f), color(0x96403f)], lipShade: [color(skin).lerp(color(0xb2554a), 0.35), color(skin).lerp(color(0xb2554a), 0.35)],
    mouth: [color(0x6e1f28), color(0x8e3038)], tongue: [color(0xe07b78), color(0xef9a92)],
  };
}

const flat = (parts, key) => Float32Array.from(parts.flatMap((p) => p[key].flat()));

/** 將生成結果合併成單一幾何；座標轉為頭骨的區域座標 */
export function faceGeometry(params, palette, { expressions = false } = {}) {
  const parts = generateFace(params);
  const geometry = new THREE.BufferGeometry();
  const offset = [FACE_CENTER.x, FACE_CENTER.y - HEAD_BONE_Y, FACE_CENTER.z];
  const position = flat(parts, 'position').map((v, i) => v + offset[i % 3]);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(flat(parts, 'normal'), 3));
  const c = new THREE.Color();
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(parts.flatMap((p) => p.tint.flatMap((t) => c.copy(palette[p.name][0]).lerp(palette[p.name][1], t).toArray()))), 3));
  const index = [];
  let base = 0;
  for (const p of parts) {
    // 右半邊改用鏡射的對角線切分，三角形也左右對稱
    for (const [a, b, d, e] of p.quads) {
      const right = p.position[a][0] + p.position[b][0] + p.position[d][0] + p.position[e][0] < 0;
      index.push(...(right ? [a, b, e, b, d, e] : [a, b, d, a, d, e]).map((v) => v + base));
    }
    base += p.position.length;
  }
  geometry.setIndex(index);
  if (expressions) {
    geometry.morphTargetsRelative = true;
    const neutral = flat(parts, 'position');
    geometry.morphAttributes.position = ['blink', 'smile'].map((name) => {
      const a = new THREE.BufferAttribute(flat(generateFace(params, EXPRESSIONS[name]), 'position').map((v, i) => v - neutral[i]), 3);
      a.name = name;
      return a;
    });
  }
  return geometry;
}

/**
 * 臉部提供者的介面（未來換成 GLB 臉部時，回傳相同欄位即可）：
 *   object        掛到頭骨下的 Object3D
 *   materials     需要受擊閃白的材質
 *   controller    比例控制器；不支援調整時為 null
 *   setExpression ({blink, smile}) 0 到 1
 *   dispose       釋放資源
 */
function generatedFace({ appearance, params, material, outline, expressions = false }) {
  const palette = facePalette(appearance);
  const controller = new FacialProportionController({ ...FACE_PRESETS[appearance.gender], ...params });
  const mesh = new THREE.Mesh(faceGeometry(controller.values, palette, { expressions }), material);
  mesh.name = 'face';
  mesh.castShadow = true;
  mesh.receiveShadow = false; // 臉不接收即時陰影，鼻子與瀏海才不會在臉上留下髒塊
  const line = outline && new THREE.Mesh(mesh.geometry, outline);
  if (line) mesh.add(line);
  controller.onChange((values) => {
    const influences = mesh.morphTargetInfluences?.slice();
    mesh.geometry.dispose();
    mesh.geometry = faceGeometry(values, palette, { expressions });
    if (line) line.geometry = mesh.geometry;
    if (influences) for (const m of [mesh, line]) m && influences.forEach((v, i) => (m.morphTargetInfluences[i] = v));
  });
  return {
    object: mesh, line, materials: [material], controller,
    setExpression({ blink = 0, smile = 0 }) {
      for (const m of [mesh, line]) if (m?.morphTargetInfluences) { m.morphTargetInfluences[0] = blink * (1 - smile); m.morphTargetInfluences[1] = smile; }
    },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); },
  };
}

const PROVIDERS = new Map([['generated', generatedFace]]);
/** 註冊其他臉部來源，例如由 GLB 載入的手工臉部模型 */
export function registerFaceProvider(name, create) {
  PROVIDERS.set(name, create);
}

export function createFace(options) {
  const create = PROVIDERS.get(options.provider ?? 'generated');
  if (!create) throw new Error(`Unknown face provider: ${options.provider}`);
  return create(options);
}
