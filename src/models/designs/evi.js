import { SIDES, armFrame, band, boot, hand, legFrame, legSkin, neck, piping, sleeve, torso } from '../kit/anatomy.js';
import { chain, even } from '../kit/MeshKit.js';
import { lock, onHead, scalp } from '../kit/hair.js';
import { bar, belt, briefs, collar, hoop, jacket, panel, suit } from '../kit/wear.js';

/** 59 日炎・艾薇：姬髮切長直髮、懸浮光環髮飾、硬挺的雙尾翼長衣、胸口太陽核心。站姿筆直而安靜 */
const MANE = [[0, 1.42, -0.145], [0, 1.22, -0.165], [0, 1.02, -0.17]];
const blunt = (t) => 0.92 + 0.12 * Math.sin(t * Math.PI) - Math.max(0, t - 0.97) * 12; // 髮尾齊平

function hair(kit) {
  scalp(kit, { front: 44, low: -34 });
  // 齊瀏海
  [34, 20.5, 7, -7, -20.5, -34].forEach((az, k) => lock(kit, [onHead(az * 0.5, 80, 1.07), onHead(az * 0.85, 56, 1.18), onHead(az, 34, 1.19), onHead(az, 17, 1.13)], 0.022, { profile: blunt, steps: 7, color: k % 2 ? 'hairDark' : 'hair' }));
  // 兩側及下巴的齊切鬢髮
  for (const s of [1, -1]) {
    lock(kit, [onHead(40 * s, 74, 1.07), onHead(56 * s, 38, 1.17), onHead(60 * s, 0, 1.17), [0.112 * s, 1.44, 0.072], [0.11 * s, 1.375, 0.074]], 0.034, { profile: blunt, steps: 9 });
    lock(kit, [onHead(58 * s, 72, 1.07), onHead(76 * s, 34, 1.17), onHead(80 * s, -8, 1.17), [0.122 * s, 1.42, 0.03], [0.12 * s, 1.36, 0.03]], 0.034, { profile: blunt, steps: 9, color: 'hairDark' });
  }
  // 頭頂往後披
  for (let i = 0; i < 9; i++) { const az = 82 + i * 24.5; lock(kit, [onHead(az, 80, 1.09), onHead(az, 44, 1.2), onHead(az, 6, 1.2), onHead(az, -26, 1.15)], 0.043, { color: i % 2 ? 'hairDark' : 'hair', thick: 0.3, steps: 6, profile: even }); }
  // 及腰長直髮：髮尾完全齊平
  const bind = chain([['head', 1.55], ...MANE.map((q, i) => [`mane${i + 1}`, q[1]])]);
  for (const [n, end, z, w, flip] of [[5, 0.9, 0.012, 0.042, 1], [6, 0.93, -0.01, 0.035, 0]]) for (let i = 0; i < n; i++) {
    const x = -0.1 + (i / (n - 1)) * 0.2;
    const back = -0.15 + Math.abs(x) * 0.32 + z;
    lock(kit, [[x * 0.75, 1.64, -0.085], [x, 1.52, back], [x * 1.04, 1.3, back - 0.016], [x * 1.06, 1.1, back - 0.02], [x * 1.08, end, back - 0.014]], w, { color: (i + flip) % 2 ? 'hairDark' : 'hair', bind, thick: 0.26, steps: 10, out: [x * 1.4, 0, -1], profile: blunt });
  }
  // 懸浮光環與兩側感測翼
  hoop(kit, [0, 1.6, -0.235], 0.165, 0.0075, 'glow', 'head', { seg: 28 });
  hoop(kit, [0, 1.6, -0.23], 0.188, 0.004, 'metal', 'head', { seg: 28 });
  for (const s of [1, -1]) {
    const c = onHead(86 * s, 14, 1.24);
    kit.strand([[c[0], c[1] - 0.03, c[2] + 0.02], c, [c[0] + 0.012 * s, c[1] + 0.05, c[2] - 0.035], [c[0] + 0.02 * s, c[1] + 0.105, c[2] - 0.08]], 0.021, 0.009, [s, 0, 0.2], 'main', 'head', { profile: (t) => 1.1 - t * 0.9, steps: 6, seg: 5, flat: true });
    kit.blob([c[0] + 0.011 * s, c[1] - 0.004, c[2] + 0.004], [0.007, 0.012, 0.012], 'glow', 'head', { seg: 8, rows: 4 });
  }
}

function clothes(kit) {
  suit(kit, 'female');
  jacket(kit, 'female');
  briefs(kit, 'female', 'legs');
  collar(kit, 0.075, 'main', 'metal', { r: 1.05, flare: 0.006 });
  // 科技服分割線
  for (const s of [1, -1]) {
    piping(kit, [[0.075 * s, 1.335, 0.052], [0.09 * s, 1.26, 0.082], [0.07 * s, 1.19, 0.099], [0.058 * s, 1.1, 0.075], [0.066 * s, 1.0, 0.07]], 'metal', torso, { width: 0.007, thick: 0.006, steps: 10 });
    piping(kit, [[0.05 * s, 1.32, -0.075], [0.07 * s, 1.2, -0.074], [0.05 * s, 1.05, -0.064]], 'metal', torso, { out: [0, 0, -1], steps: 6 });
  }
  // 太陽核心：外框、內核與四枚固定爪
  const c = [0, 1.215, 0.122];
  hoop(kit, c, 0.034, 0.0065, 'metal', torso, { seg: 16 });
  kit.blob([c[0], c[1], c[2] + 0.002], [0.024, 0.024, 0.015], 'glow', torso, { seg: 10, rows: 5 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.785; bar(kit, [[Math.sin(a) * 0.034, c[1] + Math.cos(a) * 0.034, c[2]], [Math.sin(a) * 0.046, c[1] + Math.cos(a) * 0.046, c[2] - 0.006], [Math.sin(a) * 0.058, c[1] + Math.cos(a) * 0.058, c[2] - 0.016]], 0.006, 'metal', torso, { out: [0, 0, 1], seg: 4, steps: 2 }); }
  piping(kit, [[0, 1.155, 0.099], [0, 1.08, 0.085], [0, 1.0, 0.087]], 'glow', torso, { width: 0.005, steps: 5 });
  belt(kit, 'female', 'inner', { y: 0.955, h: 0.03 });
  for (const s of [1, -1]) kit.rock([0.122 * s, 0.968, 0.036], [0.016, 0.024, 0.022], 'main', 'hips', { seg: 6 });
  // 長衣：兩側短、後方兩片硬挺尾翼
  for (const [az, l] of [[60, 0.16], [92, 0.24], [268, 0.24], [300, 0.16]]) panel(kit, az, { y: 0.985, rx: 0.118, rz: 0.096, length: l, width: 0.064, spread: 0.045, thick: 0.007, color: 'main', stripe: 'metal', profile: (t) => 0.8 + 0.3 * t });
  for (const [az, l] of [[132, 0.62], [228, 0.62]]) {
    const wing = (t) => 0.78 + 0.5 * t - Math.max(0, t - 0.7) ** 1.25 * 4.4;
    panel(kit, az, { y: 0.99, rx: 0.118, rz: 0.1, length: l, width: 0.076, spread: 0.13, thick: 0.009, color: 'main', profile: wing, steps: 9 });
    panel(kit, az, { y: 0.96, rx: 0.12, rz: 0.102, length: l - 0.09, width: 0.034, spread: 0.13, thick: 0.004, color: 'accent', profile: wing, grow: 0.01, steps: 7 });
    panel(kit, az, { y: 0.93, rx: 0.123, rz: 0.106, length: l - 0.2, width: 0.007, spread: 0.115, thick: 0.004, color: 'glow', profile: even, grow: 0.016, steps: 7 });
  }
  panel(kit, 180, { y: 0.985, rx: 0.118, rz: 0.1, length: 0.3, width: 0.07, spread: 0.05, color: 'main', profile: (t) => 0.9 - Math.max(0, t - 0.5) * 1.5 });
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { bulk: 0.93 });
    const { ring: R, x, A, F } = a;
    sleeve(kit, a, 'main');
    // 肩部六角片
    kit.rock([x(1.31) + 0.026 * s, 1.325, 0], [0.03, 0.036, 0.044], 'main', A, { seg: 6, turn: 0 });
    kit.rock([x(1.31) + 0.052 * s, 1.325, 0], [0.008, 0.016, 0.02], 'glow', A, { seg: 6, turn: 0 });
    band(kit, 1.13, 1.143, [0.034, 0.034, 0.034, x(1.136)], 0.004, 'glow', A, 12);
    // 前臂控制器
    kit.loft([R(0.9, 0.028), R(0.902, 0.041), R(1.0, 0.043), R(1.002, 0.03)], 'inner', F, { seg: 8, flat: true });
    kit.strand([[x(0.92) + 0.043 * s, 0.915, 0], [x(0.95) + 0.046 * s, 0.955, 0], [x(0.99) + 0.044 * s, 0.995, 0]], 0.021, 0.007, [s, 0, 0], 'main', F, { profile: even, steps: 2, seg: 6, flat: true });
    for (const y of [0.93, 0.952, 0.974]) bar(kit, [[x(y) + 0.0525 * s, y, -0.012], [x(y) + 0.0535 * s, y, 0], [x(y) + 0.0525 * s, y, 0.012]], 0.004, 'glow', F, { out: [s, 0, 0], steps: 2, seg: 4 });
    hand(kit, a, { palm: 'inner', tips: 'inner', size: 0.95 });
    const l = legFrame(side, s, { bulk: 0.96 });
    legSkin(kit, l, 'legs');
    piping(kit, [[l.x(0.8) + 0.07 * s, 0.8, 0], [l.x(0.65) + 0.06 * s, 0.65, 0], [l.x(0.52) + 0.046 * s, 0.53, 0]], 'metal', l.T, { width: 0.006, out: [s, 0, 0], steps: 6 });
    boot(kit, l, { top: 0.44, cuff: 'metal', foot: 1.02 });
    kit.strand([[l.x(0.43), 0.44, 0.053], [l.x(0.46), 0.49, 0.062], [l.x(0.5), 0.545, 0.061]], 0.036, 0.009, [0, 0.1, 1], 'boots', l.S, { profile: (t) => 1.05 - t * 0.7, steps: 4, seg: 6 });
    piping(kit, [[l.x(0.4), 0.4, 0.052], [l.x(0.28), 0.28, 0.041], [l.x(0.15), 0.15, 0.034]], 'glow', l.ankle, { width: 0.006, steps: 6 });
    band(kit, 0.1, 0.118, [0.03, 0.034, 0.037, l.x(0.11)], 0.004, 'metal', l.ankle, 12);
  }
}

/** 光核手槍：開放式軌道槍管，中央懸著一顆光核 */
function pistol(kit) {
  const box = (y0, y1, z0, z1, w, color) => kit.grid([[y0, 0.7], [y0 - 0.004, 1], [y1 + 0.004, 1], [y1, 0.7]].map(([y, k]) => { const m = (z0 + z1) / 2; const h = ((z1 - z0) / 2) * k; return [[w * k, y, m + h * 0.6], [w * 0.5 * k, y, m + h], [-w * 0.5 * k, y, m + h], [-w * k, y, m + h * 0.6], [-w * k, y, m - h * 0.6], [-w * 0.5 * k, y, m - h], [w * 0.5 * k, y, m - h], [w * k, y, m - h * 0.6]]; }), color, 'root', { flat: true });
  box(0.07, -0.06, 0.028, 0.098, 0.021, 'main');
  box(-0.05, -0.36, 0.086, 0.106, 0.012, 'main');
  box(-0.05, -0.33, 0.024, 0.04, 0.0105, 'metal');
  box(-0.31, -0.34, 0.03, 0.1, 0.013, 'metal');
  kit.blob([0, -0.115, 0.063], [0.016, 0.022, 0.018], 'glow', 'root', { seg: 9, rows: 5 });
  bar(kit, [[0, -0.14, 0.063], [0, -0.22, 0.063], [0, -0.35, 0.063]], 0.0055, 'glow', 'root', { seg: 6 });
  box(0.05, -0.03, 0.1, 0.114, 0.008, 'metal');
  kit.strand([[0, 0.014, 0.04], [0, 0.01, 0], [0, 0.026, -0.078]], 0.02, 0.0155, [1, 0, 0], 'inner', 'root', { profile: (t) => 0.95 + 0.12 * t, steps: 4, seg: 6 });
  kit.strand([[0, -0.02, 0.026], [0, -0.052, 0.018], [0, -0.058, -0.012], [0, -0.022, -0.02]], 0.0045, 0.0055, [1, 0, 0], 'metal', 'root', { profile: even, steps: 6, seg: 5 });
}

export const EVI = Object.freeze({
  shoulder: -0.002, scale: 1.0,
  bones: MANE.map((q, i) => [`mane${i + 1}`, i ? `mane${i}` : 'head', q]),
  flow: [{ bones: ['mane1', 'mane2', 'mane3'], gain: 0.55, offset: 0.5, avoid: 'back' }],
  weapons: { right: pistol }, hair,
  body: (kit) => { neck(kit, 0.033); clothes(kit); limbs(kit); },
});
