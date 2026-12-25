import { SIDES, armFrame, armSkin, band, boot, hand, legFrame, legSkin, neck, piping, tail, torso } from '../kit/anatomy.js';
import { chain, even } from '../kit/MeshKit.js';
import { bang, lock, onHead, scalp } from '../kit/hair.js';

/** 72 戰歌・蕾雅：左肩層疊尖甲、寬腰甲、及腰長髮與右側單辮、後腰長旗。挺拔、氣勢外放 */
const SHOULDER = 0.012;
const p = (...v) => v;
const MANE = [[0, 1.42, -0.155], [0, 1.22, -0.185], [0, 1.03, -0.185]];

function hair(kit) {
  scalp(kit, { front: 50, low: -30 });
  // 中分高瀏海，往兩側弧形落下
  for (const s of [1, -1]) {
    lock(kit, [onHead(4 * s, 62, 1.08), onHead(16 * s, 52, 1.22), onHead(38 * s, 30, 1.21), onHead(50 * s, 6, 1.14), onHead(48 * s, -8, 1.1)], 0.03, { profile: bang, steps: 9 });
    lock(kit, [onHead(6 * s, 70, 1.08), onHead(34 * s, 54, 1.2), onHead(58 * s, 24, 1.2), onHead(66 * s, -8, 1.15), onHead(62 * s, -34, 1.08)], 0.03, { profile: bang, steps: 9, color: 'hairDark' });
  }
  lock(kit, [onHead(-4, 66, 1.08), onHead(-2, 48, 1.21), onHead(-10, 30, 1.18), onHead(-18, 16, 1.1)], 0.016, { profile: bang, steps: 7 });
  // 頂部與側面往後披
  for (let i = 0; i < 9; i++) { const az = 76 + i * 26; lock(kit, [onHead(az, 78, 1.1), onHead(az, 42, 1.21), onHead(az, 4, 1.21), onHead(az, -30, 1.1)], 0.045, { color: i % 2 ? 'hair' : 'hairDark', thick: 0.34, steps: 6 }); }
  // 及腰長髮：兩層、末端尖束分岔
  const bind = chain([['head', 1.55], ...MANE.map((q, i) => [`mane${i + 1}`, q[1]])]);
  const strandAt = (x, end, w, color, z) => lock(kit, [p(x * 0.7, 1.655, -0.085), p(x * 1.05, 1.55, -0.148 + z), p(x * 1.2, 1.4, -0.165 + z), p(x * 1.35, 1.2, -0.178 + z), p(x * 1.25, end, -0.172 + z)], w, { color, bind, thick: 0.34, steps: 10, out: [x * 1.5, 0, -1], profile: (t) => (0.6 + 0.55 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.75)) * (1 - t ** 3.5) + 0.02 });
  [[-0.085, 0.99], [-0.045, 0.9], [0, 0.86], [0.045, 0.92], [0.085, 1.0]].forEach(([x, end]) => strandAt(x, end, 0.044, 'hairDark', 0.012));
  [[-0.105, 1.06], [-0.066, 0.94], [-0.022, 0.97], [0.024, 0.9], [0.066, 0.98], [0.106, 1.07]].forEach(([x, end]) => strandAt(x, end, 0.034, 'hair', -0.012));
  // 右側編辮：交錯的髮結與金屬扣
  const braid = chain([['head', 1.5], ['braid1', 1.43], ['braid2', 1.28]]);
  for (let i = 0; i < 8; i++) { const t = i / 7; const y = 1.47 - t * 0.29; const x = -0.106 + 0.012 * Math.sin(t * 3); const g = 1 - t * 0.35; kit.blob([x + (i % 2 ? 0.005 : -0.005), y, 0.078 + t * 0.026], [0.0165 * g, 0.026 * g, 0.0145 * g], i % 2 ? 'hair' : 'hairDark', braid, { seg: 7, rows: 4, vt: () => 0.6 }); }
  kit.blob([-0.104, 1.165, 0.105], [0.0125, 0.014, 0.0125], 'metal', 'braid2', { seg: 8, rows: 4 });
  lock(kit, [p(-0.104, 1.158, 0.105), p(-0.103, 1.125, 0.108), p(-0.1, 1.09, 0.106)], 0.011, { bind: 'braid2', thick: 0.7, steps: 4 });
  // 額冠
  kit.strand([onHead(36, 38, 1.24), onHead(18, 36, 1.24), onHead(0, 32, 1.245), onHead(-18, 36, 1.24), onHead(-36, 38, 1.24)], 0.0065, 0.005, (c) => [c[0], 0, c[2]], 'metal', 'head', { profile: even, steps: 10, seg: 5 });
  kit.rock(onHead(0, 33, 1.27), [0.012, 0.02, 0.008], 'trim', 'head', { seg: 5 });
}

/** 甲片：中央起稜的彎曲板 */
const plate = (kit, points, width, out, color, bind, o = {}) => kit.strand(points, width, 0.013, out, color, bind, { profile: (t) => 1 + 0.12 * t - Math.max(0, t - 0.62) ** 1.4 * 3.1, steps: 6, seg: 6, twist: 0, flat: true, ...o });

function armour(kit) {
  kit.loft([[0.795, 0.02], [0.82, 0.12, 0.094, 0.104], [0.88, 0.144, 0.096, 0.126], [0.93, 0.136, 0.092, 0.114], [0.99, 0.102, 0.078, 0.078], [1.05, 0.087, 0.07, 0.069], [1.11, 0.094, 0.079, 0.074], [1.18, 0.11, 0.101, 0.084], [1.225, 0.117, 0.113, 0.087], [1.28, 0.121, 0.091, 0.084], [1.325, 0.098, 0.064, 0.07], [1.355, 0.052, 0.047, 0.05]], 'inner', torso, { seg: 13 });
  // 紅黑短戰衣
  kit.loft([[1.09, 0.1, 0.086, 0.081], [1.15, 0.109, 0.1, 0.087], [1.19, 0.121, 0.119, 0.094], [1.225, 0.128, 0.124, 0.096], [1.27, 0.133, 0.107, 0.096], [1.31, 0.126, 0.084, 0.09], [1.345, 0.082, 0.064, 0.068]], 'main', torso, { seg: 15 });
  // 胸甲與中央戰紋
  for (const [, s] of SIDES) kit.strand([[0.006 * s, 1.205, 0.129], [0.052 * s, 1.222, 0.128], [0.098 * s, 1.262, 0.084], [0.116 * s, 1.31, 0.03]], 0.033, 0.011, [0.35 * s, 0, 1], 'metal', torso, { profile: (t) => 0.8 + 0.5 * Math.sin(t * Math.PI) - t * 0.3, steps: 7, seg: 6 });
  kit.rock([0, 1.232, 0.136], [0.016, 0.026, 0.01], 'trim', 'chest', { seg: 6 });
  piping(kit, [[-0.05, 1.335, 0.066], [0, 1.29, 0.1], [0.05, 1.335, 0.066]], 'trim', 'chest', { width: 0.008, thick: 0.006, steps: 6 });
  // 束腰板甲
  kit.loft([[1.0, 0.1, 0.078, 0.078], [1.002, 0.107, 0.087, 0.084], [1.05, 0.0945, 0.079, 0.077], [1.095, 0.103, 0.092, 0.084], [1.097, 0.094, 0.082, 0.076]], 'metal', torso, { seg: 12, flat: true });
  for (const x of [-0.032, 0, 0.032]) piping(kit, [[x * 1.1, 1.092, 0.094 - Math.abs(x) * 0.3], [x * 0.9, 1.05, 0.082 - Math.abs(x) * 0.3], [x * 1.1, 1.004, 0.09 - Math.abs(x) * 0.3]], 'trim', torso, { width: 0.004, thick: 0.004, steps: 4 });
  kit.loft([[1.338, 0.064, 0.058, 0.062], [1.342, 0.074, 0.067, 0.07], [1.4, 0.063, 0.057, 0.061, 0, -0.004], [1.402, 0.053, 0.047, 0.05, 0, -0.004]], 'main', 'chest', { seg: 12 });
  band(kit, 1.388, 1.404, [0.064, 0.058, 0.062, 0, -0.004], 0.0045, 'metal', 'chest', 12);
  // 腰甲：兩側各三片，越外側越長，跟著大腿
  kit.loft([[0.955, 0.128, 0.09, 0.108], [0.958, 0.142, 0.103, 0.119], [0.998, 0.114, 0.09, 0.09], [1.001, 0.1, 0.077, 0.077]], 'trim', 'hips', { seg: 14 });
  kit.rock([0, 0.977, 0.102], [0.03, 0.024, 0.011], 'metal', 'hips', { seg: 6 });
  for (const [side, s] of SIDES) [[44, 0.21, 0.064], [78, 0.28, 0.074], [114, 0.25, 0.068]].forEach(([az, l, w], k) => {
    const a = (az * Math.PI) / 180;
    const [sx, cz] = [Math.sin(a) * s, Math.cos(a)];
    const bind = (q) => { const m = Math.min(1, Math.max(0, (0.965 - q[1]) / 0.12)); return [['hips', 1 - m * 0.72], [`thigh${side}`, m * 0.72]]; };
    const at = (g, d) => [[sx * (0.13 + g), 0.965, cz * (0.106 + g)], [sx * (0.172 + g), 0.9, cz * (0.148 + g)], [sx * (0.2 + g), 0.965 - (l - d) * 0.65, cz * (0.166 + g)], [sx * (0.21 + g), 0.965 - l + d, cz * (0.172 + g)]];
    plate(kit, at(0, 0), w, [sx, 0.25, cz], 'metal', bind);
    kit.strand(at(0.01, 0.045), w * 0.42, 0.006, [sx, 0.25, cz], k === 1 ? 'trim' : 'main', bind, { profile: (t) => 0.9 - Math.max(0, t - 0.5) * 1.6, steps: 5, seg: 4 });
  });
  kit.loft([[0.76, 0.02], [0.8, 0.12, 0.099, 0.108], [0.87, 0.146, 0.1, 0.13], [0.95, 0.128, 0.088, 0.104]], 'main', 'hips', { seg: 12 });
  // 後腰兩條長旗，前方短布
  for (const [side, s] of SIDES) {
    const banner = [[0.045 * s, 0.965, -0.112], [0.062 * s, 0.84, -0.16], [0.078 * s, 0.64, -0.2], [0.095 * s, 0.4, -0.23]];
    kit.strand(banner, 0.062, 0.005, [0.2 * s, 0.1, -1], 'trim', tail(side), { profile: (t) => 0.8 + 0.3 * t - Math.max(0, t - 0.82) ** 1.2 * 6, steps: 9 });
    kit.strand(banner.map(([x, y, z]) => [x * 1.02, y, z - 0.005]), 0.02, 0.004, [0.2 * s, 0.1, -1], 'main', tail(side), { profile: (t) => 1 - t * 0.5, steps: 7, seg: 4 });
  }
  kit.strand([[0, 0.965, 0.1], [0, 0.88, 0.125], [0, 0.74, 0.135]], 0.045, 0.005, [0, 0.1, 1], 'trim', (q) => { const m = Math.min(1, Math.max(0, (0.95 - q[1]) / 0.2)); return [['hips', 1 - m * 0.8], ['thighL', m * 0.4], ['thighR', m * 0.4]]; }, { profile: (t) => 1 - Math.max(0, t - 0.5) * 1.9, steps: 6 });
}

function pauldrons(kit) {
  // 左肩：三層板甲加兩根外翹長刺
  const x = 0.15 + SHOULDER;
  const A = 'armL';
  [[1.372, 0.088, 0.004, 'metal'], [1.32, 0.106, 0.026, 'main'], [1.264, 0.102, 0.042, 'metal']].forEach(([y, r, out, color], k) => {
    kit.loft([[y - 0.048, r * 0.84, r * 0.92, r * 0.92, x + out + 0.012], [y - 0.045, r * 0.98, r * 1.05, r * 1.05, x + out + 0.012], [y - 0.005, r * 0.9, r * 0.98, r * 0.98, x + out + 0.004], [y + 0.028, r * 0.56, r * 0.64, r * 0.64, x + out - 0.006], [y + 0.04, r * 0.16, r * 0.2, r * 0.2, x + out - 0.012]], color, A, { seg: 9, flat: true });
    if (k !== 1) band(kit, y - 0.05, y - 0.036, [r * 0.97, r * 1.04, r * 1.04, x + out + 0.012], 0.003, 'trim', A, 12);
  });
  for (const [z, l, h] of [[0.028, 0.15, 0.13], [-0.038, 0.19, 0.17]]) kit.strand([[x + 0.03, 1.36, z], [x + 0.085, 1.4, z * 1.2], [x + l * 0.8, 1.38 + h * 0.6, z * 1.4], [x + l, 1.39 + h, z * 1.6]], 0.03, 0.026, [0, 0, 1], 'metal', A, { profile: (t) => 1.05 - t * 1.03, steps: 6, seg: 5, flat: true });
  // 右肩：單片小甲
  kit.loft([[1.265, 0.05, 0.056, 0.056, -x - 0.012], [1.268, 0.061, 0.068, 0.068, -x - 0.012], [1.315, 0.058, 0.064, 0.064, -x - 0.004], [1.352, 0.028, 0.034, 0.034, -x + 0.008]], 'metal', 'armR', { seg: 9, flat: true });
  band(kit, 1.262, 1.276, [0.06, 0.067, 0.067, -x - 0.012], 0.003, 'trim', 'armR', 12);
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.05 });
    const { ring: R, x, F, H } = a;
    armSkin(kit, a);
    band(kit, 1.16, 1.186, [0.033, 0.034, 0.034, x(1.17)], 0.0045, 'trim', a.A, 12);
    // 鎧甲護臂，肘側尖起
    kit.loft([R(0.9, 0.031), R(0.902, 0.046, 0.05), R(0.95, 0.045, 0.048), R(1.0, 0.041, 0.043), R(1.045, 0.043, 0.045), R(1.047, 0.03)], 'main', F, { seg: 9, flat: true });
    band(kit, 0.896, 0.914, [0.044, 0.048, 0.048, x(0.905)], 0.004, 'trim', F, 12);
    kit.strand([[x(0.92) + 0.045 * s, 0.915, 0], [x(1.0) + 0.049 * s, 1.0, -0.006], [x(1.06) + 0.062 * s, 1.09, -0.02]], 0.027, 0.011, [s, 0, 0], 'metal', F, { profile: (t) => 1 - t * 0.92, steps: 5, seg: 5, flat: true });
    hand(kit, a, { palm: 'inner', tips: 'inner', size: 1.02 });
    kit.rock([x(0.86) + 0.031 * s, 0.846, 0.004], [0.009, 0.02, 0.03], 'metal', H, { seg: 6 });
    const l = legFrame(side, s, { bulk: 1.02 });
    legSkin(kit, l, 'legs');
    band(kit, 0.688, 0.71, [0.066, 0.07, 0.068, l.x(0.7)], 0.004, 'trim', l.T, 12);
    boot(kit, l, { top: 0.46, cuff: 'trim', foot: 1.04 });
    // 護膝與脛甲：中央起稜
    kit.strand([[l.x(0.43), 0.42, 0.058], [l.x(0.48), 0.49, 0.074], [l.x(0.55), 0.575, 0.082]], 0.04, 0.015, [0, 0.1, 1], 'metal', l.S, { profile: (t) => 1.05 - t * 1.0, steps: 4, seg: 6, flat: true });
    kit.strand([[l.x(0.42), 0.425, 0.058], [l.x(0.3), 0.3, 0.046], [l.x(0.16), 0.165, 0.04], [l.x(0.09), 0.09, 0.05]], 0.034, 0.012, [0, 0, 1], 'metal', l.ankle, { profile: (t) => 1 - t * 0.35, steps: 6, seg: 6, flat: true });
    kit.strand([[l.x(0.06), 0.074, 0.03], [l.x(0.06), 0.062, 0.08], [l.x(0.06), 0.044, 0.13], [l.x(0.06), 0.026, 0.168]], 0.034, 0.012, [0, 1, 0.2], 'metal', l.F, { profile: (t) => 0.95 - t ** 3 * 0.7, steps: 4, seg: 6, flat: true });
  }
}

/** 戰歌斧：前方巨刃、後方鉤刃，柄上纏布 */
function axe(kit) {
  kit.strand([[0, 0, -0.3], [0, 0, 0.4], [0, 0, 1.12]], 0.0165, 0.0175, [1, 0, 0], 'inner', 'root', { profile: even, steps: 3, seg: 8 });
  for (const [a, b] of [[-0.09, 0.09], [0.3, 0.42]]) kit.strand([[0, 0, a], [0, 0, (a + b) / 2], [0, 0, b]], 0.0195, 0.0205, [1, 0, 0], 'trim', 'root', { profile: even, steps: 3, seg: 8 });
  for (const z of [-0.29, 0.8, 1.1]) kit.strand([[0, 0, z - 0.022], [0, 0, z], [0, 0, z + 0.022]], 0.028, 0.029, [1, 0, 0], 'metal', 'root', { profile: (t) => 0.8 + 0.3 * Math.sin(t * Math.PI), steps: 3, seg: 8 });
  kit.strand([[0, 0, 1.11], [0, 0, 1.17], [0, 0, 1.25]], 0.024, 0.014, [1, 0, 0], 'metal', 'root', { profile: (t) => 1.05 - t, steps: 3, seg: 4, flat: true });
  // 斧面：由柄往外展開成新月；[-Y 為前方]
  const crescent = (s, reach, half, mid) => {
    const rows = [[0.012, 0.1, 0.018], [reach * 0.42, half * 0.45, 0.017], [reach * 0.78, half * 0.82, 0.011], [reach, half, 0.0014]];
    kit.grid(rows.map(([y, h, d], i) => { const c = i === 3 ? 0.04 : 0; return [[0, (y - c * 0.9) * s, mid + h], [d, y * s, mid + h * 0.5], [d, (y + c * 0.25) * s, mid], [d, y * s, mid - h * 0.5], [0, (y - c * 0.9) * s, mid - h], [-d, y * s, mid - h * 0.5], [-d, (y + c * 0.25) * s, mid], [-d, y * s, mid + h * 0.5]]; }), (t) => (t > 0.67 ? 'light' : 'metal'), 'root', { flat: true });
    for (const x of [1, -1]) kit.strand([[0.0175 * x, reach * 0.3 * s, mid + half * 0.22], [0.0165 * x, reach * 0.55 * s, mid], [0.0175 * x, reach * 0.3 * s, mid - half * 0.22]], 0.011, 0.004, [x, 0, 0], 'trim', 'root', { profile: (t) => 0.5 + Math.sin(t * Math.PI) * 0.7, steps: 5, seg: 4 });
  };
  crescent(-1, 0.29, 0.24, 0.95);
  crescent(1, 0.15, 0.11, 0.96);
}

export const LEIA = Object.freeze({
  shoulder: SHOULDER, scale: 1.03,
  bones: [...MANE.map((q, i) => [`mane${i + 1}`, i ? `mane${i}` : 'head', q]), ['braid1', 'head', [-0.106, 1.44, 0.082]], ['braid2', 'braid1', [-0.104, 1.3, 0.094]]],
  flow: [
    { bones: ['mane1', 'mane2', 'mane3'], gain: 0.7, offset: 0.5, avoid: 'back' },
    { bones: ['braid1', 'braid2'], gain: 0.3, offset: 1.4, avoid: 'front' },
  ],
  weapons: { right: axe }, hair,
  body: (kit) => { neck(kit, 0.035); armour(kit); pauldrons(kit); limbs(kit); },
});
