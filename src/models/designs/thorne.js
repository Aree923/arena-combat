import { SIDES, armFrame, band, boot, hand, legFrame, neck, piping, sleeve, torso, trouser } from '../kit/anatomy.js';
import { chain, even } from '../kit/MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, belt, collar, feather, girth, hairRing, jacket, panel, suit, tongue } from '../kit/wear.js';

/** 20 赤羽・索恩：高束短馬尾、斜襟長獵衣、背上直立箭筒，腰後三枚拖地火鳥尾羽。站得直，重心略後 */
const SHOULDER = 0.022;
const PLUME = [[0, 0.98, -0.13], [0, 0.78, -0.22], [0, 0.56, -0.29], [0, 0.34, -0.36]];

function hair(kit) {
  scalp(kit, { front: 52, low: -40 });
  // 兩側往後腦高處收攏
  hairRing(kit, { from: 68, count: 10, step: 25, els: [-22, 10, 46], r: [1.08, 1.17, 1.16], width: 0.04, end: () => [0, 1.655, -0.11], steps: 6 });
  for (const s of [1, -1]) {
    lock(kit, [onHead(18 * s, 56, 1.07), onHead(38 * s, 60, 1.19), onHead(80 * s, 60, 1.18), [0, 1.665, -0.1]], 0.036, { steps: 7, color: s > 0 ? 'hair' : 'hairDark' });
    lock(kit, [onHead(60 * s, 34, 1.07), onHead(74 * s, 6, 1.12), onHead(72 * s, -26, 1.08)], 0.02, { steps: 6, color: 'hairDark' });
  }
  lock(kit, [onHead(0, 58, 1.07), onHead(4, 68, 1.18), onHead(20, 84, 1.17), [0, 1.67, -0.1]], 0.036, { steps: 6 });
  // 幾束不聽話的瀏海
  [[-26, 14, 0.02, 0.03], [-8, 24, 0.017, 0.01], [24, 17, 0.02, 0.026]].forEach(([tip, el, w, h]) => fringe(kit, tip * 0.4, tip, el, w, { height: h, sweep: 6 }));
  // 高束短馬尾：粗而刺
  const bind = chain([['head', 1.7], ['pony1', 1.6], ['pony2', 1.42]]);
  kit.strand([[0, 1.65, -0.115], [0, 1.655, -0.14], [0, 1.655, -0.162]], 0.026, 0.026, [0, 1, 0], 'metal', 'head', { profile: even, steps: 2, seg: 8 });
  [[0, 1.4, -0.27, 0.042], [0.05, 1.46, -0.27, 0.032], [-0.05, 1.45, -0.275, 0.032], [0.028, 1.35, -0.245, 0.028], [-0.026, 1.52, -0.29, 0.028]].forEach(([x, y, z, w], i) => lock(kit, [[x * 0.2, 1.655, -0.15], [x * 0.8, 1.69, -0.215], [x, (1.62 + y) / 2, z], [x * 1.4, y, z + 0.01]], w, { color: i % 2 ? 'hairDark' : 'hair', bind, thick: 0.55, steps: 8, out: [0, 0.6, -1], profile: bang }));
  // 額帶與左耳後羽飾
  const ring = (el, r) => Array.from({ length: 16 }, (_, j) => onHead(j * 22.5, el + Math.cos((j * Math.PI) / 8) * 11, r));
  kit.grid([ring(20, 1.07), ring(21, 1.185), ring(28, 1.19), ring(29, 1.07)], 'trim', 'head');
  for (const [k, c] of [[0, 'glow'], [1, 'accent']]) feather(kit, [onHead(98, 24, 1.2), [0.19, 1.66 + k * 0.04, -0.075 - k * 0.02], [0.225, 1.77 + k * 0.03, -0.13 - k * 0.05]], 0.018, [1, 0, 0.3], c, 'head');
}

function clothes(kit) {
  suit(kit, 'male');
  jacket(kit, 'male');
  collar(kit, 0.055, 'main', 'metal', { r: 1.06 });
  // 斜襟：由左肩斜到右腰
  piping(kit, [[0.05, 1.352, 0.062], [0.02, 1.28, 0.1], [-0.03, 1.2, 0.11], [-0.075, 1.1, 0.086], [-0.094, 1.0, 0.066]], 'metal', torso, { width: 0.012, thick: 0.007, steps: 10 });
  piping(kit, [[0.078, 1.345, 0.05], [0.05, 1.275, 0.099], [0, 1.195, 0.112], [-0.046, 1.1, 0.096], [-0.066, 1.0, 0.084]], 'inner', torso, { width: 0.008, thick: 0.006, steps: 10 });
  tongue(kit, [[0.09, 1.17, 0.086], [0.075, 1.22, 0.1], [0.095, 1.275, 0.086], [0.075, 1.315, 0.07]], 0.02, 'glow', torso, [0.4, 0, 1]);
  // 寬腰封
  const [x, f, b] = girth('male', 1.02);
  kit.loft([[0.965, x - 0.004, f - 0.004, b], [0.967, x + 0.012, f + 0.012, b + 0.012], [1.05, x + 0.007, f + 0.008, b + 0.008], [1.052, x - 0.006, f - 0.006, b - 0.004]], 'boots', torso, { seg: 14 });
  for (const y of [0.985, 1.026]) band(kit, y, y + 0.012, [x + 0.009, f + 0.009, b + 0.01], 0.004, 'metal', torso, 14);
  // 長衣下襬：左前方敞開
  for (const [az, length, width] of [[330, 0.46, 0.062], [296, 0.5, 0.066], [258, 0.52, 0.068], [222, 0.5, 0.066], [138, 0.5, 0.066], [102, 0.46, 0.064]]) panel(kit, az, { length, width, lining: 'accent', profile: HEM.round, grow: 0.012, spread: 0.07 });
  panel(kit, 32, { length: 0.2, width: 0.05, color: 'accent', profile: HEM.point });
  // 右肩獸皮披肩
  for (let i = 0; i < 9; i++) { const a = (-100 - i * 21) * (Math.PI / 180); const [sx, cz] = [Math.sin(a), Math.cos(a)]; kit.strand([[-0.05 + sx * 0.07, 1.37, cz * 0.07], [-0.07 + sx * 0.12, 1.345, cz * 0.115], [-0.078 + sx * 0.142, 1.262 - (i % 2) * 0.02, cz * 0.13]], 0.034, 0.012, [sx, 0.5, cz], i % 2 ? 'boots' : 'legs', 'chest', { steps: 4, seg: 5 }); }
}

/** 直立在背上的箭筒：箭羽高過右肩 */
function quiver(kit) {
  const axis = (t) => [0.03 - t * 0.13, 1.0 + t * 0.37, -0.135 - 0.012 * t];
  bar(kit, [axis(0), axis(0.5), axis(1)], 0.044, 'boots', 'chest', { z: 0.036, out: [0, 0, -1] });
  for (const t of [0.05, 0.5, 0.95]) bar(kit, [axis(t - 0.03), axis(t), axis(t + 0.03)], 0.049, 'metal', 'chest', { z: 0.041, out: [0, 0, -1], steps: 2 });
  for (const [dx, dz, l] of [[0.018, 0.008, 1.3], [-0.018, 0.004, 1.38], [0, -0.014, 1.46]]) {
    const at = (t) => { const q = axis(t); return [q[0] + dx, q[1], q[2] + dz]; };
    bar(kit, [at(1), at(1.15), at(l)], 0.006, 'light', 'chest', { out: [0, 0, -1], seg: 4 });
    feather(kit, [at(l - 0.2), at(l - 0.06), at(l + 0.08)], 0.022, [0, 0.2, -1], 'glow', 'chest', { steps: 4 });
  }
  kit.strand([[0.128, 1.18, 0.05], [0.03, 1.255, 0.12], [-0.07, 1.33, 0.072]], 0.014, 0.006, [0, 0, 1], 'boots', torso, { profile: even, steps: 8, seg: 5 });
}

/** 腰後三枚長尾羽 */
function plumes(kit) {
  const bind = chain([['hips', 1.06], ...PLUME.map((q, i) => [`plume${i + 1}`, q[1]])]);
  for (const [dx, end, w, color] of [[0, 0.16, 0.046, 'glow'], [0.075, 0.27, 0.04, 'accent'], [-0.075, 0.24, 0.04, 'accent']]) {
    kit.strand([[dx * 0.3, 0.99, -0.125], [dx * 0.8, 0.86, -0.2], [dx * 1.3, 0.62, -0.285], [dx * 1.9, end + 0.12, -0.345], [dx * 2.5, end, -0.42]], w, 0.0055, [dx * 2, 0.35, -1], (t) => (t > 0.74 ? 'light' : color), bind, { profile: (t) => (0.35 + 0.9 * t - Math.max(0, t - 0.72) ** 1.4 * 5.4) + 0.04, steps: 11, seg: 5 });
    kit.rock([dx * 2.25, end + 0.075, -0.376], [0.017, 0.026, 0.009], 'glow', () => bind([0, end + 0.07, 0]), { seg: 6 });
  }
  belt(kit, 'male', 'metal', { y: 0.95, h: 0.016 });
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.1 });
    const { ring: R, x, F } = a;
    sleeve(kit, a, 'main', { grow: 1.02 });
    kit.loft([R(0.905, 0.029), R(0.907, 0.041), R(0.98, 0.042), R(1.04, 0.045), R(1.042, 0.03)], 'boots', F, { seg: 12 });
    for (const y of [0.925, 0.972, 1.02]) band(kit, y, y + 0.012, [0.0455, 0.0455, 0.0455, x(y)], 0.0035, 'metal', F, 12);
    hand(kit, a, { palm: 'boots', tips: 'skin', size: 1.1 });
    const l = legFrame(side, s, { bulk: 1.04 });
    trouser(kit, l, 'legs', { flare: 0.016, bottom: 0.3 });
    boot(kit, l, { top: 0.4, cuff: 'trim', heel: false, foot: 1.06 });
    for (const y of [0.14, 0.2, 0.26, 0.32]) band(kit, y, y + 0.02, [l.ring(y, 0.038 + y * 0.03)[1], 0.036 + y * 0.03, 0.045 + y * 0.05, l.x(y), -0.004], 0.003, 'accent', l.S, 12);
  }
}

/** 獵火長弓：深色弓臂、末端如鳥首回勾 */
function bow(kit) {
  for (const s of [1, -1]) {
    kit.strand([[0, 0, 0.06 * s], [0, -0.075, 0.22 * s], [0, -0.03, 0.46 * s], [0, 0.12, 0.64 * s], [0, 0.17, 0.74 * s], [0, 0.11, 0.79 * s]], 0.022, 0.016, [1, 0, 0], 'boots', 'root', { profile: (t) => 1.2 - t * 0.75, steps: 12, seg: 6 });
    for (const z of [0.12, 0.3, 0.5]) kit.strand([[0, -0.03 - (z === 0.3 ? 0.035 : 0), z * s], [0, -0.05 + (z === 0.5 ? 0.09 : -0.02), (z + 0.03) * s]].concat([[0, -0.052 + (z === 0.5 ? 0.1 : -0.022), (z + 0.045) * s]]), 0.026, 0.021, [1, 0, 0], 'metal', 'root', { profile: even, steps: 2, seg: 6 });
    tongue(kit, [[0, -0.075, 0.2 * s], [0, -0.13, 0.28 * s], [0, -0.12, 0.38 * s], [0, -0.16, 0.44 * s]], 0.02, 'glow', 'root', [1, 0, 0]);
    tongue(kit, [[0, 0.1, 0.62 * s], [0, 0.07, 0.7 * s], [0, 0.0, 0.76 * s]], 0.016, 'glow', 'root', [1, 0, 0], 4);
  }
  bar(kit, [[0, 0.165, -0.72], [0, 0.168, 0], [0, 0.165, 0.72]], 0.0032, 'light', 'root', { seg: 4, steps: 2 });
  bar(kit, [[0, 0, -0.08], [0, -0.004, 0], [0, 0, 0.08]], 0.018, 'accent', 'root');
}

export const THORNE = Object.freeze({
  shoulder: SHOULDER, scale: 1.05,
  bones: PLUME.map((q, i) => [`plume${i + 1}`, i ? `plume${i}` : 'hips', q]),
  flow: [{ bones: ['plume1', 'plume2', 'plume3', 'plume4'], gain: 0.55, offset: 0.8, avoid: 'back' }],
  weapons: { left: bow }, hair,
  body: (kit) => { neck(kit, 0.04); clothes(kit); quiver(kit); plumes(kit); limbs(kit); },
});
