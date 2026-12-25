import { SIDES, armFrame, armSkin, band, boot, hand, legFrame, legSkin, neck, piping, torso } from '../kit/anatomy.js';
import { chain } from '../kit/MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, bareShoulder, briefs, hairRing, hoop, jacket, panel, suit, tongue } from '../kit/wear.js';

/** 58 焰舞・莉娜：雙丸子短髮、腰後兩條長火焰緞帶、層疊舞裙、喇叭分離袖。重心在腳尖，隨時像要旋轉 */
const RIBBON = [[0.07, 1.02, -0.1], [0.15, 0.9, -0.2], [0.24, 0.74, -0.27], [0.28, 0.56, -0.33], [0.34, 0.4, -0.37]];
const mirror = (s, list) => list.map(([x, y, z]) => [x * s, y, z]);

function hair(kit) {
  scalp(kit, { front: 46, low: -34 });
  // 短而蓬的齊瀏海，兩側貼臉短鬢
  [[36, 13, 0.024], [20, 16, 0.024], [4, 18, 0.024], [-13, 17, 0.024], [-30, 13, 0.024]].forEach(([tip, el, w], k) => fringe(kit, tip * 0.4, tip, el, w, { height: k % 2 ? 0.034 : 0.008, sweep: 4 }));
  for (const s of [1, -1]) {
    lock(kit, [onHead(44 * s, 72, 1.07), onHead(60 * s, 34, 1.16), onHead(66 * s, -8, 1.15), onHead(60 * s, -36, 1.08)], 0.027, { profile: bang, steps: 8 });
    // 丸子頭：螺旋盤繞，下方垂兩小束
    const c = [0.092 * s, 1.692, -0.03];
    kit.blob(c, [0.05, 0.046, 0.05], 'hairDark', 'head', { seg: 10, rows: 6, vt: () => 0.5 });
    lock(kit, Array.from({ length: 10 }, (_, i) => { const a = i * 1.05; const r = 0.05 - i * 0.0036; return [c[0] + Math.cos(a) * r * s, c[1] - 0.018 + i * 0.0065, c[2] + Math.sin(a) * r]; }), 0.021, { thick: 0.75, steps: 18, seg: 5, profile: (t) => 1 - t * 0.35, out: (q) => [q[0] - c[0], 0.3, q[2] - c[2]] });
    for (const [dx, dz, y] of [[0.045, -0.02, 1.52], [0.03, -0.06, 1.55]]) lock(kit, [[c[0], 1.67, c[2] - 0.02], [c[0] + dx * s, 1.63, c[2] - 0.03 + dz], [c[0] + (dx + 0.018) * s, y, c[2] - 0.035 + dz]], 0.018, { thick: 0.5, steps: 6 });
    // 丸子上的小鈴與緞帶結
    kit.blob([0.132 * s, 1.665, 0.004], [0.013, 0.013, 0.013], 'metal', 'head', { seg: 8, rows: 4 });
    for (const dy of [0.022, -0.02]) tongue(kit, [[0.125 * s, 1.67, -0.01], [0.16 * s, 1.67 + dy, -0.02], [0.185 * s, 1.665 + dy * 2.2, -0.035]], 0.016, 'trim', 'head', [0, 0, 1], 4);
  }
  hairRing(kit, { from: 80, count: 9, step: 25, els: [70, 30, -12], r: [1.09, 1.18, 1.17], width: 0.043, end: (az, i) => { const a = (az * Math.PI) / 180; return [Math.sin(a) * 0.125, 1.415 + (i % 2) * 0.014, Math.cos(a) * 0.125]; }, steps: 8 });
}

function clothes(kit) {
  suit(kit, 'female', 'skin');
  // 貼身舞衣：平口、中央交叉繫帶
  jacket(kit, 'female', 'main', { bottom: 1.05, top: 1.271 });
  band(kit, 1.262, 1.282, [0.124, 0.104, 0.09], 0.005, 'trim', torso, 15);
  band(kit, 1.045, 1.062, [0.0925, 0.0765, 0.0755], 0.005, 'metal', torso, 15);
  for (const s of [1, -1]) {
    kit.strand([[0.05 * s, 1.272, 0.1], [0.062 * s, 1.325, 0.066], [0.045 * s, 1.365, 0.02], [0.02 * s, 1.36, -0.04]], 0.011, 0.005, [0.3 * s, 0.5, 1], 'trim', 'chest', { profile: () => 1, steps: 8, seg: 5 });
    for (const y of [1.23, 1.17, 1.11]) piping(kit, [[-0.026 * s, y + 0.022, 0.111 - Math.abs(y - 1.225) * 0.2], [0, y, 0.12 - Math.abs(y - 1.225) * 0.28], [0.026 * s, y - 0.022, 0.11 - Math.abs(y - 1.205) * 0.28]], 'trim', torso, { width: 0.004, steps: 3 });
  }
  band(kit, 1.366, 1.39, [0.0365, 0.034, 0.038], 0.005, 'trim', 'neck', 12);
  kit.blob([0, 1.366, 0.045], [0.011, 0.012, 0.01], 'metal', 'neck', { seg: 8, rows: 4 });
  // 腰鏈與垂墜金片
  briefs(kit, 'female', 'main');
  kit.loft([[0.94, 0.128, 0.088, 0.108], [0.942, 0.141, 0.102, 0.12], [0.968, 0.128, 0.096, 0.108], [0.97, 0.112, 0.08, 0.092]], 'metal', 'hips', { seg: 14 });
  for (let i = 0; i < 9; i++) { const a = ((-72 + i * 18) * Math.PI) / 180; kit.rock([Math.sin(a) * 0.146, 0.924 - Math.cos(a) * 0.006, Math.cos(a) * 0.112], [0.009, 0.015, 0.005], i % 2 ? 'glow' : 'metal', 'hips', { seg: 5 }); }
  // 三層荷葉短裙：越外層越短
  for (const [n, l, w, color, g, o] of [[13, 0.27, 0.05, 'inner', 0, 0], [13, 0.2, 0.048, 'main', 0.01, 13.8], [13, 0.12, 0.045, 'trim', 0.018, 0]]) for (let i = 0; i < n; i++) panel(kit, i * (360 / n) + o, { y: 0.955, rx: 0.13, rz: 0.106, length: l, width: w, spread: 0.075, color, grow: g, profile: (t) => 0.62 + 0.62 * t - Math.max(0, t - 0.8) ** 1.3 * 4, steps: 5 });
}

/** 兩條長緞帶：腰後大結往外飄，末端是火焰尖 */
function ribbons(kit) {
  for (const [side, s] of SIDES) {
    const bind = chain([['hips', 1.12], ...RIBBON.map((q, i) => [`sash${side}${i + 1}`, q[1]])]);
    kit.strand([...mirror(s, RIBBON), [0.42 * s, 0.2, -0.42]], 0.06, 0.005, [0.3 * s, 0.2, -1], (t) => (t > 0.8 ? 'glow' : 'trim'), bind, { profile: (t) => (0.62 + 0.62 * Math.sin(t * Math.PI * 0.86)) * (1 - Math.max(0, (t - 0.76) / 0.24) ** 1.5) + 0.02, steps: 18, seg: 6 });
    kit.strand([[0, 1.01, -0.1], [0.07 * s, 1.06, -0.15], [0.115 * s, 1.0, -0.155], [0.06 * s, 0.965, -0.13], [0, 0.99, -0.11]], 0.022, 0.009, [0, 0.4, -1], 'trim', 'hips', { profile: () => 1, steps: 8, seg: 5 });
  }
  kit.blob([0, 1.0, -0.125], [0.024, 0.024, 0.017], 'metal', 'hips', { seg: 8, rows: 4 });
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { bulk: 0.95 });
    const { ring: R, x, A, F } = a;
    armSkin(kit, a);
    bareShoulder(kit, a, { r: 0.0365 });
    band(kit, 1.19, 1.204, [0.0335, 0.0345, 0.0345, x(1.197)], 0.005, 'metal', A, 11);
    // 喇叭分離袖：手肘束起、袖口寬大
    kit.loft([R(0.872, 0.05), R(0.874, 0.084, 0.09, -0.012), R(0.93, 0.06, 0.066, -0.006), R(0.99, 0.043, 0.045), R(1.045, 0.0345, 0.0355), R(1.047, 0.028)], 'main', F, { seg: 13 });
    band(kit, 0.866, 0.888, [0.0785, 0.0845, 0.0845, x(0.877), -0.012], 0.005, 'trim', F, 13);
    band(kit, 1.03, 1.05, [0.0325, 0.0335, 0.0335, x(1.04)], 0.005, 'trim', F, 11);
    hand(kit, a, { palm: 'skin', tips: 'skin', size: 0.96 });
    const l = legFrame(side, s, { bulk: 0.98 });
    legSkin(kit, l, 'legs');
    band(kit, 0.66, 0.68, [0.0625, 0.066, 0.065, l.x(0.67)], 0.005, 'trim', l.T, 12);
    // 舞鞋：低筒，交叉綁帶
    boot(kit, l, { top: 0.2, cuff: 'metal' });
    for (const y of [0.24, 0.3, 0.36]) for (const d of [1, -1]) kit.strand([[l.x(y) - 0.04 * d, y - 0.02, 0.018], [l.x(y), y, 0.045 - (y > 0.3 ? 0 : 0.003)], [l.x(y) + 0.04 * d, y + 0.02, 0.018]], 0.0075, 0.005, [0, 0, 1], 'trim', l.S, { profile: () => 1, steps: 4, seg: 4 });
    band(kit, 0.4, 0.418, [0.045, 0.047, 0.049, l.x(0.41), -0.004], 0.005, 'trim', l.S, 12);
    // 腳踝鈴鐺
    for (let k = 0; k < 5; k++) { const b = (k / 5) * Math.PI * 2 + 0.3; kit.blob([l.x(0.21) + Math.cos(b) * 0.044, 0.206, -0.004 + Math.sin(b) * 0.05], [0.0095, 0.0105, 0.0095], 'metal', l.S, { seg: 6, rows: 3 }); }
  }
}

/** 焰月輪刃：新月形雙刃，握把在內弧 */
function crescent(kit) {
  kit.grid(Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    const a = -1.5 + t * 2.5; // 由柄後往前繞的弧
    const w = 0.036 * Math.sin(Math.min(1, t * 1.05 + 0.06) * Math.PI) ** 0.75 + 0.0008;
    const c = [-0.052 - Math.cos(a) * 0.075 + 0.07, 0.2 + Math.sin(a) * 0.24];
    const n = [-Math.cos(a), Math.sin(a)];
    const d = 0.0062 * Math.sin(Math.min(1, t + 0.05) * Math.PI) + 0.0006;
    return [[0, c[0] + n[0] * w, c[1] + n[1] * w], [d, c[0], c[1]], [0, c[0] - n[0] * w * 0.5, c[1] - n[1] * w * 0.5], [-d, c[0], c[1]]];
  }), (t) => (t > 0.85 ? 'glow' : 'metal'), 'root', { flat: true });
  bar(kit, [[0, 0, -0.06], [0, 0, 0], [0, 0, 0.075]], 0.012, 'trim', 'root');
  for (const z of [-0.055, 0.07]) kit.strand([[0, 0.004, z], [0, -0.03, z - 0.01], [0, -0.052, z - 0.02 + (z > 0 ? 0.05 : 0)]], 0.009, 0.007, [1, 0, 0], 'metal', 'root', { profile: () => 1, steps: 3, seg: 5 });
  tongue(kit, [[0, 0.01, -0.062], [0, 0.03, -0.12], [0, 0.0, -0.17], [0, 0.025, -0.22]], 0.017, 'trim', 'root', [1, 0, 0]);
  kit.blob([0, 0, -0.068], [0.013, 0.014, 0.013], 'metal', 'root', { seg: 7, rows: 4 });
}

export const LINA = Object.freeze({
  shoulder: -0.004, scale: 0.98,
  bones: SIDES.flatMap(([side, s]) => mirror(s, RIBBON).map((q, i) => [`sash${side}${i + 1}`, i ? `sash${side}${i}` : 'hips', q])),
  flow: [
    { bones: ['sashL2', 'sashL3', 'sashL4', 'sashL5'], gain: 0.85, offset: 0.2, avoid: 'back' },
    { bones: ['sashR2', 'sashR3', 'sashR4', 'sashR5'], gain: 0.85, offset: 1.5, avoid: 'back' },
  ],
  weapons: { right: crescent, left: crescent }, hair,
  body: (kit) => { neck(kit, 0.033); clothes(kit); ribbons(kit); limbs(kit); },
});
