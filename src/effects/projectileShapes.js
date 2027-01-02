import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** 飛行物與環繞物的外形。以 +z 為前方、長度約為 1，由使用者縮放。 */
const lathe = (points, segments = 10) => new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), segments).rotateX(Math.PI / 2);
const plate = (points, depth = 0.12) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });
  return g.translate(0, 0, -depth / 2);
};
/** 平面圖形改為平躺並朝前 */
const lying = (points, depth) => plate(points, depth).rotateX(Math.PI / 2);
const starPoints = (n, outer, inner) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2; const r = i % 2 ? inner : outer; return [Math.sin(a) * r, Math.cos(a) * r]; });
const moonPoints = () => [...Array.from({ length: 13 }, (_, i) => { const a = -1.9 + (i / 12) * 3.8; return [Math.cos(a), Math.sin(a)]; }), ...Array.from({ length: 11 }, (_, i) => { const a = 2 - (i / 10) * 4; return [Math.cos(a) * 0.8 + 0.36, Math.sin(a) * 0.8]; })];

/** 箭與子彈：每種元素各自的彈體 */
const SHOTS = {
  fire: () => lathe([[0, -1.5], [0.5, -0.5], [0.95, 0.15], [0.7, 0.65], [0, 0.95]]), // 火焰彈：前端圓、尾巴拖長
  wind: () => lying([[0, 1.1], [1.5, -0.7], [0.5, -0.35], [0, -0.9], [-0.5, -0.35], [-1.5, -0.7]], 0.3), // 薄翼
  thunder: () => lying([[0.1, 1.2], [0.75, 0.15], [0.2, 0.15], [0.6, -1.2], [-0.75, -0.05], [-0.15, -0.05], [-0.4, 0.9]], 0.5), // 折線
  water: () => lathe([[0, -1.2], [0.35, -0.7], [0.8, 0], [0.75, 0.5], [0.4, 0.85], [0, 0.95]], 12), // 水滴
  earth: () => lathe([[0, -0.9], [0.75, -0.45], [0.85, 0.4], [0, 1.1]], 6).toNonIndexed(), // 六角晶柱
  physical: () => lathe([[0, -1.4], [0.45, -0.2], [0.32, 0.5], [0, 1.4]], 8), // 細長的鋼針
};
/** 光彈 */
const ORBS = {
  fire: () => lathe([[0, -1.9], [0.34, -1.2], [0.86, -0.35], [1, 0.2], [0.72, 0.72], [0, 1]], 14),
  wind: () => new THREE.TorusGeometry(0.78, 0.26, 8, 20),
  thunder: () => plate(starPoints(4, 1.35, 0.42), 0.6),
  water: () => new THREE.IcosahedronGeometry(1, 3),
  earth: () => new THREE.DodecahedronGeometry(1, 0),
  physical: () => new THREE.OctahedronGeometry(1.15, 0),
};
/** 雷羽・伊森的箭：實際尺寸（公尺），箭尾三枚羽毛，後面拖一道閃電 */
export function featherArrow() {
  const wide = (g) => [g, g.clone().rotateZ(Math.PI / 2)]; // 兩片交叉，從哪個角度都看得到
  const bolt = [[0, 0.5], [0.05, 0.1], [-0.035, 0.12], [0.06, -0.45], [-0.02, -0.4], [0.03, -1.05], [-0.07, -0.55], [0.005, -0.62], [-0.06, -0.1], [0.01, -0.13], [-0.03, 0.3]];
  const feather = [[0, -0.05], [0.07, -0.2], [0.075, -0.34], [0.02, -0.28], [0, -0.3]];
  const parts = [
    lathe([[0, -0.3], [0.013, -0.28], [0.013, 0.34], [0, 0.36]], 6), lathe([[0, 0.28], [0.045, 0.36], [0.03, 0.42], [0, 0.62]], 4), ...wide(lying(bolt, 0.008)),
    ...[0, 1, 2].map((i) => lying(feather, 0.008).rotateZ((i * Math.PI * 2) / 3 + Math.PI / 2)),
  ].map((g) => { const flat = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(flat.attributes)) if (k !== 'position') flat.deleteAttribute(k); return flat; });
  const merged = mergeGeometries(parts);
  merged.computeVertexNormals();
  return merged;
}
/** 鳳羽・菲爾的箭：實際尺寸（公尺），火焰形箭頭，箭尾是三根長長的鳳凰羽毛 */
export function flameArrow() {
  const wide = (g) => [g, g.clone().rotateZ(Math.PI / 2)];
  const flame = [[0, 0.68], [0.035, 0.5], [0.085, 0.4], [0.05, 0.41], [0.06, 0.3], [0, 0.35], [-0.06, 0.3], [-0.05, 0.41], [-0.085, 0.4], [-0.035, 0.5]];
  const plume = [[0, -0.1], [0.05, -0.24], [0.07, -0.42], [0.05, -0.62], [0.015, -0.86], [0.012, -0.5]];
  const parts = [
    lathe([[0, -0.3], [0.012, -0.28], [0.012, 0.34], [0, 0.36]], 6), ...wide(lying(flame, 0.012)),
    ...[0, 1, 2].map((i) => lying(plume, 0.008).rotateZ((i * Math.PI * 2) / 3 + Math.PI / 2)),
  ].map((g) => { const flat = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(flat.attributes)) if (k !== 'position') flat.deleteAttribute(k); return flat; });
  const merged = mergeGeometries(parts);
  merged.computeVertexNormals();
  return merged;
}
/** 水鏡・艾莎的箭：實際尺寸（公尺），一支削成六面的長水晶，箭尾三片直邊玻璃 */
export function crystalArrow() {
  const fin = [[0, -0.1], [0.055, -0.22], [0.055, -0.44], [0, -0.34]];
  const parts = [
    lathe([[0, -0.46], [0.014, -0.42], [0.016, 0.24], [0.05, 0.34], [0.042, 0.46], [0, 0.78]], 6),
    ...[0, 1, 2].map((i) => lying(fin, 0.008).rotateZ((i * Math.PI * 2) / 3 + Math.PI / 2)),
  ].map((g) => { const flat = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(flat.attributes)) if (k !== 'position') flat.deleteAttribute(k); return flat; });
  const merged = mergeGeometries(parts);
  merged.computeVertexNormals();
  return merged;
}
/** 雨星・艾米的子彈：實際尺寸（公尺），一顆拉長的雨滴拖著兩顆小水珠，外圈有星芒 */
export function rainDrop() {
  const bead = (r, z) => new THREE.IcosahedronGeometry(r, 1).translate(0, 0, z);
  const parts = [lathe([[0, -0.3], [0.014, -0.2], [0.034, -0.06], [0.05, 0.04], [0.042, 0.09], [0.022, 0.118], [0, 0.125]], 9), bead(0.02, -0.38), bead(0.012, -0.47), plate(starPoints(5, 0.1, 0.042), 0.012)]
    .map((g) => { const flat = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(flat.attributes)) if (k !== 'position') flat.deleteAttribute(k); return flat; });
  const merged = mergeGeometries(parts);
  merged.computeVertexNormals();
  return merged;
}
/** 環繞物：由角色決定 */
const ORBITERS = {
  fire_pistol_female: () => new THREE.IcosahedronGeometry(0.17, 1), // 浮游光核：小太陽
  wind_sword_female: () => new THREE.LatheGeometry([[0, 0.2], [0.05, 0.18], [0.1, 0.06], [0.12, -0.08], [0.19, -0.14]].map(([r, y]) => new THREE.Vector2(r, y)), 10), // 風鈴
  thunder_sword_female: () => new THREE.OctahedronGeometry(0.19, 0).scale(0.7, 1.5, 0.7), // 雷晶
  water_sword_female: () => plate(moonPoints(), 0.3).scale(0.2, 0.2, 0.2), // 月輪
  earth_sword_male: () => new THREE.DodecahedronGeometry(0.21, 0), // 岩塊
  earth_pistol_male: () => new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), // 金幣
  physical_pistol_female: () => plate(starPoints(5, 0.23, 0.1), 0.07), // 星星
};

const build = (table, key) => {
  const g = table[key]();
  g.computeVertexNormals();
  return g;
};
export const shotShape = (element) => build(SHOTS, element);
export const orbShape = (element) => build(ORBS, element);
/** @returns {THREE.BufferGeometry|null} 沒有專屬外形時為 null */
export const orbiterShape = (id) => (ORBITERS[id] ? build(ORBITERS, id) : null);
export const ORBITER_IDS = Object.freeze(Object.keys(ORBITERS));
