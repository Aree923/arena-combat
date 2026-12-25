import { SIDES, armFrame, band, boot, hand, legFrame, neck, piping, sleeve, tail, torso, trouser } from '../kit/anatomy.js';

import { bang, lock, onHead, scalp } from '../kit/hair.js';

/** 19 焰心・阿爾：向後翻的刺髮、左肩金焰、下襬像火舌的長軍服。挺直、重心在前 */
const SHOULDER = 0.026;
const p = (...v) => v;
const spike = (t) => (0.75 + 0.5 * Math.sin(t * Math.PI * 0.8)) * (1 - t ** 1.8) + 0.012;

function hair(kit) {
  scalp(kit, { front: 56, low: -24, r: 1.06 });
  // 由髮際線往後上方翻起的大束，尖端朝後上方；外排淺、內排深
  const sweep = (az, el, tip, width, color, rise = 1.24) => lock(kit, [onHead(az, el, 1.05), onHead(az * 1.04, el + 17, rise), onHead(az * 1.15, el + 32, rise + 0.02), tip], width, { profile: spike, thick: 0.44, steps: 8, color });
  for (const [az, el, tip, w] of [[4, 47, [0.03, 1.765, -0.02], 0.038], [28, 43, [0.098, 1.745, -0.035], 0.038], [-22, 45, [-0.052, 1.772, -0.045], 0.038], [54, 34, [0.156, 1.7, -0.055], 0.037], [-50, 36, [-0.136, 1.715, -0.06], 0.037]]) sweep(az, el, tip, w, 'hair', 1.2);
  for (const [az, el, tip, w] of [[16, 60, [0.062, 1.765, -0.12], 0.038], [-14, 60, [-0.022, 1.772, -0.135], 0.038], [46, 52, [0.13, 1.715, -0.135], 0.038], [-44, 52, [-0.108, 1.73, -0.145], 0.038]]) sweep(az, el, tip, w, 'hairDark', 1.15);
  for (const s of [1, -1]) {
    lock(kit, [onHead(72 * s, 40, 1.06), onHead(84 * s, 34, 1.2), p(0.172 * s, 1.625, -0.05), p(0.188 * s, 1.655, -0.115)], 0.036, { profile: spike, thick: 0.4, steps: 7 });
    lock(kit, [onHead(80 * s, 16, 1.07), onHead(94 * s, 12, 1.18), p(0.163 * s, 1.56, -0.075), p(0.182 * s, 1.565, -0.13)], 0.034, { profile: spike, thick: 0.4, steps: 7, color: 'hairDark' });
  }
  // 後腦三層往後翹
  [[58, 0.16, 1.69, 7, 0.045], [26, 0.19, 1.6, 8, 0.044], [-2, 0.17, 1.505, 8, 0.041], [-22, 0.135, 1.425, 7, 0.034]].forEach(([el, r, y, n, w], row) => {
    for (let i = 0; i < n; i++) {
      const az = 100 + (row % 2 ? 0 : 8) + (i * (row % 2 ? 160 : 144)) / (n - 1);
      const a = (az * Math.PI) / 180;
      const long = r + (i % 2) * 0.022;
      lock(kit, [onHead(az, el + 12, 1.07), onHead(az, el - 4, 1.2), [Math.sin(a) * long, y - (i % 2) * 0.012, Math.cos(a) * long - 0.012]], w, { profile: spike, thick: 0.42, steps: 6, color: (i + row) % 2 ? 'hairDark' : 'hair' });
    }
  });
  // 垂在眉心旁的兩束與鬢角
  lock(kit, [onHead(12, 66, 1.08), onHead(6, 46, 1.2), onHead(-6, 26, 1.17), onHead(-16, 10, 1.1)], 0.02, { profile: bang, steps: 7 });
  lock(kit, [onHead(18, 66, 1.08), onHead(26, 46, 1.2), onHead(32, 28, 1.16), onHead(30, 15, 1.09)], 0.017, { profile: bang, steps: 6 });
  for (const s of [1, -1]) lock(kit, [onHead(70 * s, 50, 1.07), onHead(80 * s, 14, 1.12), onHead(76 * s, -12, 1.09)], 0.024, { color: 'hairDark', steps: 6 });
}

/** 火舌：由寬轉尖並向上捲 */
const tongue = (kit, points, width, color, bind, out) => kit.strand(points, width, width * 0.42, out, color, bind, { profile: (t) => (1 - t) ** 0.8 * (1 + 0.6 * t) + 0.01, steps: 7, seg: 5 });

function coat(kit) {
  kit.loft([[0.795, 0.02], [0.82, 0.118, 0.092, 0.1], [0.88, 0.13, 0.094, 0.112], [0.95, 0.12, 0.092, 0.096], [1.02, 0.108, 0.086, 0.084], [1.1, 0.112, 0.09, 0.084], [1.2, 0.13, 0.102, 0.092], [1.29, 0.13, 0.086, 0.086], [1.335, 0.09, 0.062, 0.068], [1.36, 0.05, 0.048]], 'inner', torso, { seg: 13 });
  kit.loft([[0.985, 0.118, 0.095, 0.094], [1.04, 0.115, 0.093, 0.09], [1.12, 0.123, 0.1, 0.092], [1.2, 0.143, 0.112, 0.101], [1.26, 0.15, 0.106, 0.1], [1.31, 0.146, 0.09, 0.094], [1.345, 0.112, 0.074, 0.08], [1.365, 0.075, 0.062, 0.064]], 'main', torso, { seg: 16 });
  // 立領：前方敞開
  kit.loft([[1.335, 0.078, 0.066, 0.074], [1.35, 0.084, 0.07, 0.08], [1.41, 0.08, 0.05, 0.082, 0, -0.012], [1.425, 0.083, 0.045, 0.086, 0, -0.014], [1.427, 0.072, 0.036, 0.074, 0, -0.014]], 'trim', 'chest', { seg: 14 });
  // 雙排扣前襟與金色火紋
  for (const [, s] of SIDES) {
    piping(kit, [[0.05 * s, 1.345, 0.066], [0.06 * s, 1.26, 0.106], [0.052 * s, 1.15, 0.101], [0.044 * s, 1.0, 0.09]], 'trim', torso, { width: 0.007, thick: 0.007, steps: 9 });
    for (const y of [1.27, 1.2, 1.13]) kit.blob([0.034 * s, y, y > 1.24 ? 0.109 : y > 1.16 ? 0.112 : 0.101], [0.008, 0.008, 0.006], 'metal', torso, { seg: 6, rows: 3 });
  }
  tongue(kit, [[0, 1.06, 0.094], [0.016, 1.14, 0.104], [-0.006, 1.21, 0.116], [0.012, 1.285, 0.1]], 0.02, 'glow', torso, [0, 0, 1]);
  kit.loft([[0.972, 0.112, 0.09, 0.094], [0.974, 0.127, 0.103, 0.104], [1.012, 0.122, 0.1, 0.099], [1.014, 0.108, 0.086, 0.086]], 'boots', 'hips', { seg: 14 });
  kit.rock([0, 0.993, 0.105], [0.027, 0.024, 0.01], 'metal', 'hips', { seg: 6 });
  // 長擺：每片末端都是火舌，外黑內紅
  const flame = (t) => 0.74 + 0.5 * t - Math.max(0, t - 0.68) ** 1.5 * 6.2;
  for (const [side, s] of SIDES) [[34, 0.3, 0.056], [66, 0.42, 0.066], [100, 0.5, 0.068], [134, 0.56, 0.068], [165, 0.5, 0.062]].forEach(([az, length, w], k) => {
    const a = (az * Math.PI) / 180;
    const [sx, cz] = [Math.sin(a) * s, Math.cos(a)];
    const flare = 0.05 + 0.1 * Math.max(0, -cz);
    const at = (g) => [[sx * (0.112 + g), 1.0, cz * (0.094 + g)], [sx * (0.145 + g), 0.88, cz * (0.125 + g)], [sx * (0.165 + g + flare * 0.5), 1 - length * 0.65, cz * (0.15 + g + flare * 0.6)], [sx * (0.18 + g + flare), 1 - length, cz * (0.17 + g + flare)]];
    const leg = k === 0 ? `thigh${side}` : null;
    const cloth = tail(side);
    const bind = leg ? (q) => { const m = Math.min(1, Math.max(0, (0.97 - q[1]) / 0.12)); return [['hips', 1 - m], [leg, m]]; } : cloth;
    kit.strand(at(0.004), w, 0.005, [sx, 0.12, cz], 'main', bind, { profile: flame, steps: 9 });
    kit.strand(at(-0.006), w * 0.94, 0.0035, [sx, 0.12, cz], 'trim', bind, { profile: (t) => flame(t) * 1.06, steps: 8 });
  });
  // 左肩金焰
  const bind = 'armL';
  const x = 0.15 + SHOULDER;
  kit.loft([[1.262, 0.05, 0.056, 0.056, x + 0.022], [1.266, 0.064, 0.07, 0.07, x + 0.022], [1.31, 0.066, 0.072, 0.072, x + 0.012], [1.35, 0.048, 0.056, 0.056, x + 0.002], [1.37, 0.018, 0.022, 0.022, x - 0.004]], 'metal', bind, { seg: 12 });
  band(kit, 1.258, 1.274, [0.064, 0.07, 0.07, x + 0.022], 0.004, 'trim', bind, 12);
  tongue(kit, [[x + 0.03, 1.34, 0.03], [x + 0.075, 1.38, 0.02], [x + 0.09, 1.44, -0.01], [x + 0.07, 1.5, -0.03]], 0.03, 'metal', bind, [0.3, 0.2, 1]);
  tongue(kit, [[x + 0.03, 1.34, -0.03], [x + 0.085, 1.36, -0.05], [x + 0.125, 1.41, -0.08], [x + 0.12, 1.46, -0.11]], 0.026, 'glow', bind, [0.3, 0.2, 1]);
  tongue(kit, [[x + 0.05, 1.31, 0.0], [x + 0.1, 1.31, -0.01], [x + 0.145, 1.34, -0.03], [x + 0.16, 1.385, -0.05]], 0.022, 'metal', bind, [0.2, 0.3, 1]);
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.12 });
    sleeve(kit, a, 'main');
    // 反摺袖口：外側尖起
    const { ring: R, x } = a;
    kit.loft([R(0.9, 0.032), R(0.902, 0.044), R(0.965, 0.041), R(0.968, 0.031)], 'trim', a.F, { seg: 12 });
    tongue(kit, [[x(0.93) + 0.044 * s, 0.925, 0], [x(0.97) + 0.047 * s, 0.975, -0.004], [x(1.02) + 0.042 * s, 1.03, -0.01]], 0.022, 'metal', a.F, [s, 0, 0]);
    hand(kit, a, { palm: 'inner', tips: 'inner', size: 1.1 });
    const l = legFrame(side, s, { bulk: 1.04 });
    trouser(kit, l, 'legs');
    boot(kit, l, { top: 0.45, cuff: 'trim', foot: 1.06 });
    tongue(kit, [[l.x(0.2), 0.2, 0.034], [l.x(0.3) + 0.006 * s, 0.31, 0.043], [l.x(0.42), 0.42, 0.057], [l.x(0.5), 0.52, 0.066]], 0.022, 'metal', l.S, [0, 0, 1]);
  }
}

/** 焰心劍：中央透光、護手如雙翼火焰 */
function sword(kit) {
  kit.grid(Array.from({ length: 12 }, (_, i) => {
    const t = i / 11;
    const z = 0.12 + 0.98 * t;
    const w = (0.036 + 0.006 * Math.sin(t * 9)) * (t < 0.84 ? 1 - t * 0.22 : ((1 - t) / 0.16) * 0.82) + 0.0008;
    return [[0, w, z], [0.0085 * (1 - t * 0.6), 0, z], [0, -w, z], [-0.0085 * (1 - t * 0.6), 0, z]];
  }), 'metal', 'root', { flat: true });
  for (const x of [1, -1]) kit.strand([[0.0072 * x, 0, 0.16], [0.0066 * x, 0.004, 0.45], [0.005 * x, -0.003, 0.72], [0.0036 * x, 0, 0.94]], 0.012, 0.003, [x, 0, 0], 'glow', 'root', { profile: (t) => 1 - t * 0.85, steps: 8, seg: 5 });
  kit.strand([[0, 0, -0.12], [0, 0, 0], [0, 0, 0.09]], 0.0135, 0.0145, [1, 0, 0], 'inner', 'root', { profile: (t) => 0.92 + 0.14 * Math.sin(t * Math.PI), steps: 4, seg: 8 });
  for (const s of [1, -1]) {
    kit.strand([[0, 0.012 * s, 0.1], [0, 0.07 * s, 0.092], [0, 0.115 * s, 0.13], [0, 0.125 * s, 0.19]], 0.016, 0.0125, [1, 0, 0], 'metal', 'root', { profile: (t) => 1.15 - t * 1.08, steps: 7, seg: 6 });
    kit.strand([[0, 0.02 * s, 0.11], [0, 0.055 * s, 0.13], [0, 0.066 * s, 0.18]], 0.011, 0.011, [1, 0, 0], 'trim', 'root', { profile: (t) => 1.1 - t, steps: 5, seg: 5 });
  }
  kit.blob([0, 0, 0.108], [0.016, 0.026, 0.024], 'glow', 'root', { seg: 8 });
  kit.rock([0, 0, -0.138], [0.019, 0.019, 0.024], 'metal', 'root', { seg: 6 });
}

export const ALDER = Object.freeze({
  shoulder: SHOULDER, scale: 1.05,
  weapons: { right: sword }, hair,
  body: (kit) => { neck(kit, 0.04); coat(kit); limbs(kit); },
});
