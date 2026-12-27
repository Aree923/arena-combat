import * as THREE from 'three';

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
