import { SIDES, armFrame, band, boot, hand, legFrame, legSkin, neck, piping, sleeve, torso } from '../kit/anatomy.js';
import { chain, even } from '../kit/MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, belt, briefs, collar, hairRing, jacket, panel, suit, tongue } from '../kit/wear.js';

/** 55 赤焰・艾娜：及腰高馬尾、只披右肩的短披風、過膝長靴。側身、劍尖永遠指著對手 */
const SHOULDER = 0.004;
const MANE = [[0, 1.63, -0.17], [0, 1.44, -0.25], [0, 1.22, -0.27], [0, 1.0, -0.26]];
const CAPE = [[-0.1, 1.3, -0.11], [-0.15, 1.14, -0.16], [-0.17, 0.96, -0.18]];

function hair(kit) {
  scalp(kit, { front: 50, low: -40 });
  hairRing(kit, { from: 70, count: 10, step: 24.5, els: [-28, 6, 44], r: [1.07, 1.16, 1.17], width: 0.041, end: () => [0, 1.672, -0.115], steps: 7 });
  for (const s of [1, -1]) lock(kit, [onHead(30 * s, 58, 1.07), onHead(54 * s, 58, 1.18), onHead(100 * s, 58, 1.17), [0, 1.68, -0.11]], 0.04, { steps: 7, color: s > 0 ? 'hairDark' : 'hair' });
  // 斜瀏海與兩側長鬢
  [[34, 14, 0.023], [18, 12, 0.025], [2, 17, 0.023], [-16, 21, 0.022], [-34, 15, 0.024]].forEach(([tip, el, w], k) => fringe(kit, -22, tip, el, w, { height: [0.01, 0.036, 0.012, 0.03, 0][k], sweep: -6 }));
  for (const s of [1, -1]) lock(kit, [onHead(50 * s, 66, 1.07), onHead(64 * s, 28, 1.16), onHead(66 * s, -14, 1.15), [0.1 * s, 1.41, 0.076], [0.106 * s, 1.35 - (s < 0 ? 0.03 : 0), 0.082]], 0.022, { profile: bang, steps: 9 });
  // 高馬尾
  const bind = chain([['head', 1.72], ...MANE.map((q, i) => [`mane${i + 1}`, q[1]])]);
  bar(kit, [[0, 1.665, -0.105], [0, 1.675, -0.135], [0, 1.68, -0.16]], 0.03, 'metal', 'head', { out: [0, 1, 0], steps: 2 });
  [[0, 0.8, 0, 0.056, 'hair'], [0.048, 0.92, 0.012, 0.042, 'hairDark'], [-0.048, 0.88, 0.012, 0.042, 'hairDark'], [0.02, 0.98, -0.022, 0.038, 'hair'], [-0.03, 1.04, -0.026, 0.034, 'hair']].forEach(([x, end, z, w, color]) => lock(kit, [[x * 0.2, 1.68, -0.15], [x * 0.7, 1.705, -0.235 + z], [x * 1.3, 1.5, -0.285 + z], [x * 1.6, 1.24, -0.29 + z], [x * 1.4 + 0.02, end, -0.25 + z]], w, { color, bind, thick: 0.46, steps: 12, out: [x * 2, 0.3, -1], profile: (t) => (0.5 + 0.78 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.72)) * (1 - t ** 4) + 0.02 }));
  // 左側火焰髮飾：三道火舌
  const c = onHead(66, 40, 1.24);
  for (const [dx, dy, dz, color] of [[0.05, 0.07, -0.03, 'metal'], [0.065, 0.035, -0.07, 'glow'], [0.03, 0.095, -0.075, 'metal']]) tongue(kit, [c, [c[0] + dx * 0.7, c[1] + dy * 0.4, c[2] + dz * 0.5], [c[0] + dx, c[1] + dy, c[2] + dz], [c[0] + dx * 0.8, c[1] + dy * 1.45, c[2] + dz * 1.3]], 0.018, color, 'head', [0.6, 0, 1]);
  kit.rock(c, [0.015, 0.018, 0.013], 'trim', 'head', { seg: 6 });
}

function clothes(kit) {
  suit(kit, 'female');
  jacket(kit, 'female');
  collar(kit, 0.06, 'main', 'metal');
  // 斜排扣與金色胸繩
  piping(kit, [[-0.04, 1.35, 0.058], [-0.046, 1.27, 0.103], [-0.03, 1.21, 0.122], [-0.02, 1.12, 0.09], [-0.016, 1.0, 0.085]], 'trim', torso, { width: 0.008, thick: 0.006, steps: 10 });
  for (const [y, z] of [[1.285, 0.103], [1.225, 0.127], [1.165, 0.105], [1.105, 0.088]]) { kit.blob([0.042, y, z - 0.004], [0.008, 0.008, 0.006], 'metal', torso, { seg: 6, rows: 3 }); kit.strand([[-0.032, y + 0.008, z], [0.006, y + 0.001, z + 0.005], [0.042, y, z]], 0.0045, 0.004, [0, 0, 1], 'metal', torso, { profile: even, steps: 3, seg: 4 }); }
  kit.loft([[0.976, 0.1, 0.075, 0.08], [0.978, 0.113, 0.09, 0.094], [1.045, 0.096, 0.08, 0.079], [1.047, 0.085, 0.068, 0.068]], 'inner', torso, { seg: 13 });
  band(kit, 1.03, 1.047, [0.096, 0.08, 0.079], 0.004, 'metal', torso, 13);
  briefs(kit, 'female', 'main');
  belt(kit, 'female', 'boots', { y: 0.95, h: 0.026 });
  kit.rock([0.03, 0.964, 0.102], [0.02, 0.018, 0.008], 'metal', 'hips', { seg: 6 });
  // 外套後襬：左短右長的燕尾
  for (const [az, l] of [[108, 0.19], [142, 0.27], [178, 0.34], [216, 0.42], [252, 0.36]]) panel(kit, az, { y: 0.99, rx: 0.12, rz: 0.1, length: l, width: 0.06, profile: HEM.point, lining: 'inner', spread: 0.07 });
}

/** 右肩短披風：外黑內紅、金邊 */
function cape(kit) {
  const own = chain([['chest', 1.42], ...CAPE.map((q, i) => [`cape${i + 1}`, q[1]])]);
  const bind = (q) => (q[2] > 0.02 ? (() => { const m = Math.min(1, Math.max(0, (1.32 - q[1]) / 0.1)) * 0.55; return [['chest', 1 - m], ['armR', m]]; })() : own(q));
  const top = (a) => [-0.02 + Math.sin(a) * 0.075, 1.365, Math.cos(a) * 0.072];
  for (let i = 0; i < 6; i++) {
    const a = ((-52 - i * 27) * Math.PI) / 180;
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    const l = 0.3 + 0.12 * Math.max(0, -cz) + (i === 5 ? 0.05 : 0);
    const at = (g) => [top(a), [-0.03 + sx * (0.165 + g), 1.325, cz * (0.108 + g)], [-0.03 + sx * (0.212 + g), 1.325 - l * 0.5, cz * (0.16 + g)], [-0.03 + sx * (0.226 + g), 1.325 - l, cz * (0.19 + g)]];
    kit.strand(at(0.004), 0.066, 0.005, [sx, 0.35, cz], (t) => (t > 0.9 ? 'metal' : 'main'), bind, { profile: (t) => 0.42 + 0.9 * t - Math.max(0, t - 0.92) * 3, steps: 9 });
    kit.strand(at(-0.007), 0.062, 0.004, [sx, 0.35, cz], 'accent', bind, { profile: (t) => 0.42 + 0.88 * t, steps: 7 });
  }
  kit.loft([[1.335, 0.03, 0.03, 0.03, -0.075, 0.062], [1.337, 0.04, 0.02, 0.02, -0.075, 0.066], [1.365, 0.03, 0.016, 0.016, -0.07, 0.06], [1.367, 0.01, 0.01, 0.01, -0.07, 0.06]], 'metal', 'chest', { seg: 8 });
  kit.strand([[-0.075, 1.35, 0.075], [0, 1.325, 0.092], [0.075, 1.345, 0.062]], 0.005, 0.005, [0, 0, 1], 'metal', 'chest', { profile: even, steps: 5, seg: 5 });
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 0.97 });
    const { ring: R, x, F } = a;
    sleeve(kit, a, 'main');
    if (s > 0) for (const y of [1.2, 1.17]) band(kit, y, y + 0.012, [0.037, 0.038, 0.038, x(y)], 0.004, 'trim', a.A, 12);
    kit.loft([R(0.9, 0.028), R(0.902, 0.041), R(0.98, 0.0385), R(0.982, 0.028)], 'inner', F, { seg: 12 });
    band(kit, 0.974, 0.988, [0.037, 0.037, 0.037, x(0.98)], 0.0035, 'metal', F, 12);
    hand(kit, a, { palm: 'boots', tips: 'boots', size: 0.98 });
    const l = legFrame(side, s);
    legSkin(kit, l, 'skin');
    // 短褲
    kit.loft([l.ring(0.73, 0.064, 0.068), l.ring(0.732, 0.079, 0.083, 0.086), l.ring(0.8, 0.081, 0.087, 0.095), l.ring(0.875, 0.062, 0.07, 0.08)], 'main', l.hip, { seg: 13 });
    band(kit, 0.726, 0.742, [0.077, 0.081, 0.084, l.x(0.735)], 0.004, 'metal', l.T, 13);
    // 過膝靴
    boot(kit, l, { top: 0.44, cuff: null });
    kit.loft([l.ring(0.38, 0.05, 0.052, 0.054, -0.003), l.ring(0.44, 0.0505, 0.055, 0.052, -0.001), l.ring(0.5, 0.0525, 0.059, 0.051), l.ring(0.6, 0.0655, 0.069, 0.067), l.ring(0.64, 0.07, 0.074, 0.072), l.ring(0.642, 0.056, 0.06, 0.058)], 'boots', l.knee, { seg: 12 });
    band(kit, 0.628, 0.65, [0.0695, 0.0735, 0.0715, l.x(0.64)], 0.004, 'metal', l.T, 12);
    tongue(kit, [[l.x(0.42), 0.4, 0.056], [l.x(0.46), 0.47, 0.066], [l.x(0.5) + 0.006 * s, 0.54, 0.066], [l.x(0.54), 0.6, 0.072]], 0.022, 'accent', l.S, [0, 0, 1]);
  }
}

/** 決鬥刺劍：細長劍身、籠狀火焰護手 */
function rapier(kit) {
  kit.grid(Array.from({ length: 12 }, (_, i) => {
    const t = i / 11;
    const z = 0.13 + 0.97 * t;
    const w = 0.021 * (1 - t * 0.55) * (t > 0.94 ? (1 - t) / 0.06 : 1) + 0.0008;
    return [[0, w, z], [0.0075 * (1 - t * 0.6), 0, z], [0, -w, z], [-0.0075 * (1 - t * 0.6), 0, z]];
  }), 'light', 'root', { flat: true });
  for (const x of [1, -1]) bar(kit, [[0.0068 * x, 0, 0.15], [0.005 * x, 0, 0.5], [0.0035 * x, 0, 0.85]], 0.006, 'glow', 'root', { z: 0.0022, out: [x, 0, 0], seg: 4 });
  bar(kit, [[0, 0, -0.095], [0, 0, 0], [0, 0, 0.09]], 0.0125, 'boots', 'root');
  kit.blob([0, 0, 0.115], [0.034, 0.04, 0.022], 'metal', 'root', { seg: 9, rows: 5 });
  // 護手弧：由劍格繞到柄尾
  for (const [sx, sy] of [[0, -1], [0.7, -0.7], [-0.7, -0.7]]) kit.strand([[sx * 0.03, sy * 0.035, 0.115], [sx * 0.06, sy * 0.068, 0.07], [sx * 0.058, sy * 0.066, 0], [sx * 0.02, sy * 0.03, -0.085]], 0.0085, 0.0055, [sx, sy, 0], 'metal', 'root', { profile: (t) => 1.15 - t * 0.5, steps: 7, seg: 5 });
  tongue(kit, [[0, 0.03, 0.12], [0, 0.075, 0.13], [0, 0.1, 0.18], [0, 0.085, 0.235]], 0.014, 'trim', 'root', [1, 0, 0]);
  kit.rock([0, 0, -0.112], [0.017, 0.017, 0.02], 'glow', 'root', { seg: 6 });
}

export const AINA = Object.freeze({
  shoulder: SHOULDER, scale: 1.0,
  bones: [...MANE.map((q, i) => [`mane${i + 1}`, i ? `mane${i}` : 'head', q]), ...CAPE.map((q, i) => [`cape${i + 1}`, i ? `cape${i}` : 'chest', q])],
  flow: [
    { bones: ['mane1', 'mane2', 'mane3', 'mane4'], gain: 0.75, offset: 0.4, avoid: 'back' },
    { bones: ['cape1', 'cape2', 'cape3'], gain: 0.6, offset: 1.3, avoid: 'back' },
  ],
  weapons: { right: rapier }, hair,
  body: (kit) => { neck(kit, 0.034); clothes(kit); cape(kit); limbs(kit); },
});
