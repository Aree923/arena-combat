import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ellipsoid, strand } from './geometryBuilder.js';
import { INK, createOutlineMaterial, createToonMaterial } from './toonMaterials.js';

const SIDE = [1, 0, 0]; // 厚度方向：刃面朝左右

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

const line = (from, to) => [[0, 0, from], [0, 0, (from + to) / 2], [0, 0, to]];
const flat = (t) => (t < 0.02 || t > 0.98 ? 0.6 : 1);
const tip = (start) => (t) => (t < start ? 1 - t * 0.18 : ((1 - t) / (1 - start)) * 0.85) + 0.001;

/** 沿 +Z 的桿或刃 */
const rod = (from, to, radius, color, profile = flat) =>
  paint(strand(line(from, to), { width: radius, thickness: radius, out: SIDE, profile, segments: 8, steps: 4 }), color);
const blade = (from, to, width, color, start = 0.82) =>
  paint(strand(line(from, to), { width, thickness: width * 0.27, out: SIDE, profile: tip(start), segments: 4, steps: 16 }), color);
const core = (from, to, width, thickness, color) =>
  paint(strand(line(from, to), { width, thickness, out: SIDE, profile: (t) => 1 - t * 0.7, segments: 4, steps: 4 }), color);
const orb = (center, radii, color) => paint(ellipsoid(center, radii, 8), color);

function finish(parts) {
  const geometry = mergeGeometries(parts);
  geometry.computeVertexNormals(); // 非索引幾何 → 平面法線，刃面俐落
  parts.forEach((p) => p.dispose());
  const mesh = new THREE.Mesh(geometry, createToonMaterial({ rimStrength: 0 }));
  mesh.castShadow = true;
  mesh.add(new THREE.Mesh(geometry, createOutlineMaterial(0x2a1720, INK.weapon)));
  mesh.position.set(0, -0.045, 0);
  return mesh;
}

const guard = (z, span, color) =>
  [-1, 1].map((s) =>
    paint(strand([[0, 0, z], [0, span * 0.5 * s, z], [0, span * s, z + span * 0.5]], { width: 0.016, thickness: 0.022, out: SIDE, profile: (t) => 1.1 - t, segments: 6, steps: 6 }), color),
  );

function sword(a) {
  return finish([
    blade(0.13, 1.12, 0.042, a.blade), core(0.14, 0.86, 0.02, 0.0135, a.glow), rod(-0.11, 0.1, 0.016, a.inner),
    orb([0, 0, -0.13], [0.026, 0.026, 0.03], a.metal), orb([0, 0, 0.115], [0.026, 0.036, 0.034], a.glow), ...guard(0.1, 0.14, a.metal),
  ]);
}

function greatsword(a) {
  return finish([
    blade(0.2, 1.62, 0.095, a.blade, 0.86), core(0.22, 1.3, 0.035, 0.029, a.glow), rod(-0.28, 0.16, 0.019, a.inner),
    orb([0, 0, -0.31], [0.034, 0.034, 0.038], a.metal), orb([0, 0, 0.19], [0.036, 0.07, 0.05], a.metal), ...guard(0.17, 0.2, a.metal),
  ]);
}

function dagger(a) {
  return finish([
    blade(0.08, 0.52, 0.034, a.blade, 0.6), core(0.09, 0.36, 0.013, 0.011, a.glow), rod(-0.07, 0.07, 0.015, a.inner),
    orb([0, 0, -0.08], [0.02, 0.02, 0.022], a.metal), ...guard(0.07, 0.07, a.metal),
  ]);
}

function axe(a) {
  const head = (s, reach) =>
    paint(strand([[0, 0.01 * s, 0.98], [0, 0.1 * s, 0.98], [0, reach * s, 0.98]], { width: 0.2, thickness: 0.026, out: SIDE, profile: (t) => 0.32 + 0.75 * t * t, segments: 4, steps: 8 }), a.blade);
  const edge = (s, reach) =>
    paint(strand([[0, reach * s, 0.78], [0, (reach + 0.05) * s, 0.98], [0, reach * s, 1.18]], { width: 0.03, thickness: 0.016, out: SIDE, profile: (t) => 0.3 + Math.sin(t * Math.PI) * 0.8, segments: 4, steps: 10 }), a.glow);
  return finish([
    rod(-0.3, 1.12, 0.019, a.inner), rod(0.84, 1.1, 0.034, a.metal), orb([0, 0, -0.31], [0.03, 0.03, 0.035], a.metal),
    head(-1, 0.25), edge(-1, 0.25), head(1, 0.14), edge(1, 0.14), blade(1.1, 1.26, 0.03, a.metal, 0.3),
  ]);
}

/** 弓由左手持握；手臂平舉時 -Y 朝前、Z 朝上，因此弓身沿 Z 展開 */
function bow(a) {
  const limb = (s) =>
    paint(strand([[0, -0.02, 0.05 * s], [0, -0.06, 0.28 * s], [0, 0.04, 0.52 * s], [0, 0.17, 0.66 * s]], { width: 0.022, thickness: 0.017, out: SIDE, profile: (t) => 1.35 - t * 0.9, segments: 6, steps: 12 }), a.blade);
  const trim = (s) =>
    paint(strand([[0, -0.045, 0.16 * s], [0, -0.05, 0.3 * s], [0, 0.02, 0.48 * s]], { width: 0.012, thickness: 0.021, out: SIDE, profile: () => 1, segments: 5, steps: 6 }), a.glow);
  const string = paint(strand([[0, 0.17, -0.66], [0, 0.175, 0], [0, 0.17, 0.66]], { width: 0.0035, thickness: 0.0035, out: SIDE, profile: () => 1, segments: 4, steps: 2 }), a.light);
  return finish([limb(1), limb(-1), trim(1), trim(-1), string, rod(-0.08, 0.08, 0.022, a.inner), orb([0, -0.035, 0], [0.024, 0.02, 0.05], a.metal)]);
}

/** 手槍：手臂平舉時槍管沿手臂方向（-Y）往前，握把朝下 */
function pistol(a) {
  const barrel = (from, to, z, radius, color) =>
    paint(strand([[0, from, z], [0, (from + to) / 2, z], [0, to, z]], { width: radius, thickness: radius, out: SIDE, profile: flat, segments: 8, steps: 4 }), color);
  return finish([
    barrel(0.03, -0.32, 0.055, 0.02, a.metal), barrel(0.05, -0.16, 0.05, 0.03, a.blade), barrel(-0.3, -0.34, 0.055, 0.027, a.glow),
    barrel(0.0, -0.13, 0.083, 0.011, a.glow), rod(-0.07, 0.04, 0.021, a.inner), orb([0, 0.05, 0.045], [0.026, 0.026, 0.03], a.inner),
  ]);
}

/** @returns {{right?:THREE.Mesh, left?:THREE.Mesh}} 各手持有的武器 */
export function createWeaponModels(type, appearance) {
  switch (type) {
    case 'sword': return { right: sword(appearance) };
    case 'greatsword': return { right: greatsword(appearance) };
    case 'daggers': return { right: dagger(appearance), left: dagger(appearance) };
    case 'axe': return { right: axe(appearance) };
    case 'bow': return { left: bow(appearance) };
    case 'pistol': return { right: pistol(appearance) };
    default: throw new Error(`No model for weapon: ${type}`);
  }
}
