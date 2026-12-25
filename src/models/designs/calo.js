import { SIDES, armFrame, band, boot, hand, legFrame, neck, piping, sleeve, torso, trouser } from '../kit/anatomy.js';
import { chain } from '../kit/MeshKit.js';
import { bang, lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, belt, jacket, panel, suit, tongue } from '../kit/wear.js';

/** 22 燼影・卡洛：尖頂兜帽、遮住下巴的長圍巾、邊緣燒焦的短披肩。低伏、窄長 */
const SHOULDER = 0.008;
const SCARF = [[-0.05, 1.36, -0.1], [-0.1, 1.2, -0.17], [-0.15, 1.0, -0.22], [-0.17, 0.78, -0.27], [-0.21, 0.56, -0.31]];

function hair(kit) {
  scalp(kit, { front: 48, low: -30, r: 1.03 });
  // 斜過右眼的長瀏海
  [[-6, 22, 0.022], [-22, 8, 0.027], [-36, -4, 0.027], [-52, -12, 0.025]].forEach(([tip, el, w], k) => lock(kit, [onHead(26, 70, 1.05), onHead(6 + tip * 0.3, 52, 1.15 + k * 0.006), onHead(tip * 0.8, 28, 1.16), onHead(tip, el, 1.11)], w, { profile: bang, steps: 8, color: k % 2 ? 'hairDark' : 'hair' }));
  lock(kit, [onHead(30, 68, 1.05), onHead(44, 40, 1.13), onHead(56, 6, 1.12), onHead(54, -18, 1.07)], 0.025, { profile: bang, steps: 7 });
  lock(kit, [onHead(16, 66, 1.05), onHead(22, 46, 1.14), onHead(30, 24, 1.1)], 0.017, { profile: bang, steps: 6, color: 'hairDark' });
}

function hood(kit) {
  // 兜帽：前緣框住臉，頂端往後拉出尖角
  const rim = (az) => { const c = Math.cos((az * Math.PI) / 180); return c > 0.2 ? -34 + ((c - 0.2) / 0.8) ** 0.75 * 86 : -36; };
  const ring = (k, r, dz = 0) => Array.from({ length: 22 }, (_, j) => { const az = (j / 22) * 360; const el = 86 + (rim(az) - 86) * k; const q = onHead(az, el, r + 0.1 * Math.max(0, -Math.cos((az * Math.PI) / 180)) * k); return [q[0], q[1] + dz * 0.2, q[2] - dz]; });
  kit.grid([ring(0, 1.27, 0.09), ring(0.14, 1.3, 0.05), ring(0.34, 1.29, 0.02), ring(0.56, 1.27), ring(0.78, 1.25), ring(1, 1.23), ring(1.015, 1.15)], 'main', 'head');
  const edge = Array.from({ length: 13 }, (_, i) => { const az = -78 + i * 13; return onHead(az, rim(az), 1.235); });
  kit.strand(edge, 0.012, 0.012, (c) => [c[0], (c[1] - 1.55) * 0.6, c[2]], 'trim', 'head', { profile: (t) => 0.7 + Math.sin(t * Math.PI) * 0.4, steps: 12, seg: 5 });
  kit.strand([[0, 1.7, -0.03], [0, 1.715, -0.13], [0, 1.68, -0.225], [0, 1.585, -0.29], [0, 1.47, -0.305]], 0.088, 0.075, [0, 1, 0], 'main', 'head', { profile: (t) => 1.08 - t * 1.05, steps: 9, seg: 8 });
}

function clothes(kit) {
  suit(kit, 'male', 'inner', 0.97);
  jacket(kit, 'male', 'main', { bulk: 0.97, bottom: 1.05 });
  for (const s of [1, -1]) piping(kit, [[0.03 * s, 1.33, 0.07], [0.07 * s, 1.24, 0.099], [0.03 * s, 1.14, 0.101], [0.05 * s, 1.05, 0.085]], 'trim', torso, { width: 0.006, steps: 9 });
  // 斜掛的刀帶與腰包
  kit.strand([[-0.12, 1.3, 0.05], [-0.02, 1.18, 0.112], [0.08, 1.05, 0.088], [0.12, 0.97, 0.03]], 0.014, 0.007, [0, 0, 1], 'boots', torso, { steps: 9, seg: 5, profile: () => 1 });
  for (const t of [0.3, 0.5, 0.7]) kit.strand([[-0.12 + 0.24 * t, 1.3 - 0.33 * t + 0.03, 0.122 - Math.abs(t - 0.45) * 0.1], [-0.12 + 0.24 * t + 0.006, 1.3 - 0.33 * t - 0.01, 0.124 - Math.abs(t - 0.45) * 0.1], [-0.12 + 0.24 * t + 0.01, 1.3 - 0.33 * t - 0.04, 0.12 - Math.abs(t - 0.45) * 0.1]], 0.009, 0.006, [0, 0, 1], 'metal', torso, { steps: 3, seg: 4 });
  belt(kit, 'male', 'boots', { h: 0.03 });
  belt(kit, 'male', 'accent', { y: 0.915, h: 0.024, bulk: 1.04 });
  kit.rock([0.126, 0.94, 0.03], [0.022, 0.034, 0.03], 'boots', 'hips', { seg: 6 });
  // 後腰兩片短燕尾，邊緣燒焦
  for (const [az, length] of [[140, 0.3], [176, 0.36], [214, 0.33]]) panel(kit, az, { length, width: 0.056, profile: HEM.point, lining: 'trim', spread: 0.06 });
  // 圍巾：三圈，拉高蓋住下巴
  for (const [y, r, z, color] of [[1.352, 0.094, -0.002, 'accent'], [1.392, 0.099, 0.012, 'trim'], [1.43, 0.106, 0.022, 'accent']]) kit.loft([[y - 0.024, r * 0.7, r * 0.7, r * 0.7, 0, z], [y - 0.018, r * 1.02, r * 1.06, r * 0.98, 0, z], [y + 0.004, r * 1.08, r * 1.14, r * 1.02, 0, z], [y + 0.02, r * 0.98, r * 1.03, r * 0.94, 0, z], [y + 0.026, r * 0.72, r * 0.76, r * 0.7, 0, z]], color, 'chest', { seg: 14 });
  const bind = chain([['chest', 1.46], ...SCARF.slice(1).map((q, i) => [`scarf${i + 1}`, q[1]])]);
  kit.strand(SCARF.concat([[-0.27, 0.36, -0.36]]), 0.066, 0.006, [-0.3, 0.2, -1], (t) => (t > 0.88 ? 'glow' : 'trim'), bind, { profile: (t) => 0.62 + 0.55 * t - Math.max(0, t - 0.9) * 3.4, steps: 16, seg: 6 });
  kit.strand([[-0.02, 1.36, -0.1], [-0.02, 1.22, -0.155], [-0.03, 1.04, -0.185]], 0.044, 0.006, [0, 0.2, -1], (t) => (t > 0.8 ? 'glow' : 'accent'), chain([['chest', 1.46], ['scarf1', 1.2], ['scarf2', 1.0]]), { profile: (t) => 0.75 + 0.3 * t, steps: 7, seg: 6 });
  // 短披肩：鋸齒下緣
  for (let i = 0; i < 14; i++) {
    const az = (i / 14) * 360 + 13;
    const [sx, cz] = [Math.sin((az * Math.PI) / 180), Math.cos((az * Math.PI) / 180)];
    if (cz > 0.82) continue;
    const l = 0.13 + (i % 3) * 0.022;
    const arm = Math.abs(sx) > 0.6 ? `arm${sx > 0 ? 'L' : 'R'}` : null;
    kit.strand([[sx * 0.07, 1.372, cz * 0.07], [sx * 0.142, 1.342, cz * 0.108], [sx * 0.186, 1.342 - l * 0.6, cz * 0.134], [sx * 0.196, 1.342 - l, cz * 0.142]], 0.05, 0.006, [sx, 0.4, cz], (t) => (t > 0.86 ? 'trim' : 'main'), arm ? (q) => { const m = Math.min(1, Math.max(0, (1.34 - q[1]) / 0.08)) * 0.6; return [['chest', 1 - m], [arm, m]]; } : 'chest', { profile: (t) => 0.55 + 0.72 * t - Math.max(0, t - 0.78) * 3.6, steps: 6, seg: 5 });
  }
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 0.98 });
    const { ring: R, x, F } = a;
    sleeve(kit, a, 'main');
    // 前臂纏帶與隱藏刃槽
    for (let i = 0; i < 5; i++) { const y = 0.91 + i * 0.026; band(kit, y, y + 0.02, [0.0345, 0.0345, 0.0345, x(y)], 0.004, i % 2 ? 'accent' : 'boots', F, 11); }
    kit.strand([[x(0.92) + 0.042 * s, 0.92, 0], [x(0.99) + 0.046 * s, 0.99, 0], [x(1.05) + 0.044 * s, 1.06, -0.006]], 0.018, 0.008, [s, 0, 0], 'metal', F, { profile: (t) => 1 - t * 0.7, steps: 4, seg: 5, flat: true });
    hand(kit, a, { palm: 'boots', tips: 'skin' });
    const l = legFrame(side, s, { bulk: 0.97 });
    trouser(kit, l, 'legs', { flare: 0.004 });
    boot(kit, l, { top: 0.38, cuff: 'accent', heel: false });
    for (const y of [0.16, 0.24, 0.32]) band(kit, y, y + 0.014, [0.035 + y * 0.03, 0.036 + y * 0.02, 0.044 + y * 0.04, l.x(y), -0.005], 0.004, 'metal', l.S, 12);
    band(kit, 0.63, 0.655, [0.062, 0.066, 0.066, l.x(0.64)], 0.005, 'boots', l.T, 12);
    tongue(kit, [[l.x(0.7) + 0.068 * s, 0.6, 0.012], [l.x(0.7) + 0.074 * s, 0.67, 0.016], [l.x(0.7) + 0.076 * s, 0.74, 0.004], [l.x(0.75) + 0.076 * s, 0.8, 0.012]], 0.018, 'trim', l.T, [s, 0, 0.2]);
  }
}

/** 燼牙：黑刃、刃口餘燼發光，刀背有兩道倒鉤 */
function dagger(kit) {
  const axis = (t) => [-0.05 * t ** 1.7, 0.06 + 0.41 * t];
  kit.grid(Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const [y, z] = axis(t);
    const up = 0.024 * (1 - t ** 2.2) + (i === 3 || i === 6 ? 0.016 : 0);
    const low = 0.026 * (1 - t ** 2) + 0.0008;
    const w = 0.0066 * (1 - t ** 2) + 0.0006;
    return [[0, y + up, z - (i === 3 || i === 6 ? 0.012 : 0)], [w, y, z], [0, y - low, z], [-w, y, z]];
  }), 'inner', 'root', { flat: true });
  kit.strand([0.06, 0.35, 0.65, 0.95].map((t) => [0, axis(t)[0] - 0.026 * (1 - t ** 2), axis(t)[1]]), 0.005, 0.005, [1, 0, 0], 'glow', 'root', { profile: (t) => 1.1 - t * 0.7, steps: 7, seg: 4 });
  bar(kit, [[0, 0, -0.064], [0, 0.001, 0], [0, 0, 0.056]], 0.0125, 'accent', 'root');
  for (const z of [-0.03, 0, 0.03]) bar(kit, [[0, 0, z - 0.004], [0, 0, z], [0, 0, z + 0.004]], 0.0145, 'metal', 'root', { steps: 2 });
  kit.strand([[0, 0.05, 0.05], [0, 0, 0.066], [0, -0.05, 0.05]], 0.009, 0.0095, [1, 0, 0], 'metal', 'root', { profile: (t) => 0.5 + Math.sin(t * Math.PI) * 0.6, steps: 4, seg: 5 });
  kit.rock([0, 0, -0.075], [0.012, 0.014, 0.014], 'glow', 'root', { seg: 5 });
}

export const CALO = Object.freeze({
  shoulder: SHOULDER, scale: 1.02,
  bones: SCARF.slice(1).map((q, i) => [`scarf${i + 1}`, i ? `scarf${i}` : 'chest', q]),
  flow: [{ bones: ['scarf1', 'scarf2', 'scarf3', 'scarf4'], gain: 0.85, offset: 0.4, avoid: 'back' }],
  weapons: { right: dagger, left: dagger },
  hair: (kit) => { hair(kit); hood(kit); },
  body: (kit) => { neck(kit, 0.037); clothes(kit); limbs(kit); },
});
