import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { createFaceTexture } from './faceTexture.js';
import { SkinnedGeometryCollector, ellipsoid, loft, strand } from './geometryBuilder.js';
import { BONE_NAMES, createSkeleton } from './skeleton.js';
import { createSword } from './swordModel.js';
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

function buildArms(out, a) {
  for (const [side, s] of SIDES) {
    const elbow = blendY(`fore${side}`, `arm${side}`, 1.08, 0.04);
    const wrist = blendY(`hand${side}`, `fore${side}`, 0.86, 0.02);
    const shoulder = (p) => (p.y > 1.27 ? blendY(`arm${side}`, 'chest', 1.335, 0.05)(p) : elbow(p));
    const x = (y) => (0.15 + ((1.31 - y) / 0.45) * 0.03) * s;
    const ring = (y, r, rz = r) => [y, r, rz, x(y)];
    out.add(loft([ring(0.93, 0.03), ring(0.98, 0.041), ring(1.08, 0.038), ring(1.18, 0.042), ring(1.27, 0.05), ring(1.33, 0.047), ring(1.36, 0.02)], 14), a.coat, shoulder);
    // 反摺袖口、護腕、手
    out.add(loft([ring(0.915, 0.035), ring(0.918, 0.05), ring(0.965, 0.047), ring(0.97, 0.036)], 14), a.coatTrim, `fore${side}`);
    out.add(loft([ring(0.85, 0.022), ring(0.88, 0.028), ring(0.94, 0.031)], 12), a.inner, wrist);
    out.add(ellipsoid([0.18 * s, 0.815, 0.006], [0.021, 0.042, 0.032], 12), a.inner, `hand${side}`);
    out.add(ellipsoid([0.168 * s, 0.825, 0.032], [0.011, 0.024, 0.012], 8), a.inner, `hand${side}`);
  }
  // 左肩甲：不對稱剪影
  out.add(ellipsoid([0.168, 1.325, 0], [0.066, 0.052, 0.068], 14), a.metal, 'armL');
  out.add(ellipsoid([0.186, 1.285, 0], [0.058, 0.042, 0.062], 14), a.coatTrim, 'armL');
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
  buildBangs(out, a);
  if (a.hairStyle === 'ponytail') buildPonytail(out, a);
  else buildBob(out, a);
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
 * 未來換成 GLB 時，只要回傳相同介面（group / bones / weapon / dispose）即可替換。
 */
export function createCharacterModel(appearance) {
  const { skeleton, bones, root } = createSkeleton();
  const collector = new SkinnedGeometryCollector(BONE_NAMES);
  for (const build of [buildTorso, buildCoatTails, buildArms, buildLegs, buildHead]) build(collector, appearance);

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
  const weapon = createSword(appearance);
  weapon.position.set(0, -0.045, 0);
  bones.handR.add(weapon);

  const flashes = [bodyMaterial.userData.flash, weapon.material.userData.flash];
  return {
    group,
    bones,
    weapon,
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
