import { blend, even, taper } from './MeshKit.js';

/** 各角色共用的身體結構。服裝由各自的設計檔決定，這裡只負責比例正確、關節順暢。 */
export const SIDES = Object.freeze([['L', 1], ['R', -1]]);
export const torso = (p) => (p[1] < 1.03 ? blend('hips', 'spine', 0.98, 0.05)(p) : blend('spine', 'chest', 1.12, 0.07)(p));
/** 裙片與長擺：由腰部往下依序交給三節骨骼 */
export const tail = (side) => (p) => {
  const k = Math.min(1, Math.max(0, (0.97 - p[1]) / 0.1));
  const own = p[1] > 0.74 ? blend(`tail${side}2`, `tail${side}`, 0.82, 0.07)(p) : blend(`tail${side}3`, `tail${side}2`, 0.68, 0.07)(p);
  return [...own.map(([n, w]) => [n, w * k]), ['hips', 1 - k]];
};

export function neck(kit, r = 0.034) {
  const g = r / 0.034;
  kit.loft([[1.33, 0.041 * g, 0.036 * g, 0.04 * g], [1.375, 0.034 * g, 0.032 * g, 0.036 * g], [1.42, 0.034 * g, 0.034 * g, 0.036 * g, 0, -0.002], [1.47, 0.04, 0.04, 0.04]], 'neck', blend('chest', 'head', 1.39, 0.04), { seg: 12 });
}

/** 手臂座標與權重；shoulder 為肩寬增量，bulk 為粗細倍率 */
export function armFrame(side, s, { shoulder = 0, bulk = 1 } = {}) {
  const [A, F, H] = [`arm${side}`, `fore${side}`, `hand${side}`];
  const x = (y) => (0.148 + shoulder + ((1.31 - y) / 0.45) * 0.032) * s;
  return {
    A, F, H, s, side, x, bulk,
    ring: (y, r, z = r, dz = 0) => [y, r * bulk, z * bulk, z * bulk, x(y), dz],
    /** 上臂到肩膀的權重 */
    upper: (p) => (p[1] > 1.27 ? blend(A, 'chest', 1.335, 0.045)(p) : blend(F, A, 1.08, 0.045)(p)),
    wrist: blend(H, F, 0.87, 0.02),
  };
}

export function armSkin(kit, a, color = 'skin') {
  const R = a.ring;
  kit.loft([R(0.9, 0.021), R(0.98, 0.027, 0.028), R(1.03, 0.029, 0.03), R(1.055, 0.0275, 0.0295), R(1.08, 0.0275, 0.03), R(1.105, 0.0285, 0.03), R(1.14, 0.03, 0.031), R(1.22, 0.033, 0.035), R(1.275, 0.034, 0.037), R(1.3, 0.022, 0.025), R(1.31, 0.01)], color, a.upper, { seg: 11 });
}

/** 合身長袖：由手腕到肩膀，肘部略收 */
export function sleeve(kit, a, color, { cuff = 0.9, grow = 1 } = {}) {
  const R = (y, r, z) => a.ring(y, r * grow, (z ?? r) * grow);
  kit.loft([R(cuff, 0.024), R(cuff + 0.002, 0.034), R(0.98, 0.036), R(1.06, 0.034), R(1.1, 0.035), R(1.18, 0.0385), R(1.26, 0.044, 0.046), R(1.315, 0.042, 0.046), R(1.345, 0.022, 0.03)], color, a.upper, { seg: 12 });
}

/** 握拳的手：手指繞過沿 Z 軸的握把（中心在手骨下方 4.5 公分） */
export function hand(kit, a, { palm = 'inner', tips = 'skin', size = 1 } = {}) {
  const { s, H, x } = a;
  const hx = x(0.86);
  const g = size;
  kit.loft([[0.812, 0.007, 0.026, 0.024, hx + 0.022 * s, 0.003], [0.826, 0.011, 0.036, 0.031, hx + 0.021 * s, 0.003], [0.85, 0.0165, 0.034, 0.03, hx + 0.011 * s, 0.002], [0.875, 0.02, 0.023, 0.023, x(0.87)], [0.9, 0.024, 0.026, 0.026, x(0.89)]].map((r) => [r[0], r[1] * g, r[2] * g, r[3] * g, r[4], r[5]]), palm, a.wrist, { seg: 10 });
  const finger = (t) => (t < 0.5 ? palm : tips);
  [0.031, 0.0125, -0.006, -0.0235].forEach((z0, k) => {
    const z = z0 * g;
    const f = [1, 1.04, 1, 0.9][k] * g;
    kit.strand([[hx + 0.02 * s, 0.845, z], [hx + 0.0265 * s, 0.818, z], [hx + 0.015 * s, 0.7925, z], [hx - 0.008 * s, 0.7885, z], [hx - 0.0235 * s, 0.804, z], [hx - 0.0225 * s, 0.824, z]], 0.0092 * f, 0.0088 * f, [0, 0, 1], finger, H, { profile: (t) => 1.04 - t * 0.22 - Math.max(0, t - 0.9) * 4, steps: 4, seg: 5 });
  });
  kit.strand([[hx + 0.006 * s, 0.866, 0.026], [hx - 0.012 * s, 0.85, 0.04], [hx - 0.026 * s, 0.832, 0.036], [hx - 0.027 * s, 0.815, 0.02]], 0.0098 * g, 0.0095 * g, [0, 0, 1], finger, H, { profile: (t) => 1.08 - t * 0.28 - Math.max(0, t - 0.9) * 4, steps: 3, seg: 5 });
}

/** 腿部座標與權重 */
export function legFrame(side, s, { bulk = 1 } = {}) {
  const [T, S, F] = [`thigh${side}`, `shin${side}`, `foot${side}`];
  const x = (y) => (0.078 + Math.max(0, 0.86 - y) * 0.016) * s;
  const knee = blend(S, T, 0.48, 0.05);
  return {
    T, S, F, s, side, x, knee, bulk,
    ring: (y, r, front = r, back = front, dz = 0) => [y, r * bulk, front * bulk, back * bulk, x(y), dz],
    hip: (p) => (p[1] > 0.78 ? blend(T, 'hips', 0.85, 0.05)(p) : knee(p)),
    ankle: blend(F, S, 0.1, 0.04),
  };
}

export function legSkin(kit, l, color) {
  const R = l.ring;
  kit.loft([R(0.3, 0.04, 0.038, 0.05, -0.006), R(0.4, 0.044, 0.042, 0.05, -0.005), R(0.44, 0.0415, 0.046, 0.041), R(0.48, 0.042, 0.049, 0.04), R(0.53, 0.046, 0.05, 0.046), R(0.6, 0.055, 0.058, 0.056), R(0.68, 0.064, 0.067, 0.065), R(0.75, 0.07, 0.073, 0.072), R(0.81, 0.073, 0.076, 0.08), R(0.86, 0.055, 0.06, 0.06)], color, l.hip, { seg: 12 });
}

/** 長褲；flare 為褲管寬鬆程度 */
export function trouser(kit, l, color, { flare = 0, bottom = 0.3 } = {}) {
  const R = (y, r, f, b, dz) => l.ring(y, r + flare * Math.min(1, (0.8 - y) * 3) * (y < 0.4 ? 0.7 : 1), f + flare, b + flare, dz);
  kit.loft([R(bottom, 0.045, 0.046, 0.05), R(0.4, 0.052, 0.054, 0.056, -0.004), R(0.48, 0.051, 0.056, 0.05), R(0.6, 0.061, 0.065, 0.064), R(0.72, 0.071, 0.075, 0.076), R(0.82, 0.077, 0.082, 0.092), R(0.89, 0.058, 0.066, 0.076)], color, l.hip, { seg: 13 });
}

/** 靴身與鞋；top 為靴口高度 */
export function boot(kit, l, { top = 0.43, color = 'boots', cuff = 'trim', heel = true, thick = 0, foot = 1 } = {}) {
  const R = l.ring;
  const shaft = [R(0.055, 0.031, 0.035, 0.038), R(0.095, 0.027, 0.031, 0.034), R(0.14, 0.028, 0.031, 0.036, -0.002), R(0.19, 0.034, 0.034, 0.046, -0.004), R(0.25, 0.042, 0.038, 0.058, -0.008), R(0.3, 0.0455, 0.041, 0.062, -0.009), R(0.35, 0.0455, 0.044, 0.057, -0.007), R(0.4, 0.047, 0.05, 0.05, -0.003)].filter(([y]) => y < top - 0.02);
  const last = shaft.at(-1);
  shaft.push([top, last[1] + 0.004, last[2] + 0.005, last[3] + 0.002, l.x(top), last[5]], [top + 0.002, last[1] - 0.009, last[2] - 0.008, last[3] - 0.008, l.x(top), last[5]]);
  kit.loft(shaft, color, l.ankle, { seg: 12 });
  const rim = (y, g) => [y, last[1] + g, last[2] + g, last[3] + g, l.x(y), last[5]];
  if (cuff) kit.loft([rim(top - 0.022, -0.002), rim(top - 0.02, 0.0095), rim(top - 0.002, 0.0105), rim(top + 0.001, -0.002)], cuff, l.S, { seg: 12 });
  const x = l.x(0.06);
  const w = foot * l.bulk;
  kit.strand([[x, 0.062 + thick, -0.05], [x, 0.058 + thick, -0.01], [x, 0.043 + thick, 0.05], [x, 0.031 + thick, 0.1], [x, 0.027 + thick, 0.15]], 0.033 * w, 0.029 * w, [0, 1, 0], color, l.F, { profile: (t) => 0.86 + 0.32 * Math.sin(t * Math.PI) - t ** 6 * 0.5, steps: 8, seg: 10 });
  kit.strand([[x, 0.034 - (heel ? 0 : 0.02), -0.045], [x, 0.03 - (heel ? 0 : 0.016), -0.01], [x, 0.012, 0.045], [x, 0.007, 0.1], [x, 0.009, 0.152]].map(([a, y, z]) => [a, y + thick * 0.55, z]), 0.036 * w, 0.007 + thick * 0.55, [0, 1, 0], 'sole', l.F, { profile: (t) => 0.8 + 0.32 * Math.sin(t * Math.PI) - t ** 6 * 0.42, steps: 8, seg: 8 });
  if (heel) kit.loft([[0, 0.013, 0.012, 0.014, x, -0.044], [0.04, 0.023, 0.026, 0.024, x, -0.038]], 'sole', l.F, { seg: 8 });
  return { x, top, rim };
}

/** 環狀飾邊：貼合前一層截面並外擴 grow */
export function band(kit, y0, y1, [rx, front, back, cx = 0, cz = 0], grow, color, bind, seg = 14) {
  const r = (y, g) => [y, rx + g, front + g, back + g, cx, cz];
  kit.loft([r(y0, -0.004), r(y0 + 0.0015, grow), r(y1 - 0.0015, grow), r(y1, -0.004)], color, bind, { seg });
}

/** 沿身體表面的細飾條 */
export const piping = (kit, points, color, bind, { width = 0.005, thick = 0.005, out = [0, 0, 1], steps = 8 } = {}) =>
  kit.strand(points, width, thick, out, color, bind, { profile: even, steps, seg: 5 });

export { taper };
