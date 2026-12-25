import { SIDES, armFrame, band, boot, hand, legFrame, legSkin, neck, piping, sleeve, torso } from '../kit/anatomy.js';
import { chain } from '../kit/MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, briefs, feather, hairRing, hoop, jacket, panel, suit, tongue } from '../kit/wear.js';

/** 56 鳳羽・菲爾：長波浪髮、扇形鳳冠、張開像翅膀的羽袖、拖尾羽裙。端正、手臂總是微微張開 */
const MANE = [[0, 1.42, -0.15], [0, 1.22, -0.19], [0, 1.02, -0.2], [0, 0.84, -0.19]];
const wavy = (t) => (0.6 + 0.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.75) + 0.1 * Math.sin(t * 16)) * (1 - t ** 4) + 0.02;

function hair(kit) {
  scalp(kit, { front: 48, low: -30 });
  // 中分長瀏海
  for (const s of [1, -1]) {
    lock(kit, [onHead(2 * s, 68, 1.08), onHead(18 * s, 50, 1.2), onHead(38 * s, 26, 1.19), onHead(46 * s, 4, 1.13)], 0.028, { profile: bang, steps: 8 });
    lock(kit, [onHead(10 * s, 70, 1.08), onHead(42 * s, 46, 1.19), onHead(62 * s, 10, 1.18), onHead(62 * s, -24, 1.12), [0.112 * s, 1.37, 0.082], [0.092 * s, 1.27, 0.115], [0.112 * s, 1.17, 0.115]], 0.032, { profile: wavy, steps: 14, color: 'hairDark', bind: chain([['head', 1.55], [`front${s > 0 ? 'L' : 'R'}1`, 1.4], [`front${s > 0 ? 'L' : 'R'}2`, 1.25]]) });
  }
  fringe(kit, 0, 7, 24, 0.018, { height: 0.01 }); fringe(kit, 0, -9, 26, 0.017, { height: 0.02 });
  hairRing(kit, { from: 74, count: 9, step: 26.5, els: [78, 42, 2], r: [1.1, 1.21, 1.21], width: 0.046 });
  // 及臀波浪：左右擺動的控制點
  const bind = chain([['head', 1.55], ...MANE.map((q, i) => [`mane${i + 1}`, q[1]])]);
  [[-0.1, 0.86, 0], [-0.06, 0.74, 0.012], [-0.02, 0.8, -0.01], [0.024, 0.72, 0.01], [0.064, 0.8, -0.006], [0.104, 0.88, 0.004]].forEach(([x, end, z], i) => {
    const w = (k) => x * (1 + k * 0.12) + 0.014 * (k % 2 ? 1 : -1) * (i % 2 ? 1 : -1);
    lock(kit, [[x * 0.7, 1.655, -0.08], [w(1), 1.52, -0.155 + z], [w(2), 1.36, -0.172 + z], [w(3), 1.2, -0.19 + z], [w(4), 1.03, -0.195 + z], [w(5), end, -0.18 + z]], 0.044, { color: i % 2 ? 'hair' : 'hairDark', bind, thick: 0.4, steps: 14, out: [x * 1.5, 0, -1], profile: wavy });
  });
  crown(kit);
}

/** 鳳冠：額前寶石、向後展開的五枚金羽 */
function crown(kit) {
  kit.strand([onHead(58, 32, 1.23), onHead(30, 36, 1.24), onHead(0, 35, 1.25), onHead(-30, 36, 1.24), onHead(-58, 32, 1.23)], 0.008, 0.006, (c) => [c[0], 0, c[2]], 'metal', 'head', { profile: () => 1, steps: 12, seg: 5 });
  kit.rock(onHead(0, 38, 1.28), [0.013, 0.022, 0.009], 'trim', 'head', { seg: 6 });
  for (const s of [1, -1]) for (const [k, h, b] of [[0, 0.12, 0.05], [1, 0.1, 0.1], [2, 0.07, 0.14]]) {
    const c = onHead((58 + k * 12) * s, 34 - k * 4, 1.23);
    feather(kit, [c, [c[0] + (0.02 + k * 0.018) * s, c[1] + h * 0.55, c[2] - b * 0.35], [c[0] + (0.045 + k * 0.03) * s, c[1] + h, c[2] - b]], 0.019, [0.8 * s, 0, 1], k === 1 ? 'glow' : 'metal', 'head', { steps: 5 });
  }
  feather(kit, [onHead(0, 42, 1.25), [0, 1.755, 0.095], [0, 1.815, 0.05]], 0.016, [0, 0.2, 1], 'glow', 'head', { steps: 4 });
}

function clothes(kit) {
  suit(kit, 'female');
  jacket(kit, 'female', 'main', { top: 1.32 });
  // 交領：米白內襟、金色滾邊
  for (const [a, b, z] of [[0.085, -0.045, 0.004], [-0.085, 0.045, 0]]) {
    kit.strand([[a, 1.335, 0.056], [a * 0.62, 1.28, 0.105 + z], [a * 0.1, 1.2, 0.124 + z], [b, 1.09, 0.088 + z]], 0.022, 0.006, [0, 0, 1], 'inner', torso, { profile: () => 1, steps: 9, seg: 5 });
    kit.strand([[a * 1.25, 1.33, 0.05], [a * 0.9, 1.275, 0.1 + z], [a * 0.35, 1.19, 0.12 + z], [b * 0.6, 1.09, 0.092 + z]], 0.008, 0.007, [0, 0, 1], 'metal', torso, { profile: () => 1, steps: 9, seg: 5 });
  }
  // 頸飾
  band(kit, 1.372, 1.394, [0.037, 0.034, 0.038], 0.006, 'metal', 'neck', 12);
  kit.rock([0, 1.366, 0.044], [0.011, 0.018, 0.007], 'glow', 'neck', { seg: 6 });
  // 寬腰帶與背後大結
  kit.loft([[0.972, 0.1, 0.075, 0.08], [0.974, 0.117, 0.093, 0.099], [1.03, 0.1, 0.084, 0.084], [1.085, 0.099, 0.087, 0.083], [1.087, 0.086, 0.074, 0.07]], 'metal', torso, { seg: 13 });
  for (const y of [1.005, 1.05]) band(kit, y, y + 0.014, [0.106 - (y - 1) * 0.1, 0.0885, 0.089], 0.005, 'trim', torso, 13);
  hoop(kit, [0, 1.03, 0.096], 0.025, 0.006, 'trim', torso, { seg: 12 });
  kit.blob([0, 1.03, 0.095], [0.015, 0.015, 0.01], 'glow', torso, { seg: 8, rows: 4 });
  for (const s of [1, -1]) { kit.strand([[0, 1.04, -0.09], [0.07 * s, 1.09, -0.125], [0.12 * s, 1.05, -0.125], [0.06 * s, 1.0, -0.11], [0, 1.02, -0.095]], 0.024, 0.01, [0, 0.4, -1], 'accent', 'spine', { profile: () => 1, steps: 8, seg: 5 }); }
  // 羽裙：前短後長，兩層
  briefs(kit, 'female', 'inner');
  for (const [az, l] of [[18, 0.36], [50, 0.42], [82, 0.5], [116, 0.58], [150, 0.66], [180, 0.7], [210, 0.66], [244, 0.58], [278, 0.5], [310, 0.42], [342, 0.36]]) panel(kit, az, { y: 0.98, rx: 0.116, rz: 0.098, length: l - 0.06, width: 0.066, color: 'inner', profile: HEM.round, spread: 0.075 });
  for (const [az, l] of [[34, 0.24], [66, 0.32], [100, 0.4], [134, 0.48], [166, 0.54], [194, 0.54], [226, 0.48], [260, 0.4], [294, 0.32], [326, 0.24]]) panel(kit, az, { y: 0.985, rx: 0.122, rz: 0.104, length: l, width: 0.056, color: 'main', profile: HEM.leaf, stripe: 'metal', spread: 0.085, grow: 0.008 });
  // 三枚鳳尾
  for (const [az, l] of [[162, 0.76], [180, 0.84], [198, 0.76]]) {
    panel(kit, az, { y: 0.97, rx: 0.12, rz: 0.108, length: l, width: 0.034, color: 'glow', profile: HEM.leaf, spread: 0.15, grow: 0.024, steps: 10 });
  }
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { bulk: 0.94 });
    const { ring: R, x, F } = a;
    sleeve(kit, a, 'main');
    band(kit, 1.1, 1.12, [0.034, 0.034, 0.034, x(1.11)], 0.005, 'metal', a.A, 12);
    // 羽袖：前臂外側三層長羽，像收起的翅膀
    for (const [n, y0, l, w, color, g] of [[5, 1.06, 0.3, 0.03, 'accent', 0], [5, 1.05, 0.22, 0.028, 'main', 0.008], [4, 1.055, 0.13, 0.026, 'metal', 0.015]]) for (let i = 0; i < n; i++) {
      const b = (-66 + (i / (n - 1)) * 132 - 12) * (Math.PI / 180);
      const [dx, dz] = [Math.cos(b) * s, Math.sin(b)];
      const r = 0.034 + g;
      const long = l * (1 + 0.24 * Math.max(0, -dz));
      feather(kit, [[x(y0) + dx * r * 0.8, y0, dz * r * 0.8], [x(y0) + dx * (r + 0.03), y0 - long * 0.42, dz * (r + 0.028)], [x(y0) + dx * (r + 0.062), y0 - long, dz * (r + 0.05) - 0.02]], w, [dx, 0.2, dz], (t) => (t > 0.8 && color !== 'metal' ? 'glow' : color), F, { steps: 6 });
    }
    kit.loft([R(0.9, 0.026), R(0.902, 0.034), R(0.95, 0.034), R(0.952, 0.026)], 'inner', F, { seg: 11 });
    hand(kit, a, { palm: 'skin', tips: 'skin', size: 0.95 });
    const l = legFrame(side, s, { bulk: 0.98 });
    legSkin(kit, l, 'legs');
    boot(kit, l, { top: 0.34, cuff: 'metal' });
    tongue(kit, [[l.x(0.2), 0.2, 0.036], [l.x(0.26), 0.27, 0.042], [l.x(0.32), 0.34, 0.052], [l.x(0.36), 0.4, 0.052]], 0.02, 'metal', l.S, [0, 0, 1]);
  }
  piping(kit, [[0.06, 1.33, -0.06], [0, 1.25, -0.092], [-0.06, 1.33, -0.06]], 'metal', torso, { out: [0, 0, -1], steps: 6 });
}

/** 鳳翎弓：弓臂就是一對展開的金翼 */
function bow(kit) {
  for (const s of [1, -1]) {
    kit.strand([[0, 0, 0.05 * s], [0, -0.1, 0.2 * s], [0, -0.06, 0.42 * s], [0, 0.08, 0.6 * s], [0, 0.17, 0.68 * s]], 0.019, 0.014, [1, 0, 0], 'metal', 'root', { profile: (t) => 1.2 - t * 0.85, steps: 11, seg: 6 });
    [[0.14, 0.16, 'trim'], [0.22, 0.2, 'glow'], [0.31, 0.21, 'trim'], [0.4, 0.19, 'glow'], [0.48, 0.15, 'trim']].forEach(([z, l, c]) => feather(kit, [[0, -0.085 + Math.max(0, z - 0.3) * 0.35, z * s], [0, -0.12 - l * 0.25 + Math.max(0, z - 0.3) * 0.3, (z + l * 0.45) * s], [0, -0.1 - l * 0.35 + Math.max(0, z - 0.3) * 0.5, (z + l) * s]], 0.022, [1, 0, 0], c, 'root', { steps: 5, thick: 0.005 }));
  }
  bar(kit, [[0, 0.17, -0.68], [0, 0.172, 0], [0, 0.17, 0.68]], 0.003, 'light', 'root', { seg: 4, steps: 2 });
  bar(kit, [[0, 0, -0.07], [0, -0.004, 0], [0, 0, 0.07]], 0.016, 'accent', 'root');
  kit.rock([0, -0.04, 0], [0.017, 0.022, 0.032], 'glow', 'root', { seg: 6 });
}

export const PHIL = Object.freeze({
  scale: 1.0,
  bones: [...MANE.map((q, i) => [`mane${i + 1}`, i ? `mane${i}` : 'head', q]), ...SIDES.flatMap(([side, s]) => [[`front${side}1`, 'head', [0.112 * s, 1.41, 0.08]], [`front${side}2`, `front${side}1`, [0.095 * s, 1.28, 0.112]]])],
  flow: [
    { bones: ['mane1', 'mane2', 'mane3', 'mane4'], gain: 0.62, offset: 0.7, avoid: 'back' },
    { bones: ['frontL1', 'frontL2'], gain: 0.24, offset: 0.2, avoid: 'front' },
    { bones: ['frontR1', 'frontR2'], gain: 0.24, offset: 1.1, avoid: 'front' },
  ],
  weapons: { left: bow }, hair,
  body: (kit) => { neck(kit, 0.034); clothes(kit); limbs(kit); },
});
