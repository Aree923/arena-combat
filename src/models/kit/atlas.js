import * as THREE from 'three';
import { remember } from './cache.js';

/**
 * 角色色塊貼圖。每種材質一格，格內由上（根部）到下（末端）只有三個平塗色，
 * 頭髮另有鋸齒狀的硬邊高光，披布帶有透明度與墨線邊。全部由外觀顏色計算，因此換色不需要換圖。
 */
export const TEXTURE_SIZE = 512;
const CELL = 26;
const STRIDE = 34;
const ROWS = 488;
const TOP = 12;
export const CELL_NAMES = Object.freeze(['skin', 'neck', 'hair', 'hairDark', 'main', 'inner', 'legs', 'trim', 'light', 'boots', 'sole', 'metal', 'glow', 'accent', 'sheer']);
const COLUMN = Object.fromEntries(CELL_NAMES.map((n, i) => [n, 4 + i * STRIDE]));

/** 色塊名稱與位置 → UV；t 為根部到末端，s 為寬度方向，皆為 0 到 1 */
export function cellUV(name, t, s = 0.5) {
  if (!(name in COLUMN)) throw new Error(`Unknown colour cell: ${name}`);
  return [(COLUMN[name] + 2 + s * (CELL - 4)) / TEXTURE_SIZE, (TOP + 4 + Math.min(1, Math.max(0, t)) * 480) / TEXTURE_SIZE];
}

const color = (c) => new THREE.Color(c);
const shift = (c, l, s = 0) => color(c).offsetHSL(0, s, l);
const INK = color(0x141019);

/** 每格的 [根部色, 末端色] */
function pairs(a) {
  const accent = a.accent ?? color(a.coat).lerp(color(a.coatTrim), 0.5);
  return {
    skin: [color(a.skin), shift(a.skin, -0.03, 0.05)], neck: [color(a.skin).lerp(color(0xb2554a), 0.32), color(a.skin)],
    hair: [shift(a.hair, -0.12), shift(a.hair, 0.13)], hairDark: [shift(a.hairDark, -0.07), shift(a.hairDark, 0.11)],
    main: [shift(a.coat, 0.022), shift(a.coat, -0.03)], inner: [shift(a.inner, 0.02), shift(a.inner, -0.02)], legs: [shift(a.legs, 0.022), shift(a.legs, -0.02)],
    trim: [shift(a.coatTrim, 0.05), shift(a.coatTrim, -0.06)], light: [color(a.light).lerp(color(0xffffff), 0.45), color(a.light)],
    boots: [shift(a.boots, 0.04), shift(a.boots, -0.03)], sole: [color(a.boots).lerp(INK, 0.6), color(a.boots).lerp(INK, 0.7)],
    metal: [shift(a.metal, 0.09), shift(a.metal, -0.12)], glow: [color(a.glow).lerp(color(a.light), 0.3), color(a.glow)],
    accent: [shift(accent, 0.03), shift(accent, -0.05)], sheer: [color(a.light).lerp(color(0xffffff), 0.6), color(a.glow).lerp(color(a.light), 0.35)],
  };
}

const tooth = (i) => 0.045 * Math.abs((i + 0.5) / CELL - 0.5) * 2 - 0.02;
const isEdge = (i) => i < 3.3 || i > CELL - 4.3;
const WHITE = color(0xffffff);

/** 每格用到的平塗色只有幾種：先算好 sRGB，再由 pick 決定每一點用哪一種 */
function swatches(name, [a, b]) {
  const mix = (k) => a.clone().lerp(b, k);
  const list = {
    hair: () => [mix(0.12), mix(0.48), mix(0.88), mix(1).lerp(WHITE, 0.78)],
    hairDark: () => [mix(0.12), mix(0.48), mix(0.88), mix(0.95)],
    sheer: () => [mix(0.1), mix(0.5), mix(1), mix(1).lerp(INK, 0.72)],
    neck: () => [mix(1), mix(0)], // 下半段是下巴落在脖子上的陰影
  }[name] ?? (() => [mix(0.15), mix(0.5), mix(0.85)]);
  return list().map((c) => { const { r, g, b: blue } = c.getRGB({}, THREE.SRGBColorSpace); return [r * 255, g * 255, blue * 255]; });
}
function pick(name, t, i) {
  if (name === 'hair' || name === 'hairDark') {
    const main = name === 'hair';
    const h = t + tooth(i) * (main ? 1 : 0.6);
    return h > 0.325 && h < (main ? 0.387 : 0.355) ? 3 : h < 0.16 ? 0 : h < 0.74 ? 1 : 2; // 3 為硬邊高光
  }
  if (name === 'sheer') return isEdge(i) || t > 0.985 ? 3 : t < 0.3 ? 0 : t < 0.66 ? 1 : 2;
  if (name === 'neck') return t > 0.3 ? 1 : 0;
  return t < 0.4 ? 0 : t < 0.75 ? 1 : 2;
}
function alpha(t, i) {
  if (isEdge(i)) return 240;
  return Math.min(Math.abs(i - 8), Math.abs(i - 12.5), Math.abs(i - 17)) < 0.7 ? 205 : t < 0.3 ? 165 : t < 0.66 ? 140 : 120;
}

function paint(appearance) {
  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  const palette = pairs(appearance);
  for (const name of CELL_NAMES) {
    const colors = swatches(name, palette[name]);
    const samples = name === 'hair' || name === 'hairDark' || name === 'sheer' ? 9 : 1; // 斜邊多次取樣，近看不會有階梯
    for (let j = 0; j < ROWS; j++) for (let i = -4; i < CELL + 4; i++) {
      const x = COLUMN[name] + i;
      const [t, q] = [j / (ROWS - 1), Math.min(CELL - 1, Math.max(0, i))];
      let [r, g, b, a] = [0, 0, 0, 0];
      for (let k = 0; k < samples; k++) {
        const u = samples > 1 ? t + ((k % 3) - 1) / 1461 : t;
        const w = samples > 1 ? q + (Math.floor(k / 3) - 1) / 3 : q;
        const c = colors[pick(name, u, w)];
        r += c[0]; g += c[1]; b += c[2];
        a += name === 'sheer' ? alpha(u, w) : 255;
      }
      const at = ((TOP + j) * TEXTURE_SIZE + x) * 4;
      data[at] = r / samples; data[at + 1] = g / samples; data[at + 2] = b / samples; data[at + 3] = a / samples;
    }
  }
  return data;
}

/** @returns {THREE.DataTexture} */
export function createAtlas(appearance) {
  const data = remember(atlases, PALETTE_KEYS.map((k) => appearance[k]).join(), () => paint(appearance));
  const texture = new THREE.DataTexture(data, TEXTURE_SIZE, TEXTURE_SIZE, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
const PALETTE_KEYS = ['skin', 'hair', 'hairDark', 'coat', 'coatTrim', 'inner', 'legs', 'boots', 'metal', 'glow', 'light', 'accent'];
const atlases = new Map();
