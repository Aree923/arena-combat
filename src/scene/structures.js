import * as THREE from 'three';
import { SceneKit, at, beam, box, tiers, turned } from './sceneKit.js';

const TAU = Math.PI * 2;
export const COLORS = Object.freeze({ stone: 0xd9c8b4, stoneDark: 0xa68f8a, red: 0xb8473a, wood: 0x6e3b36, teal: 0x2f7d84, gold: 0xe0b050, flag: 0x2c6f7c, flagRed: 0xa63c3a, paper: 0xffe2a6 });
const GATES = 4;
const SLOTS = 16;
export const GATE_RADIUS = 18.9;
const COLUMN_RADIUS = 19.1;

/** 平台邊緣：戰鬥範圍外抬高的兩階，以及向下收束的岩座 */
function platform(kit, radius) {
  const stone = tiers(COLORS.stone, 0.045);
  const ring = (r0, r1, y0, y1, colors, segments = 96) => kit.add(turned([[y0 - 0.02, r1], [y1, r1], [y1, r0], [y0, r0]], segments), (p, n) => (n.y > 0.5 ? colors[2] : Math.floor((Math.atan2(p.x, p.z) / TAU + 0.5) * segments) % 4 ? colors[1] : colors[0]));
  ring(16.35, 18.05, 0, 0.24, stone);
  ring(17.95, radius, 0.1, 0.48, stone);
  // 岩座：越往下越窄，層次分明
  const rock = tiers(COLORS.stoneDark, 0.06);
  const g = turned([[-11.5, 0.3], [-9.6, 4.2], [-7.4, 7.6], [-6.9, 10.6], [-4.6, 13.2], [-4.2, 16.2], [-2.0, 18.4], [-1.7, 20.4], [-0.55, radius + 0.25], [0.3, radius + 0.35], [0.44, radius]], 40);
  const position = g.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (y > -0.6) continue;
    const a = Math.atan2(x, z);
    const k = 1 + 0.09 * Math.sin(a * 7 + y * 1.7) + 0.05 * Math.sin(a * 17 - y * 2.3);
    position.setXYZ(i, x * k, y + 0.35 * Math.sin(a * 9 + y), z * k);
  }
  g.computeVertexNormals();
  kit.add(g, (p) => (p.y > -0.5 ? stone[0] : rock[p.y > -3.2 ? 2 : p.y > -6.4 ? 1 : 0]));
}

function column(kit, yaw) {
  const [x, z] = [Math.sin(yaw) * COLUMN_RADIUS, Math.cos(yaw) * COLUMN_RADIUS];
  const m = (y = 0.48) => at(x, y, z, yaw);
  const stone = tiers(COLORS.stone, 0.05);
  kit.add(box(1.35, 0.34, 1.35), stone, { matrix: m(0.65) });
  kit.add(turned([[0.8, 0.62], [0.96, 0.62], [1.06, 0.46], [2.4, 0.4], [3.6, 0.37], [3.7, 0.5], [3.84, 0.52], [3.9, 0.001]], 10), stone, { matrix: at(x, 0, z, yaw) });
  kit.add(turned([[2.1, 0.44], [2.14, 0.475], [2.32, 0.47], [2.36, 0.43]], 10), COLORS.gold, { matrix: at(x, 0, z, yaw) });
  // 火盆
  kit.add(turned([[3.88, 0.2], [3.98, 0.22], [4.12, 0.5], [4.32, 0.62], [4.36, 0.62], [4.3, 0.5], [4.2, 0.001]], 10), tiers(0x5b4650, 0.05), { matrix: at(x, 0, z, yaw) });
  // 旗桿：朝場內伸出
  const inward = [-Math.sin(yaw), -Math.cos(yaw)];
  kit.add(beam([[x + inward[0] * 0.35, 3.42, z + inward[1] * 0.35], [x + inward[0] * 0.62, 3.46, z + inward[1] * 0.62]], 0.09, 0.09, { steps: 1 }), COLORS.gold);
  const side = [Math.cos(yaw), -Math.sin(yaw)];
  kit.add(beam([-0.62, 0.62].map((k) => [x + inward[0] * 0.6 + side[0] * k, 3.46, z + inward[1] * 0.6 + side[1] * k]), 0.07, 0.07, { steps: 1 }), COLORS.wood);
}

/** 朱紅門樓：兩柱、雙樑、翹簷。四個方位各一座，也是玩家辨認方向的地標 */
function gate(kit, yaw) {
  const m = at(Math.sin(yaw) * GATE_RADIUS, 0.48, Math.cos(yaw) * GATE_RADIUS, yaw);
  const red = tiers(COLORS.red, 0.045);
  const roof = tiers(COLORS.teal, 0.05);
  const put = (g, color, x = 0, y = 0, z = 0) => kit.add(g, color, { matrix: m.clone().multiply(at(x, y, z)) });
  for (const s of [-1, 1]) {
    put(turned([[0, 0.72], [0.3, 0.72], [0.42, 0.58], [0.7, 0.54], [0.72, 0.001]], 10), tiers(COLORS.stone, 0.05), s * 2.75);
    put(turned([[0.7, 0.42], [3.4, 0.38], [6.1, 0.34], [6.12, 0.001]], 12), red, s * 2.75);
    for (const y of [0.78, 4.45]) put(turned([[y, 0.4], [y + 0.02, 0.45], [y + 0.2, 0.445], [y + 0.22, 0.38]], 12), COLORS.gold, s * 2.75);
    put(box(0.5, 0.46, 0.62), red, s * 3.55, 4.86);
  }
  put(beam([[-3.9, 4.86, 0], [0, 4.86, 0], [3.9, 4.86, 0]], 0.34, 0.42, { steps: 2 }), red);
  put(box(1.05, 1.0, 0.3), COLORS.wood, 0, 5.5);
  put(box(0.8, 0.76, 0.36), COLORS.gold, 0, 5.5);
  put(new THREE.OctahedronGeometry(0.27).scale(1, 1.1, 0.8), COLORS.teal, 0, 5.5);
  const sweep = (y, half, lift) => [[-half, y + lift, 0], [-half * 0.62, y + lift * 0.16, 0], [0, y, 0], [half * 0.62, y + lift * 0.16, 0], [half, y + lift, 0]];
  put(beam(sweep(6.16, 4.35, 0.42), 0.52, 0.34), red);
  put(beam(sweep(6.48, 4.85, 0.62), 1.15, 0.26), roof);
  put(beam(sweep(6.7, 4.6, 0.66), 0.5, 0.26), roof);
  for (const s of [-1, 1]) put(new THREE.OctahedronGeometry(0.26), COLORS.gold, s * 4.75, 7.3);
}

/** 柱間欄杆 */
function fence(kit, from, to) {
  const point = (a, y, r = COLUMN_RADIUS) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const span = [0, 0.25, 0.5, 0.75, 1].map((t) => from + (to - from) * t);
  for (const [y, h] of [[1.16, 0.12], [0.74, 0.08]]) kit.add(beam(span.map((a) => point(a, y)), 0.14, h, { steps: 6 }), y > 1 ? COLORS.red : COLORS.wood);
  for (const a of span.slice(1, -1)) kit.add(box(0.16, 0.8, 0.16), tiers(COLORS.wood, 0.03), { matrix: at(...point(a, 0.86), a) });
}

/** @returns {{kit:SceneKit, flames:THREE.Vector3[], lanterns:THREE.Matrix4[], banners:number[]}} */
export function buildStructures(radius) {
  const kit = new SceneKit();
  platform(kit, radius);
  const flames = [];
  const banners = [];
  const angles = Array.from({ length: SLOTS }, (_, i) => (i / SLOTS) * TAU);
  const isGate = (i) => i % (SLOTS / GATES) === 0;
  angles.forEach((a, i) => {
    if (isGate(i)) { gate(kit, a); return; }
    column(kit, a);
    flames.push(new THREE.Vector3(Math.sin(a) * COLUMN_RADIUS, 4.28, Math.cos(a) * COLUMN_RADIUS));
    banners.push(a);
  });
  const margin = (i) => (isGate(((i % SLOTS) + SLOTS) % SLOTS) ? 0.205 : 0.034);
  for (let i = 0; i < SLOTS; i++) fence(kit, angles[i] + margin(i), angles[i] + TAU / SLOTS - margin(i + 1));
  return { kit, flames, banners };
}

/** 旗面：上緣固定，越往下擺動越大。紋樣是貼在兩面的薄片，跟著同一組權重擺動 */
export function buildBanners(angles) {
  const kit = new SceneKit();
  const extra = (p) => Math.max(0, (3.42 - p.y) / 2.4);
  angles.forEach((yaw, i) => {
    const r = COLUMN_RADIUS - 0.6;
    const matrix = at(Math.sin(yaw) * r, 0, Math.cos(yaw) * r, yaw);
    const add = (g, color) => kit.add(g, color, { matrix, flat: false, extra });
    const cloth = new THREE.PlaneGeometry(1.04, 2.0, 2, 8);
    const position = cloth.getAttribute('position');
    for (let k = 0; k < position.count; k++) if (position.getY(k) < -0.99) position.setY(k, -1 - 0.34 * (1 - Math.abs(position.getX(k)) / 0.52)); // 下緣收成尖角
    add(cloth.translate(0, 2.42, 0), tiers(i % 3 === 1 ? COLORS.flagRed : COLORS.flag, 0.035));
    for (const z of [-0.022, 0.022]) {
      for (const x of [-0.45, 0.45]) add(new THREE.PlaneGeometry(0.07, 1.98, 1, 8).translate(x, 2.42, z), COLORS.gold);
      add(new THREE.PlaneGeometry(1.0, 0.12, 2, 1).translate(0, 3.3, z), COLORS.gold);
      add(new THREE.RingGeometry(0.2, 0.27, 4, 1).scale(1, 1.35, 1).translate(0, 2.52, z), COLORS.gold);
      add(new THREE.CircleGeometry(0.12, 4).scale(1, 1.35, 1).translate(0, 2.52, z), COLORS.paper);
    }
  });
  return kit;
}
