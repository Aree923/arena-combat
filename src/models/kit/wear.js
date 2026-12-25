import { band, tail, torso } from './anatomy.js';
import { even } from './MeshKit.js';
import { lock, onHead } from './hair.js';

/** 服裝與頭髮的常用零件。尺寸由各設計檔決定，造型差異不在這裡處理。 */
const RAD = Math.PI / 180;
const BODY = {
  male: [[0.795, 0.02], [0.82, 0.116, 0.091, 0.099], [0.88, 0.128, 0.093, 0.111], [0.95, 0.117, 0.089, 0.094], [1.03, 0.104, 0.083, 0.081], [1.1, 0.108, 0.087, 0.081], [1.2, 0.125, 0.099, 0.089], [1.29, 0.126, 0.084, 0.084], [1.335, 0.088, 0.061, 0.067], [1.36, 0.05, 0.048]],
  female: [[0.795, 0.02], [0.82, 0.118, 0.092, 0.102], [0.88, 0.142, 0.095, 0.124], [0.93, 0.134, 0.091, 0.112], [0.99, 0.099, 0.076, 0.076], [1.05, 0.083, 0.067, 0.067], [1.11, 0.091, 0.077, 0.072], [1.18, 0.107, 0.1, 0.082], [1.225, 0.113, 0.111, 0.085], [1.28, 0.117, 0.089, 0.082], [1.325, 0.096, 0.063, 0.068], [1.355, 0.051, 0.046, 0.049]],
};
const UPPER = {
  male: [[1.0, 0.112, 0.09, 0.089], [1.05, 0.111, 0.09, 0.087], [1.13, 0.12, 0.098, 0.09], [1.21, 0.138, 0.109, 0.098], [1.27, 0.144, 0.103, 0.097], [1.315, 0.139, 0.086, 0.091], [1.345, 0.108, 0.072, 0.078], [1.365, 0.072, 0.061, 0.063]],
  female: [[1.0, 0.105, 0.083, 0.083], [1.05, 0.092, 0.076, 0.075], [1.11, 0.098, 0.084, 0.079], [1.18, 0.113, 0.106, 0.088], [1.225, 0.121, 0.12, 0.092], [1.27, 0.125, 0.104, 0.091], [1.315, 0.117, 0.08, 0.085], [1.35, 0.075, 0.061, 0.064]],
};
const grown = (keys, bulk, add = 0) => keys.map(([y, x, f = x, b = f]) => [y, x * bulk + add, f * bulk + add, b * bulk + add]);

/** 貼身底衣（含骨盆） */
export const suit = (kit, sex, color = 'inner', bulk = 1) => kit.loft(grown(BODY[sex], bulk), color, torso, { seg: 13 });
/** 骨盆：褲子與底衣不同色時使用 */
export const briefs = (kit, sex, color = 'legs', bulk = 1) => kit.loft([...grown(BODY[sex].filter(([y]) => y < 0.94), bulk, 0.004), ...grown([[0.985, 0.112, 0.085, 0.09]], bulk)], color, 'hips', { seg: 13 });
/** 上衣：由 bottom 高度開始 */
export function jacket(kit, sex, color = 'main', { bulk = 1, bottom = 1, top = 1.4, add = 0, flat = false } = {}) {
  kit.loft(grown(UPPER[sex].filter(([y]) => y >= bottom - 0.001 && y <= top), bulk, add), color, torso, { seg: 15, flat });
}
/** 某高度的上衣截面 [半寬, 前深, 後深]，用來貼合飾邊 */
export function girth(sex, y, bulk = 1) {
  const keys = UPPER[sex];
  const i = Math.max(1, keys.findIndex((k) => k[0] >= y));
  const [a, b] = [keys[i - 1], keys[i]];
  const t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((c) => (a[c] + (b[c] - a[c]) * t) * bulk);
}
export function collar(kit, height, color, trim, { r = 1, flare = 0.004 } = {}) {
  const top = 1.34 + height;
  kit.loft([[1.335, 0.066 * r, 0.06 * r, 0.064 * r], [1.34, 0.076 * r, 0.069 * r, 0.073 * r], [1.34 + height * 0.7, 0.066 * r, 0.061 * r, 0.065 * r, 0, -0.004], [top, 0.066 * r + flare, 0.061 * r + flare, 0.065 * r + flare, 0, -0.005], [top + 0.002, 0.056 * r, 0.051 * r, 0.054 * r, 0, -0.005]], color, 'chest', { seg: 13 });
  if (trim) band(kit, top - 0.013, top + 0.004, [0.064 * r + flare, 0.059 * r + flare, 0.063 * r + flare, 0, -0.005], 0.005, trim, 'chest', 13);
}
export function belt(kit, sex, color, { y = 0.955, h = 0.034, bulk = 1 } = {}) {
  const [x, f, b] = sex === 'male' ? [0.118, 0.092, 0.099] : [0.127, 0.09, 0.106];
  kit.loft([[y, x * bulk, f * bulk, b * bulk], [y + 0.002, x * bulk + 0.012, f * bulk + 0.011, b * bulk + 0.01], [y + h, x * bulk + (sex === 'male' ? 0.006 : -0.006), f * bulk + 0.007, b * bulk + (sex === 'male' ? 0.004 : -0.008)], [y + h + 0.002, x * bulk - 0.012, f * bulk - 0.008, b * bulk - 0.02]], color, 'hips', { seg: 14 });
}

/** 下襬輪廓 */
export const HEM = Object.freeze({
  round: (t) => 0.8 + 0.34 * t - Math.max(0, t - 0.86) ** 1.3 * 5,
  point: (t) => 0.8 + 0.4 * t - Math.max(0, t - 0.6) ** 1.4 * 4.2,
  square: (t) => 0.92 + 0.16 * t,
  leaf: (t) => (0.45 + 0.9 * Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.68)) * (1 - t ** 5) + 0.02,
});
/** 前方衣片跟著大腿，後方衣片跟著腰後骨鏈 */
export function hemBind(az, { share = 0.8, top = 0.97 } = {}) {
  const a = ((az % 360) + 360) % 360;
  const side = a <= 180 ? 'L' : 'R';
  if (a > 72 && a < 288) return tail(side);
  const center = a < 12 || a > 348;
  return (q) => {
    const m = Math.min(1, Math.max(0, (top - q[1]) / 0.13)) * share;
    return center ? [['hips', 1 - m], ['thighL', m / 2], ['thighR', m / 2]] : [['hips', 1 - m], [`thigh${side}`, m]];
  };
}
/** 一片下襬。az：0 為正前方、90 為左側 */
export function panel(kit, az, { y = 0.985, rx = 0.114, rz = 0.094, length = 0.4, width = 0.06, spread = 0.045, color = 'main', lining = null, stripe = null, profile = HEM.round, thick = 0.005, grow = 0, steps = 8, bind = hemBind(az), flat = false } = {}) {
  const [sx, cz] = [Math.sin(az * RAD), Math.cos(az * RAD)];
  const at = (g) => [[0, 0], [0.028, 0.3], [0.036 + spread * 0.55, 0.65], [0.04 + spread, 1]].map(([o, t]) => [sx * (rx + o + g), y - length * t, cz * (rz + o + g)]);
  const out = [sx, 0.12, cz];
  kit.strand(at(grow), width, thick, out, color, bind, { profile, steps, flat });
  if (lining) kit.strand(at(grow - thick * 2), width * 0.95, thick * 0.7, out, lining, bind, { profile: (t) => profile(t) * 1.05, steps });
  if (stripe) kit.strand(at(grow + thick * 0.9), width * 0.16, thick * 0.9, out, stripe, bind, { profile: (t) => 1 - t * 0.4, steps: steps - 2, seg: 4 });
}

/** 一枚羽毛：中脈微凸，末端圓中帶尖 */
export const feather = (kit, points, width, out, color, bind, { steps = 6, thick = 0.0045 } = {}) =>
  kit.strand(points, width, thick, out, color, bind, { profile: (t) => Math.sin(Math.min(1, t * 1.12 + 0.12) * Math.PI * 0.62) * (1 - t ** 5) + 0.03, steps, seg: 5 });
/** 火舌：由寬轉尖 */
export const tongue = (kit, points, width, color, bind, out, steps = 6) =>
  kit.strand(points, width, width * 0.42, out, color, bind, { profile: (t) => (1 - t) ** 0.8 * (1 + 0.6 * t) + 0.01, steps, seg: 5 });
/** 起稜的甲片 */
export const plate = (kit, points, width, out, color, bind, { thick = 0.013, profile = (t) => 1 + 0.12 * t - Math.max(0, t - 0.62) ** 1.4 * 3.1, steps = 5 } = {}) =>
  kit.strand(points, width, thick, out, color, bind, { profile, steps, seg: 6, flat: true });
/** 直線條：腰帶、束帶、刀柄 */
export const bar = (kit, points, r, color, bind, { z = r, out = [1, 0, 0], steps = 3, seg = 8 } = {}) => kit.strand(points, r, z, out, color, bind, { profile: even, steps, seg });
/** 圓環：在 (c) 的平面上，normal 為 'z' 或 'x' */
export function hoop(kit, c, r, tube, color, bind, { seg = 18, squash = 1, plane = 'z' } = {}) {
  const rings = Array.from({ length: seg + 1 }, (_, i) => {
    const a = (i / seg) * Math.PI * 2;
    return Array.from({ length: 5 }, (_, j) => {
      const b = (j / 5) * Math.PI * 2;
      const q = r + Math.cos(b) * tube;
      const [u, v, w] = [Math.cos(a) * q, Math.sin(a) * q * squash, Math.sin(b) * tube];
      return plane === 'z' ? [c[0] + u, c[1] + v, c[2] + w] : [c[0] + w, c[1] + v, c[2] + u];
    });
  });
  kit.grid(rings, color, bind, { caps: false });
}

/** 頭部一圈髮束。els 為 [起點, 中段, 末端] 仰角 */
export function hairRing(kit, { from = 76, count = 9, step = 26, els = [78, 34, -14], r = [1.09, 1.19, 1.15], width = 0.044, end = null, thick = 0.34, steps = 6, flip = 0, profile } = {}) {
  for (let i = 0; i < count; i++) {
    const az = from + i * step;
    const points = els.map((el, k) => onHead(az, el, r[k]));
    if (end) points.push(end(az, i));
    lock(kit, points, width, { color: (i + flip) % 2 ? 'hairDark' : 'hair', thick, steps, ...(profile && { profile }) });
  }
}
/** 裸露的肩膀：從頸側到上臂的斜方肌與三角肌，讓手臂與軀幹相連 */
export function bareShoulder(kit, a, { r = 0.038, color = 'skin' } = {}) {
  const { s, x, A } = a;
  const bind = (p) => { const m = Math.min(1, Math.max(0, (Math.abs(p[0]) - 0.085) / 0.06)); return [['chest', 1 - m], [A, m]]; };
  kit.strand([[0.03 * s, 1.355, -0.012], [0.085 * s, 1.335, -0.008], [Math.abs(x(1.31)) * 0.86 * s, 1.314, -0.002], [x(1.27) + 0.003 * s, 1.272, 0], [x(1.2), 1.2, 0]], r, r * 1.08, [0, 0, 1], color, bind, { profile: (t) => 0.85 + 0.24 * Math.sin(Math.min(1, t * 1.25) * Math.PI) - t * 0.12, steps: 9, seg: 9 });
}
