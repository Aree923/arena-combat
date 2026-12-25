import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { createFaceTexture } from './faceTexture.js';
import { SkinnedGeometryCollector, ellipsoid, loft, strand } from './geometryBuilder.js';
import { BONE_NAMES, createSkeleton } from './skeleton.js';
import { createWeaponModels } from './weaponModels.js';
import { createOutlineMaterial, createToonMaterial } from './toonMaterials.js';

const HEAD_CENTER = new THREE.Vector3(0, 1.555, 0.012);
const SIDES = [['L', 1], ['R', -1]];

/** 在兩根骨骼之間依高度平滑混合權重 */
const blendY = (lower, upper, y, half) => (p) => {
  const t = clamp((p.y - (y - half)) / (half * 2), 0, 1);
  const w = t * t * (3 - 2 * t);
  return [[upper, w], [lower, 1 - w]];
};

const torsoWeights = (p) => (p.y < 1.03 ? blendY('hips', 'spine', 0.98, 0.05)(p) : blendY('spine', 'chest', 1.12, 0.07)(p));

/** 單位球 → 動漫頭型：下半部向下巴收窄 */
function shapeHead(v, scale = 1) {
  const chin = Math.max(0, -v.y);
  const width = 0.118 * (1 - 0.5 * chin ** 1.7);
  const depth = 0.118 * (1 - 0.28 * chin ** 2);
  return v.set(
    v.x * width * scale + HEAD_CENTER.x,
    v.y * (v.y > 0 ? 0.125 : 0.142) * scale + HEAD_CENTER.y,
    v.z * depth * scale + HEAD_CENTER.z + chin ** 2 * 0.012,
  );
}

function deform(geometry, fn) {
  const position = geometry.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    fn(v.fromBufferAttribute(position, i));
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildTorso(out, a) {
  // 內搭
  out.add(loft([[0.8, 0.02, 0.02], [0.82, 0.12, 0.095], [0.9, 0.138, 0.104], [0.98, 0.112, 0.086], [1.06, 0.092, 0.075], [1.14, 0.104, 0.084], [1.22, 0.122, 0.104, 0, 0.012], [1.29, 0.118, 0.084], [1.34, 0.08, 0.062], [1.36, 0.045, 0.045], [1.37, 0.01, 0.01]], 20), a.inner, torsoWeights);
  // 短外套（略大於內搭，胸前敞開由深色前襟表現）
  out.add(loft([[1.055, 0.103, 0.086], [1.07, 0.108, 0.09], [1.14, 0.116, 0.095], [1.22, 0.132, 0.112, 0, 0.008], [1.29, 0.136, 0.095], [1.335, 0.1, 0.074], [1.35, 0.06, 0.055]], 20), a.coat, torsoWeights);
  out.add(loft([[1.045, 0.1, 0.083], [1.05, 0.11, 0.092], [1.07, 0.113, 0.095], [1.076, 0.1, 0.083]], 20), a.coatTrim, torsoWeights);
  out.add(strand([[0, 1.345, 0.052], [0, 1.25, 0.119], [0, 1.15, 0.101], [0, 1.06, 0.089]], { width: 0.036, thickness: 0.007, out: [0, 0, 1], profile: (t) => 1.25 - t * 0.75 }), a.inner, torsoWeights);
  for (const [, s] of SIDES) {
    out.add(strand([[0.035 * s, 1.35, 0.055], [0.05 * s, 1.25, 0.113], [0.038 * s, 1.15, 0.1], [0.026 * s, 1.06, 0.09]], { width: 0.009, thickness: 0.009, out: [0, 0, 1], profile: () => 1 }), a.coatTrim, torsoWeights);
  }
  // 領口、領結、腰帶
  out.add(loft([[1.33, 0.066, 0.062], [1.345, 0.07, 0.066], [1.385, 0.058, 0.054, 0, -0.004], [1.39, 0.05, 0.046, 0, -0.004]], 16), a.coatTrim, 'chest');
  out.add(ellipsoid([0, 1.325, 0.074], [0.017, 0.02, 0.012], 10), a.glow, 'chest');
  out.add(loft([[0.965, 0.112, 0.088], [0.97, 0.122, 0.096], [1.0, 0.117, 0.092], [1.005, 0.104, 0.082]], 20), a.boots, 'hips');
  out.add(ellipsoid([0, 0.985, 0.096], [0.026, 0.02, 0.011], 10), a.metal, 'hips');
  // 頸
  out.add(loft([[1.33, 0.038, 0.038], [1.39, 0.034, 0.035], [1.46, 0.036, 0.037]], 12), a.skin, blendY('chest', 'head', 1.39, 0.04));
}

/** 男性：肩寬腰直、長外套，沒有胸部曲線 */
function buildMaleTorso(out, a) {
  out.add(loft([[0.8, 0.02, 0.02], [0.82, 0.118, 0.098], [0.9, 0.128, 0.104], [0.98, 0.118, 0.092], [1.06, 0.114, 0.088], [1.14, 0.126, 0.096], [1.24, 0.144, 0.106], [1.31, 0.138, 0.09], [1.35, 0.09, 0.066], [1.37, 0.05, 0.048], [1.38, 0.01, 0.01]], 20), a.inner, torsoWeights);
  out.add(loft([[0.99, 0.124, 0.099], [1.0, 0.13, 0.104], [1.06, 0.126, 0.1], [1.14, 0.139, 0.108], [1.24, 0.158, 0.117], [1.315, 0.158, 0.1], [1.35, 0.112, 0.078], [1.362, 0.066, 0.058]], 20), a.coat, torsoWeights);
  out.add(strand([[0, 1.35, 0.056], [0, 1.24, 0.122], [0, 1.12, 0.112], [0, 1.01, 0.105]], { width: 0.046, thickness: 0.008, out: [0, 0, 1], profile: (t) => 1.2 - t * 0.5 }), a.inner, torsoWeights);
  for (const [, s] of SIDES) {
    out.add(strand([[0.045 * s, 1.355, 0.058], [0.062 * s, 1.24, 0.119], [0.052 * s, 1.12, 0.111], [0.044 * s, 1.0, 0.103]], { width: 0.01, thickness: 0.01, out: [0, 0, 1], profile: () => 1 }), a.coatTrim, torsoWeights);
  }
  out.add(loft([[1.335, 0.076, 0.07], [1.35, 0.082, 0.076], [1.41, 0.07, 0.064, 0, -0.006], [1.415, 0.06, 0.054, 0, -0.006]], 16), a.coatTrim, 'chest');
  out.add(loft([[0.95, 0.12, 0.097], [0.955, 0.133, 0.107], [0.99, 0.13, 0.105], [0.995, 0.115, 0.092]], 20), a.boots, 'hips');
  out.add(ellipsoid([0, 0.972, 0.107], [0.03, 0.022, 0.012], 10), a.metal, 'hips');
  // 斜背帶
  out.add(strand([[-0.12, 1.3, 0.07], [-0.03, 1.2, 0.128], [0.06, 1.1, 0.116], [0.115, 1.0, 0.07]], { width: 0.016, thickness: 0.008, out: [0, 0, 1], profile: () => 1 }), a.boots, torsoWeights);
  out.add(loft([[1.33, 0.046, 0.046], [1.39, 0.043, 0.044], [1.46, 0.043, 0.043]], 12), a.skin, blendY('chest', 'head', 1.39, 0.04));
}

function buildCoatTails(out, a) {
  const panel = (t) => 0.75 + 0.5 * t - (t > 0.9 ? (t - 0.9) * 3.5 : 0);
  for (const [side, s] of SIDES) {
    const bone = `tail${side}`;
    const back = [[0.05 * s, 0.99, -0.082], [0.075 * s, 0.86, -0.128], [0.095 * s, 0.7, -0.165], [0.115 * s, 0.5, -0.205]];
    out.add(strand(back, { width: 0.07, thickness: 0.008, out: [0.25 * s, 0.2, -1], profile: panel, segments: 10 }), a.coat, bone);
    const hem = [[0.105 * s, 0.525, -0.202], [0.115 * s, 0.495, -0.208]];
    out.add(strand(hem, { width: 0.083, thickness: 0.011, out: [0.25 * s, 0.2, -1], profile: () => 1, steps: 2 }), a.coatTrim, bone);
    const flank = [[0.11 * s, 0.99, -0.02], [0.15 * s, 0.87, -0.03], [0.178 * s, 0.73, -0.045], [0.2 * s, 0.58, -0.06]];
    out.add(strand(flank, { width: 0.062, thickness: 0.008, out: [s, 0.2, -0.15], profile: panel, segments: 10 }), a.coat, bone);
    const flankHem = [[0.194 * s, 0.6, -0.058], [0.201 * s, 0.572, -0.061]];
    out.add(strand(flankHem, { width: 0.074, thickness: 0.011, out: [s, 0.2, -0.15], profile: () => 1, steps: 2 }), a.coatTrim, bone);
  }
}

function buildArms(out, a, extra = 0) {
  for (const [side, s] of SIDES) {
    const elbow = blendY(`fore${side}`, `arm${side}`, 1.08, 0.04);
    const wrist = blendY(`hand${side}`, `fore${side}`, 0.86, 0.02);
    const shoulder = (p) => (p.y > 1.27 ? blendY(`arm${side}`, 'chest', 1.335, 0.05)(p) : elbow(p));
    const x = (y) => (0.15 + ((1.31 - y) / 0.45) * 0.03 + extra) * s;
    const ring = (y, r, rz = r) => [y, r, rz, x(y)];
    out.add(loft([ring(0.93, 0.03), ring(0.98, 0.041), ring(1.08, 0.038), ring(1.18, 0.042), ring(1.27, 0.05), ring(1.33, 0.047), ring(1.36, 0.02)], 14), a.coat, shoulder);
    // 反摺袖口、護腕、手
    out.add(loft([ring(0.915, 0.035), ring(0.918, 0.05), ring(0.965, 0.047), ring(0.97, 0.036)], 14), a.coatTrim, `fore${side}`);
    out.add(loft([ring(0.85, 0.022), ring(0.88, 0.028), ring(0.94, 0.031)], 12), a.inner, wrist);
    out.add(ellipsoid([(0.18 + extra) * s, 0.815, 0.006], [0.021, 0.042, 0.032], 12), a.inner, `hand${side}`);
    out.add(ellipsoid([(0.168 + extra) * s, 0.825, 0.032], [0.011, 0.024, 0.012], 8), a.inner, `hand${side}`);
  }
  // 左肩甲：不對稱剪影
  out.add(ellipsoid([0.168 + extra, 1.325, 0], [0.066, 0.052, 0.068], 14), a.metal, 'armL');
  out.add(ellipsoid([0.186 + extra, 1.285, 0], [0.058, 0.042, 0.062], 14), a.coatTrim, 'armL');
}

function buildLegs(out, a) {
  for (const [side, s] of SIDES) {
    const knee = blendY(`shin${side}`, `thigh${side}`, 0.48, 0.05);
    const x = 0.083 * s;
    const ring = (y, r, rz = r, z = 0) => [y, r, rz, x, z];
    out.add(loft([ring(0.68, 0.058), ring(0.75, 0.066, 0.07), ring(0.83, 0.07, 0.078), ring(0.88, 0.05)], 16), a.skin, `thigh${side}`);
    // 短褲與長襪
    out.add(loft([ring(0.755, 0.06), ring(0.757, 0.074, 0.08), ring(0.84, 0.075, 0.088), ring(0.9, 0.06, 0.07)], 16), a.inner, blendY(`thigh${side}`, 'hips', 0.88, 0.05));
    out.add(loft([ring(0.34, 0.04), ring(0.42, 0.045, 0.048, -0.006), ring(0.49, 0.045, 0.047), ring(0.6, 0.055, 0.058), ring(0.7, 0.064, 0.067), ring(0.712, 0.05)], 16), a.legs, knee);
    out.add(loft([ring(0.692, 0.055), ring(0.694, 0.0665, 0.07), ring(0.712, 0.0675, 0.071), ring(0.715, 0.055)], 16), a.coatTrim, `thigh${side}`);
    // 長靴
    out.add(loft([ring(0.05, 0.036, 0.04), ring(0.12, 0.036, 0.04), ring(0.22, 0.044, 0.05, -0.008), ring(0.34, 0.052, 0.058, -0.008), ring(0.4, 0.056, 0.06, -0.004), ring(0.405, 0.04)], 16), a.boots, blendY(`foot${side}`, `shin${side}`, 0.1, 0.04));
    out.add(loft([ring(0.382, 0.05), ring(0.384, 0.061, 0.065, -0.004), ring(0.41, 0.062, 0.066, -0.004), ring(0.413, 0.045)], 16), a.metal, `shin${side}`);
    out.add(ellipsoid([x, 0.44, 0.048], [0.03, 0.042, 0.02], 10), a.metal, `shin${side}`);
    out.add(strand([[x, 0.05, -0.055], [x, 0.046, 0.02], [x, 0.036, 0.1], [x, 0.028, 0.15]], { width: 0.041, thickness: 0.036, out: [0, 1, 0], profile: (t) => 0.8 + 0.5 * t * (1 - t) * 2 - t ** 6 * 0.45, segments: 12 }), a.boots, `foot${side}`);
    out.add(strand([[x, 0.01, -0.06], [x, 0.008, 0.05], [x, 0.008, 0.15]], { width: 0.042, thickness: 0.01, out: [0, 1, 0], profile: (t) => 0.85 + 0.4 * t * (1 - t) - t ** 6 * 0.3, segments: 8 }), a.metal, `foot${side}`);
  }
}

/** 男性：長褲與厚底靴 */
function buildTrousers(out, a) {
  for (const [side, s] of SIDES) {
    const knee = blendY(`shin${side}`, `thigh${side}`, 0.48, 0.05);
    const hip = (p) => (p.y > 0.8 ? blendY(`thigh${side}`, 'hips', 0.88, 0.05)(p) : knee(p));
    const x = 0.083 * s;
    const ring = (y, r, rz = r, z = 0) => [y, r, rz, x, z];
    out.add(loft([ring(0.3, 0.045), ring(0.38, 0.055, 0.058, -0.004), ring(0.48, 0.053, 0.056), ring(0.6, 0.063, 0.067), ring(0.75, 0.074, 0.08), ring(0.85, 0.078, 0.09), ring(0.91, 0.06, 0.07)], 16), a.legs, hip);
    out.add(loft([ring(0.05, 0.042, 0.046), ring(0.12, 0.043, 0.047), ring(0.22, 0.051, 0.056, -0.008), ring(0.33, 0.059, 0.064, -0.006), ring(0.37, 0.063, 0.067, -0.004), ring(0.375, 0.045)], 16), a.boots, blendY(`foot${side}`, `shin${side}`, 0.1, 0.04));
    out.add(loft([ring(0.345, 0.055), ring(0.347, 0.067, 0.071, -0.004), ring(0.375, 0.068, 0.072, -0.004), ring(0.378, 0.05)], 16), a.metal, `shin${side}`);
    out.add(strand([[x, 0.055, -0.06], [x, 0.05, 0.02], [x, 0.04, 0.11], [x, 0.03, 0.165]], { width: 0.047, thickness: 0.04, out: [0, 1, 0], profile: (t) => 0.8 + 0.5 * t * (1 - t) * 2 - t ** 6 * 0.45, segments: 12 }), a.boots, `foot${side}`);
    out.add(strand([[x, 0.012, -0.065], [x, 0.01, 0.05], [x, 0.01, 0.165]], { width: 0.048, thickness: 0.012, out: [0, 1, 0], profile: (t) => 0.85 + 0.4 * t * (1 - t) - t ** 6 * 0.3, segments: 8 }), a.metal, `foot${side}`);
  }
}

function buildHead(out, a) {
  out.add(deform(new THREE.SphereGeometry(1, 28, 20), (v) => shapeHead(v)), a.skin, 'head');
  for (const [, s] of SIDES) out.add(ellipsoid([0.115 * s, 1.545, 0], [0.012, 0.026, 0.018], 8), a.skin, 'head');
  // 頭髮外殼：後腦完整，前額上緣收高
  const cap = deform(new THREE.SphereGeometry(1, 28, 20), (v) => {
    const front = clamp(v.z, 0, 1);
    const floor = -0.62 + front * 1.15;
    if (v.y < floor) v.y = floor;
    const shrink = v.y <= floor + 1e-4 ? 0.86 : 1;
    v.set(v.x * 0.134 * shrink, v.y * 0.146 + HEAD_CENTER.y + 0.008, v.z * 0.136 * shrink + HEAD_CENTER.z - 0.008);
  });
  out.add(cap, a.hair, 'head');
  if (a.hairStyle === 'short') {
    buildShortHair(out, a);
    return;
  }
  buildBangs(out, a);
  if (a.hairStyle === 'ponytail') buildPonytail(out, a);
  else if (a.hairStyle === 'long') buildLongHair(out, a);
  else buildBob(out, a);
}

/** 披肩長髮：及頸髮束之外，再由後腦垂下五束長髮，跟著馬尾骨骼擺動 */
function buildLongHair(out, a) {
  buildBob(out, a);
  const weights = (p) => (p.y > 1.5 ? [['head', 1]] : blendY('pony2', 'pony1', 1.3, 0.14)(p));
  for (const [x, width, end, color] of [[-0.085, 0.042, 1.02, a.hairDark], [-0.045, 0.048, 0.94, a.hair], [0, 0.05, 0.9, a.hairDark], [0.045, 0.048, 0.95, a.hair], [0.085, 0.042, 1.03, a.hairDark]]) {
    out.add(strand([[x * 0.6, 1.66, -0.09], [x, 1.52, -0.15], [x * 1.25, 1.26, -0.2], [x * 1.1, end, -0.215]], { width, thickness: width * 0.4, out: [x, 0, -1], steps: 14, segments: 8 }), color, weights);
  }
}

function buildBangs(out, a) {
  const lock = (points, width, color = a.hair) => {
    const [x, , z] = points[1];
    out.add(strand(points, { width, thickness: width * 0.42, out: [x, 0.05, z] }), color, 'head');
  };
  // 瀏海：由髮旋向前散開
  for (const [x, drop, w] of [[-0.075, 1.555, 0.03], [-0.042, 1.572, 0.031], [-0.008, 1.562, 0.03], [0.03, 1.58, 0.031], [0.066, 1.56, 0.031]]) {
    const z = Math.sqrt(Math.max(0, 0.0185 - x * x));
    lock([[x * 0.25, 1.695, 0.045], [x * 0.75, 1.668, z * 0.9 + 0.012], [x * 1.05, 1.62, z + 0.014], [x * 1.12, drop, z + 0.002]], w);
  }
  // 鬢髮
  for (const [, s] of SIDES) {
    lock([[0.05 * s, 1.68, 0.06], [0.112 * s, 1.63, 0.078], [0.122 * s, 1.53, 0.075], [0.108 * s, 1.4, 0.078]], 0.026);
    lock([[0.07 * s, 1.67, 0.03], [0.128 * s, 1.6, 0.04], [0.132 * s, 1.5, 0.036], [0.12 * s, 1.43, 0.03]], 0.026, a.hairDark);
  }
}

/** 男性短髮：向後上方翹起的髮束與不對稱瀏海 */
function buildShortHair(out, a) {
  const spike = (from, mid, to, width, color, o) =>
    out.add(strand([from, mid, to], { width, thickness: width * 0.5, out: o, steps: 8, profile: (t) => (1 - t) ** 0.75 + 0.001 }), color, 'head');
  for (const [x, drop, w] of [[-0.085, 1.585, 0.032], [-0.045, 1.6, 0.034], [0.0, 1.585, 0.036], [0.045, 1.565, 0.036], [0.085, 1.575, 0.03]]) {
    const z = Math.sqrt(Math.max(0, 0.0185 - x * x));
    out.add(strand([[x * 0.2 - 0.03, 1.7, 0.02], [x * 0.7 - 0.01, 1.7, z * 0.9 + 0.03], [x, 1.645, z + 0.025], [x * 1.1 + 0.015, drop, z + 0.004]], { width: w, thickness: w * 0.45, out: [x, 0.3, z] }), a.hair, 'head');
  }
  const rows = [[1.7, 0.06, 0.09, 7], [1.63, 0.115, 0.075, 9], [1.55, 0.128, 0.055, 9]];
  rows.forEach(([y, r, length, count], row) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * (-0.08 + (i / (count - 1)) * 1.16);
      const x = Math.cos(angle);
      const z = -Math.sin(angle);
      const up = row === 0 ? 0.05 : row === 1 ? 0.0 : -0.05;
      spike([x * r * 0.7, y, z * r * 0.7], [x * (r + 0.025), y + 0.02 + up * 0.4, z * (r + 0.025)], [x * (r + length), y + up, z * (r + length) - 0.01], 0.034, (i + row) % 3 ? a.hair : a.hairDark, [x * 0.3, 1, z * 0.3]);
    }
  });
  for (const [, s] of SIDES) {
    out.add(strand([[0.1 * s, 1.64, 0.055], [0.128 * s, 1.58, 0.055], [0.122 * s, 1.49, 0.05]], { width: 0.02, thickness: 0.01, out: [s, 0, 0.3] }), a.hairDark, 'head');
  }
}

function buildPonytail(out, a) {
  const weights = blendY('pony2', 'pony1', 1.42, 0.12);
  out.add(ellipsoid([0, 1.64, -0.135], [0.034, 0.034, 0.026], 12), a.coatTrim, 'pony1');
  const locks = [[0, 0.055, 1.02, -0.27, a.hair], [0.042, 0.038, 1.12, -0.23, a.hair], [-0.042, 0.038, 1.1, -0.23, a.hair], [0.02, 0.036, 0.98, -0.21, a.hairDark], [-0.022, 0.036, 1.05, -0.2, a.hairDark]];
  for (const [x, width, end, z, color] of locks) {
    out.add(strand([[x * 0.3, 1.64, -0.13], [x, 1.56, -0.22], [x * 1.3, 1.34, z - 0.02], [x * 0.7, end, z + 0.02]], { width, thickness: width * 0.62, out: [x, 0.1, -1], steps: 16, segments: 10 }), color, weights);
  }
  // 緞帶
  for (const [, s] of SIDES) {
    out.add(strand([[0.01 * s, 1.645, -0.14], [0.07 * s, 1.69, -0.17], [0.1 * s, 1.64, -0.19], [0.115 * s, 1.55, -0.2]], { width: 0.022, thickness: 0.005, out: [0, 0.2, -1], profile: (t) => 0.7 + t * 0.6 }), a.coatTrim, 'pony1');
  }
}

function buildBob(out, a) {
  // 及頸短髮：環繞後腦的髮束
  for (let i = 0; i < 11; i++) {
    const angle = Math.PI * (0.02 + (i / 10) * 0.96); // 由左耳繞經後腦到右耳
    const x = Math.cos(angle);
    const z = -Math.sin(angle);
    const end = 1.385 + (i % 3) * 0.014;
    out.add(strand([[x * 0.09, 1.66, z * 0.09], [x * 0.138, 1.58, z * 0.14], [x * 0.142, 1.48, z * 0.142], [x * 0.115, end, z * 0.118]], { width: 0.034, thickness: 0.016, out: [x, 0, z], steps: 10 }), i % 2 ? a.hairDark : a.hair, 'head');
  }
}

/** 角色專屬配件；key 對應資料庫的 look.accessory */
const ACCESSORIES = {
  /** 羽狀肩飾與發光箭袋 */
  feathers(out, a) {
    for (const [side, s] of SIDES) {
      for (let k = 0; k < 4; k++) {
        const y = 1.35 - k * 0.03;
        out.add(strand([[0.17 * s, y, 0.03 - k * 0.03], [(0.25 + k * 0.012) * s, y + 0.045 - k * 0.03, -0.01 - k * 0.035], [(0.33 + k * 0.01) * s, y + 0.01 - k * 0.05, -0.05 - k * 0.04]], { width: 0.028, thickness: 0.007, out: [0, 1, 0.2] }), k % 2 ? a.glow : a.metal, `arm${side}`);
      }
    }
    out.add(strand([[0.1, 1.36, -0.15], [0.02, 1.2, -0.165], [-0.07, 1.02, -0.15]], { width: 0.042, thickness: 0.036, out: [0, 0, -1], profile: () => 1, segments: 10 }), a.boots, 'chest');
    for (const o of [-0.022, 0, 0.022]) out.add(strand([[0.1 + o, 1.35, -0.15], [0.13 + o, 1.42, -0.15], [0.155 + o, 1.49, -0.15]], { width: 0.009, thickness: 0.009, out: [0, 0, -1], profile: () => 1 }), a.glow, 'chest');
  },
  /** 岩石重甲：大塊肩甲、胸甲與發光山脈紋 */
  rock(out, a) {
    for (const [side, s] of SIDES) {
      out.add(ellipsoid([0.215 * s, 1.345, 0], [0.11, 0.085, 0.11], 6), a.metal, `arm${side}`);
      out.add(ellipsoid([0.235 * s, 1.425, -0.01], [0.055, 0.06, 0.055], 5), a.coat, `arm${side}`);
      out.add(ellipsoid([0.24 * s, 1.335, 0.075], [0.03, 0.022, 0.03], 5), a.glow, `arm${side}`);
      out.add(ellipsoid([0.2 * s, 0.98, 0.01], [0.055, 0.075, 0.055], 6), a.metal, `fore${side}`);
      out.add(ellipsoid([0.1 * s, 0.9, 0.06], [0.07, 0.09, 0.05], 6), a.metal, `thigh${side}`);
    }
    out.add(ellipsoid([0, 1.24, 0.085], [0.135, 0.1, 0.055], 7), a.metal, 'chest');
    for (const [from, to] of [[[-0.09, 1.21], [-0.03, 1.27]], [[-0.03, 1.27], [0.01, 1.22]], [[0.01, 1.22], [0.045, 1.26]], [[0.045, 1.26], [0.09, 1.2]]]) {
      out.add(strand([[...from, 0.142], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0.146], [...to, 0.142]], { width: 0.008, thickness: 0.006, out: [0, 0, 1], profile: () => 1, steps: 3 }), a.glow, 'chest');
    }
  },
  /** 輕薄披帶：自肩後垂下、末端亮色 */
  scarf(out, a) {
    out.add(loft([[1.33, 0.085, 0.082], [1.36, 0.098, 0.096], [1.4, 0.088, 0.086, 0, -0.004], [1.41, 0.07, 0.066]], 18), a.light, 'chest');
    for (const [side, s] of SIDES) {
      out.add(strand([[0.07 * s, 1.36, -0.09], [0.13 * s, 1.15, -0.2], [0.17 * s, 0.85, -0.27], [0.2 * s, 0.5, -0.33]], { width: 0.045, thickness: 0.005, out: [0.3 * s, 0.2, -1], profile: (t) => 0.7 + t * 0.7, steps: 14 }), s > 0 ? a.light : a.glow, blendY(`tail${side}`, 'chest', 1.1, 0.16));
    }
  },
  /** 雨滴裝飾：耳墜、胸前與腰側的水滴，額上星形髮飾 */
  drops(out, a) {
    const drop = (x, y, z, r, bone) => {
      out.add(ellipsoid([x, y, z], [r, r * 1.15, r], 10), a.glow, bone);
      out.add(ellipsoid([x, y + r * 1.25, z], [r * 0.42, r * 0.9, r * 0.42], 8), a.light, bone);
    };
    for (const [side, s] of SIDES) {
      drop(0.13 * s, 1.475, 0.03, 0.015, 'head');
      drop(0.135 * s, 0.9, 0.05, 0.026, 'hips');
      drop(0.155 * s, 0.84, -0.03, 0.02, 'hips');
      out.add(loft([[1.1, 0.044, 0.044, 0.172 * s], [1.105, 0.05, 0.05, 0.172 * s], [1.125, 0.05, 0.05, 0.171 * s], [1.13, 0.044, 0.044, 0.171 * s]], 14), a.glow, `arm${side}`);
    }
    drop(0, 1.24, 0.128, 0.018, 'chest');
    for (let k = 0; k < 4; k++) {
      const t = (k * Math.PI) / 4;
      out.add(strand([[0.07 - Math.cos(t) * 0.03, 1.665 - Math.sin(t) * 0.03, 0.125], [0.07, 1.665, 0.132], [0.07 + Math.cos(t) * 0.03, 1.665 + Math.sin(t) * 0.03, 0.125]], { width: 0.006, thickness: 0.005, out: [0, 0, 1], profile: (u) => Math.sin(u * Math.PI) + 0.1, steps: 6 }), a.metal, 'head');
    }
  },
  /** 紅黑重裝：雙肩尖甲、腰甲與背後短披風 */
  plates(out, a) {
    for (const [side, s] of SIDES) {
      out.add(ellipsoid([0.185 * s, 1.335, 0], [0.082, 0.062, 0.084], 10), a.metal, `arm${side}`);
      out.add(ellipsoid([0.205 * s, 1.29, 0], [0.072, 0.045, 0.076], 10), a.coatTrim, `arm${side}`);
      out.add(strand([[0.2 * s, 1.37, 0], [0.26 * s, 1.42, -0.01], [0.31 * s, 1.5, -0.03]], { width: 0.026, thickness: 0.024, out: [0, 0, 1], profile: (t) => 1 - t * 0.95 }), a.metal, `arm${side}`);
      out.add(strand([[0.1 * s, 1.0, 0.06], [0.145 * s, 0.92, 0.07], [0.16 * s, 0.82, 0.07]], { width: 0.055, thickness: 0.012, out: [0.7 * s, 0.2, 0.7], profile: (t) => 1 - t * 0.5 }), a.metal, 'hips');
    }
    out.add(strand([[0, 1.36, -0.1], [0, 1.15, -0.16], [0, 0.9, -0.2]], { width: 0.15, thickness: 0.008, out: [0, 0.1, -1], profile: (t) => 0.75 + t * 0.35, segments: 10 }), a.coatTrim, blendY('hips', 'chest', 1.08, 0.12));
  },
};

function createFace(appearance, headBone) {
  // 與頭部相同曲面的正面切片，稍微外推避免 z-fighting
  const geometry = deform(new THREE.SphereGeometry(1, 24, 20, Math.PI / 2 - 0.92, 1.84, 0.95, 1.72), (v) => shapeHead(v, 1.006));
  const material = new THREE.MeshBasicMaterial({ map: createFaceTexture(appearance), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  const face = new THREE.Mesh(geometry, material);
  face.position.set(0, -1.43, 0); // 轉為 head 骨骼的區域座標
  headBone.add(face);
  return face;
}

/**
 * 建立帶骨架的程序化角色。
 * 未來換成 GLB 時，只要回傳相同介面（group / bones / weapons / dispose）即可替換。
 */
export function createCharacterModel(appearance, weaponType) {
  const male = appearance.gender === 'male';
  const shoulder = male ? 0.024 : 0;
  const { skeleton, bones, root } = createSkeleton({ shoulder });
  const collector = new SkinnedGeometryCollector(BONE_NAMES);
  (male ? buildMaleTorso : buildTorso)(collector, appearance);
  buildCoatTails(collector, appearance);
  buildArms(collector, appearance, shoulder);
  (male ? buildTrousers : buildLegs)(collector, appearance);
  buildHead(collector, appearance);
  if (appearance.accessory) ACCESSORIES[appearance.accessory](collector, appearance);

  const geometry = collector.build();
  const bodyMaterial = createToonMaterial();
  const body = new THREE.SkinnedMesh(geometry, bodyMaterial);
  const outline = new THREE.SkinnedMesh(geometry, createOutlineMaterial());
  const group = new THREE.Group();
  group.add(root, body, outline);
  group.updateMatrixWorld(true);
  body.bind(skeleton);
  outline.bind(skeleton, body.bindMatrix);
  body.castShadow = true;
  body.receiveShadow = false; // 卡通風格：不接受自身投影，避免臉部出現髒影
  body.frustumCulled = outline.frustumCulled = false; // 動畫會離開靜態包圍球

  const face = createFace(appearance, bones.head);
  const weapons = createWeaponModels(weaponType, appearance);
  if (weapons.right) bones.handR.add(weapons.right);
  if (weapons.left) bones.handL.add(weapons.left);
  if (male) group.scale.setScalar(1.05); // 只影響外觀；碰撞體與女性相同

  const flashes = [bodyMaterial, ...Object.values(weapons).map((w) => w.material)].map((m) => m.userData.flash);
  return {
    group,
    bones,
    weapons,
    setFlash: (value) => flashes.forEach((f) => (f.value = value)),
    dispose() {
      group.removeFromParent();
      group.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      });
      face.removeFromParent();
      skeleton.dispose();
    },
  };
}
