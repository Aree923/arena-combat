import * as THREE from 'three';
import { createRng } from '../core/math.js';
import { SceneKit, at, beam, box, tiers, turned } from './sceneKit.js';

const TAU = Math.PI * 2;
export const LEAF = [0xa8413f, 0xd9604a, 0xf0896a, 0xffb48c].map((h) => new THREE.Color(h));
export const BLOSSOM = [0x9c4a6a, 0xd0718c, 0xeb9cae, 0xffcfd2].map((h) => new THREE.Color(h));

/** 一團樹葉：表面起伏讓輪廓像葉叢，色塊依受光面分四階 */
function foliage(kit, center, radius, palette, rng, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const position = g.getAttribute('position');
  const seed = rng() * 10;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const k = 1 + 0.12 * Math.sin(x * 7 + seed) * Math.sin(y * 6 + seed * 2) + 0.08 * Math.sin(z * 8 - seed) + (detail > 1 ? 0.045 * Math.sin(x * 23 + y * 19 + z * 21 + seed) : 0);
    position.setXYZ(i, x * k, y * k * 0.78, z * k);
  }
  g.scale(radius, radius, radius).translate(...center);
  const normal = g.getAttribute('normal');
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) { n.set(position.getX(i) - center[0], (position.getY(i) - center[1]) * 1.3, position.getZ(i) - center[2]).normalize(); normal.setXYZ(i, n.x, n.y, n.z); }
  kit.add(g, (_, f) => { const lit = f.y * 0.75 + f.x * 0.35 - f.z * 0.28; return palette[lit > 0.62 ? 3 : lit > 0.18 ? 2 : lit > -0.3 ? 1 : 0]; }, { flat: false });
}

/** 斜幹、傘狀樹冠的樹 */
export function tree(kit, [x, y, z], size, palette, rng, detail = 1, leaves = foliage) {
  const lean = rng() * TAU;
  const top = [x + Math.cos(lean) * size * 0.32, y + size * 1.15, z + Math.sin(lean) * size * 0.32];
  kit.add(beam([[x, y - 0.1, z], [x - Math.cos(lean) * size * 0.1, y + size * 0.45, z - Math.sin(lean) * size * 0.1], top], size * 0.2, size * 0.2, { steps: 4, profile: (t) => 1.25 - t * 0.7 }), tiers(0x5d3f42, 0.05));
  const crown = [[0, 0.16, 0, 0.62], [0.55, -0.04, 0.12, 0.44], [-0.5, 0, 0.26, 0.46], [0.08, -0.06, -0.55, 0.45], [-0.12, 0.42, 0.06, 0.4]];
  for (const [dx, dy, dz, r] of crown) leaves(kit, [top[0] + dx * size, top[1] + dy * size, top[2] + dz * size], r * size * (0.92 + rng() * 0.18), palette, rng, detail);
}

/** 平台外圍的樹：種在石階上的花台裡。leaves 可換成其他樹葉的做法 */
export function buildGarden(leaves = foliage) {
  const kit = new SceneKit();
  const rng = createRng(11);
  for (let i = 0; i < 8; i++) {
    const a = ((Math.floor(i / 2) * 4 + (i % 2 ? 2.5 : 1.5)) / 16) * TAU;
    const [x, z] = [Math.sin(a) * 20.3, Math.cos(a) * 20.3];
    kit.add(turned([[0.48, 1.0], [0.92, 1.06], [0.96, 0.92], [0.86, 0.88], [0.84, 0.001]], 8), tiers(0xc9b6a6, 0.045), { matrix: at(x, 0, z, a) });
    tree(kit, [x, 0.8, z], 1.7 + rng() * 0.45, i % 4 < 2 ? LEAF : BLOSSOM, rng, 2, leaves);
  }
  return kit;
}

/** 遠方浮島：岩層、草頂、樹、殿堂與瀑布 */
export function buildIslands(leaves = foliage) {
  const kit = new SceneKit();
  const falls = [];
  const rng = createRng(29);
  const rock = tiers(0x8d7f9e, 0.06);
  const grass = tiers(0x7fa08a, 0.05);
  const list = [[0.32, 62, 2, 11], [0.95, 84, 12, 9], [1.5, 54, -3, 8], [2.2, 92, 7, 14], [2.75, 60, 5, 9], [3.45, 70, -1, 12], [4.05, 96, 15, 10], [4.6, 56, 1, 8], [5.25, 78, 6, 13], [5.85, 100, 13, 9]];
  for (const [a, r, y, s] of list) {
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    const seed = rng() * 9;
    const g = turned([[-1.35, 0.02], [-1.1, 0.16], [-0.82, 0.3], [-0.76, 0.42], [-0.45, 0.58], [-0.4, 0.74], [-0.12, 0.9], [-0.05, 1], [0.02, 0.98]], 14);
    const position = g.getAttribute('position');
    for (let i = 0; i < position.count; i++) { const q = Math.atan2(position.getX(i), position.getZ(i)); const k = 1 + 0.13 * Math.sin(q * 3 + seed) + 0.07 * Math.sin(q * 7 + position.getY(i) * 5 + seed); position.setX(i, position.getX(i) * k); position.setZ(i, position.getZ(i) * k); }
    g.computeVertexNormals();
    const place = at(x, y, z, seed, [s, s * 0.95, s * 0.86]);
    kit.add(g, (p) => { const t = (p.y - y) / (s * 0.95); return t > -0.06 ? grass[1] : rock[t > -0.3 ? 2 : t > -0.75 ? 1 : 0]; }, { matrix: place });
    kit.add(turned([[-0.12, 0.93], [-0.02, 1.06], [0.05, 1.02], [0.1, 0.72], [0.13, 0.001]], 14), (_, n) => grass[n.y > 0.85 ? 2 : n.y > 0.2 ? 1 : 0], { matrix: place });
    const ground = y + s * 0.11;
    const trees = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < trees; i++) { const q = seed + (i / trees) * TAU; tree(kit, [x + Math.sin(q) * s * 0.52, ground - s * 0.03, z + Math.cos(q) * s * 0.44], s * (0.24 + rng() * 0.1), rng() < 0.6 ? LEAF : BLOSSOM, rng, 0, leaves); }
    if (s > 9.5) pagoda(kit, [x, ground, z], s * 0.17, a + Math.PI);
    if (rng() < 0.62) falls.push(at(x - Math.sin(a) * s * 0.8, y - s * 0.02, z - Math.cos(a) * s * 0.78, a + Math.PI, [s * 0.17, s * 1.5, 1]));
  }
  return { kit, falls };
}

function pagoda(kit, [x, y, z], s, yaw) {
  const m = (dy) => at(x, y + dy * s, z, yaw, s);
  const wall = tiers(0xe9d3bd, 0.04);
  const roof = tiers(0x2f7d84, 0.05);
  [[1.5, 0], [1.12, 1.35], [0.78, 2.5]].forEach(([w, dy]) => {
    kit.add(box(w * 1.5, 0.9, w * 1.2).translate(0, 0.45, 0), wall, { matrix: m(dy) });
    kit.add(new THREE.CylinderGeometry(w * 0.62, w * 1.45, 0.42, 4, 1).rotateY(Math.PI / 4).scale(1.05, 1, 0.86).translate(0, 1.08, 0), roof, { matrix: m(dy) });
  });
  kit.add(turned([[0, 0.12], [0.2, 0.16], [0.9, 0.001]], 6), 0xe0b050, { matrix: m(3.75) });
}
