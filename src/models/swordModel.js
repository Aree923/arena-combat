import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ellipsoid, strand } from './geometryBuilder.js';
import { createOutlineMaterial, createToonMaterial } from './toonMaterials.js';

/** 劍尖位於手部骨骼前方的距離 */
export const SWORD_LENGTH = 1.12;

function paint(geometry, color) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

const bladeProfile = (t) => (t < 0.82 ? 1 - t * 0.18 : (1 - t) / 0.18 * 0.85) + 0.001;

/** 劍沿手部骨骼的 +Z 方向延伸 */
export function createSword({ blade, metal, glow, inner }) {
  const up = [1, 0, 0]; // 厚度方向；刃面朝上下
  const line = (from, to) => [[0, 0, from], [0, 0, (from + to) / 2], [0, 0, to]];
  const flat = (t) => (t < 0.02 || t > 0.98 ? 0.6 : 1);
  const parts = [
    paint(strand(line(0.13, SWORD_LENGTH), { width: 0.042, thickness: 0.011, out: up, profile: bladeProfile, segments: 4, steps: 16 }), blade),
    paint(strand(line(0.14, 0.86), { width: 0.02, thickness: 0.0135, out: up, profile: (t) => 1 - t * 0.7, segments: 4, steps: 4 }), glow),
    paint(strand(line(-0.11, 0.1), { width: 0.016, thickness: 0.016, out: up, profile: flat, segments: 8, steps: 4 }), inner),
    paint(ellipsoid([0, 0, -0.13], [0.026, 0.026, 0.03], 8), metal),
    paint(ellipsoid([0, 0, 0.115], [0.026, 0.036, 0.034], 8), glow),
    // 護手：左右兩翼向劍身彎曲
    ...[-1, 1].map((s) =>
      paint(strand([[0, 0, 0.1], [0, 0.07 * s, 0.1], [0, 0.14 * s, 0.17]], { width: 0.016, thickness: 0.022, out: up, profile: (t) => 1.1 - t, segments: 6, steps: 6 }), metal),
    ),
  ];
  const geometry = mergeGeometries(parts);
  geometry.computeVertexNormals(); // 非索引幾何 → 平面法線，刃面俐落
  parts.forEach((p) => p.dispose());

  const mesh = new THREE.Mesh(geometry, createToonMaterial({ rim: glow, rimStrength: 0 }));
  mesh.castShadow = true;
  const outline = new THREE.Mesh(geometry, createOutlineMaterial(0x2a1720, 0.004));
  mesh.add(outline);
  return mesh;
}
