import { SIDES, armFrame, band, boot, hand, legFrame, neck, piping, sleeve, tail, torso, trouser } from '../kit/anatomy.js';
import { blend, chain, even } from '../kit/MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';

/** 08 雷羽・伊森：側分低馬尾、只蓋住左肩的羽毛披肩、腰後發光箭袋。修長、重心略後 */
const SHOULDER = 0.016;
const p = (...v) => v;
const PLUME = [[0.09, 1.3, -0.105], [0.15, 1.1, -0.15], [0.19, 0.9, -0.18]];

function hair(kit) {
  scalp(kit, { front: 48, low: -30 });
  // 側分：髮線在左，長瀏海往右掃過額頭
  [[12, 24, 0.022], [-4, 19, 0.025], [-20, 17, 0.024], [-36, 13, 0.024]].forEach(([tip, el, w], k) => fringe(kit, 36, tip, el, w, { height: [0, 0.03, 0.01, 0.036][k], sweep: 9 }));
  lock(kit, [onHead(6, 80, 1.08), onHead(-34, 56, 1.17), onHead(-56, 24, 1.18), onHead(-66, -6, 1.14), onHead(-62, -30, 1.08)], 0.027, { profile: bang, steps: 8 });
  fringe(kit, 40, 54, 12, 0.026, { height: 0.02, sweep: -5 });
  lock(kit, [onHead(46, 74, 1.07), onHead(68, 38, 1.14), onHead(72, -4, 1.15), onHead(66, -34, 1.1)], 0.027, { steps: 8 });
  for (const s of [1, -1]) lock(kit, [onHead(72 * s, 66, 1.07), onHead(88 * s, 26, 1.14), onHead(94 * s, -16, 1.13), p(0.075 * s, 1.44, -0.075)], 0.036, { color: 'hairDark', steps: 7 });
  // 後腦順著往頸後收攏
  for (let i = 0; i < 7; i++) {
    const az = 102 + i * 26;
    const a = (az * Math.PI) / 180;
    lock(kit, [onHead(az, 74, 1.08), onHead(az, 34, 1.17), onHead(az, -8, 1.17), p(Math.sin(a) * 0.05, 1.45, -0.115)], 0.043, { color: i % 2 ? 'hairDark' : 'hair', thick: 0.32, steps: 7 });
  }
  // 低馬尾：髮帶與四束，跟著三節骨擺動
  kit.strand([[0, 1.468, -0.112], [0, 1.45, -0.125], [0, 1.432, -0.134]], 0.026, 0.024, [0, 0.5, -1], 'metal', 'head', { profile: even, steps: 2, seg: 8 });
  const bind = chain([['head', 1.52], ['queue1', 1.44], ['queue2', 1.26], ['queue3', 1.08]]);
  for (const [x, end, w, color] of [[0, 0.86, 0.036, 'hair'], [0.022, 0.96, 0.028, 'hairDark'], [-0.022, 0.93, 0.028, 'hairDark'], [0.008, 1.02, 0.026, 'hair']]) lock(kit, [p(x * 0.4, 1.45, -0.122), p(x, 1.36, -0.165), p(x * 1.3, 1.18, -0.185), p(x * 0.6 + 0.012, end, -0.17)], w, { color, bind, thick: 0.5, steps: 10, out: [x * 3, 0.1, -1] });
  const c = onHead(-40, 34, 1.24); // 閃電髮夾
  kit.strand([[c[0] - 0.018, c[1] + 0.03, c[2] - 0.01], [c[0] + 0.006, c[1] + 0.006, c[2]], [c[0] - 0.012, c[1] + 0.001, c[2] - 0.004], [c[0] + 0.012, c[1] - 0.034, c[2] - 0.002]], 0.007, 0.004, [-0.6, 0.2, 0.8], 'glow', 'head', { profile: (t) => 1.1 - Math.abs(t - 0.5), steps: 6, seg: 4 });
}

/** 一枚羽毛：扁平、中脈微凸、末端圓中帶尖 */
const feather = (kit, points, width, out, color, bind) => kit.strand(points, width, 0.0045, out, color, bind, { profile: (t) => Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI * 0.62) * (1 - t ** 5) + 0.03, steps: 6, seg: 5 });

function clothes(kit) {
  kit.loft([[0.795, 0.02], [0.82, 0.114, 0.09, 0.098], [0.88, 0.126, 0.092, 0.11], [0.95, 0.114, 0.086, 0.092], [1.03, 0.1, 0.08, 0.078], [1.1, 0.104, 0.084, 0.078], [1.2, 0.12, 0.096, 0.086], [1.29, 0.122, 0.082, 0.082], [1.335, 0.086, 0.06, 0.066], [1.36, 0.05, 0.048]], 'inner', torso, { seg: 13 });
  kit.loft([[1.0, 0.11, 0.088, 0.088], [1.05, 0.108, 0.088, 0.085], [1.13, 0.117, 0.096, 0.088], [1.21, 0.134, 0.107, 0.096], [1.27, 0.139, 0.1, 0.095], [1.315, 0.134, 0.084, 0.089], [1.345, 0.104, 0.07, 0.076], [1.365, 0.07, 0.06, 0.062]], 'main', torso, { seg: 15 });
  band(kit, 0.99, 1.006, [0.112, 0.09, 0.09], 0.004, 'metal', torso, 15);
  kit.loft([[1.336, 0.066, 0.06, 0.064], [1.34, 0.075, 0.068, 0.072], [1.395, 0.065, 0.06, 0.064, 0, -0.004], [1.415, 0.069, 0.064, 0.068, 0, -0.005], [1.417, 0.058, 0.053, 0.056, 0, -0.005]], 'main', 'chest', { seg: 13 });
  band(kit, 1.402, 1.419, [0.066, 0.061, 0.065, 0, -0.005], 0.005, 'metal', 'chest', 13);
  // 斜襟與閃電滾邊
  piping(kit, [[-0.03, 1.35, 0.062], [0.02, 1.27, 0.103], [-0.012, 1.2, 0.109], [0.045, 1.1, 0.094], [0.03, 1.0, 0.09]], 'glow', torso, { width: 0.008, thick: 0.006, steps: 12 });
  kit.blob([0, 1.343, 0.075], [0.014, 0.014, 0.008], 'glow', 'chest', { seg: 8, rows: 4 });
  // 胸前皮帶連到箭袋
  kit.strand([[-0.118, 1.31, 0.052], [-0.03, 1.2, 0.115], [0.06, 1.09, 0.1], [0.118, 0.99, 0.045]], 0.017, 0.006, [0, 0, 1], 'boots', torso, { profile: even, steps: 10, seg: 5 });
  kit.loft([[0.948, 0.114, 0.089, 0.096], [0.95, 0.127, 0.1, 0.106], [0.984, 0.121, 0.096, 0.1], [0.986, 0.106, 0.082, 0.085]], 'boots', 'hips', { seg: 14 });
  kit.rock([0.02, 0.967, 0.1], [0.022, 0.018, 0.008], 'metal', 'hips', { seg: 5 });
  // 只有右側有長擺
  for (const [az, length, w] of [[205, 0.42, 0.062], [236, 0.5, 0.066], [268, 0.44, 0.06]]) {
    const a = (az * Math.PI) / 180;
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    const points = [[sx * 0.112, 0.985, cz * 0.09], [sx * 0.15, 0.86, cz * 0.13], [sx * 0.185, 0.985 - length * 0.6, cz * 0.17], [sx * 0.215, 0.985 - length, cz * 0.2]];
    kit.strand(points, w, 0.005, [sx, 0.12, cz], 'main', tail('R'), { profile: (t) => 0.8 + 0.34 * t - Math.max(0, t - 0.86) ** 1.3 * 5, steps: 8 });
    kit.strand(points.slice(1).map(([x, y, z]) => [x * 1.02, y - 0.004, z * 1.03]), 0.007, 0.005, [sx, 0.12, cz], 'metal', tail('R'), { profile: (t) => 1 - t * 0.4, steps: 4, seg: 4 });
  }
}

function mantle(kit) {
  // 三層短羽蓋住左肩，跟著上臂抬起
  const x = 0.15 + SHOULDER;
  const onArm = (q) => blend('armL', 'chest', 1.35, 0.05)(q);
  for (const [n, y, r, length, w, color] of [[7, 1.3, 0.052, 0.17, 0.027, 'accent'], [7, 1.33, 0.05, 0.125, 0.026, 'light'], [6, 1.355, 0.034, 0.09, 0.024, 'accent']]) for (let i = 0; i < n; i++) {
    const a = (-0.62 + (i / (n - 1)) * 1.24) * Math.PI * 0.8;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const c = x - 0.012;
    feather(kit, [[c + dx * r * 0.5, y + 0.012, dz * r], [c + dx * (r + 0.022), y - length * 0.32, dz * (r + 0.02)], [c + dx * (r + 0.04), y - length, dz * (r + 0.04)]], w, [dx, 0.25, dz], color, onArm);
  }
  // 羽領：從頸側繞到背後
  for (let i = 0; i < 9; i++) {
    const a = ((20 + i * 20) * Math.PI) / 180;
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    feather(kit, [[sx * 0.068, 1.395, cz * 0.066], [sx * 0.112, 1.375, cz * 0.1], [sx * 0.135, 1.305 - (i % 2) * 0.02, cz * 0.125]], 0.024, [sx, 0.5, cz], i % 2 ? 'light' : 'accent', 'chest');
  }
  // 背後垂下的長翎，末端發光
  const bind = chain([['chest', 1.42], ...PLUME.map((q, i) => [`plume${i + 1}`, q[1]])]);
  [[0.0, 0.8, 'light'], [0.035, 0.68, 'accent'], [0.07, 0.86, 'light'], [-0.03, 0.96, 'accent']].forEach(([dx, end, color], i) => {
    kit.strand([[0.05 + dx, 1.33, -0.095 - i * 0.004], [0.1 + dx, 1.16, -0.142 - i * 0.004], [0.13 + dx, (1.16 + end) / 2, -0.17 - i * 0.004], [0.15 + dx * 1.3, end, -0.2]], 0.034, 0.0055, [0.3, 0.1, -1], (t) => (t > 0.86 ? 'glow' : color), bind, { profile: (t) => Math.sin(Math.min(1, t * 1.08 + 0.1) * Math.PI * 0.6) * (1 - t ** 6) + 0.03, steps: 9, seg: 5 });
  });
}

function quiver(kit) {
  // 腰後斜掛，箭羽朝右上
  const axis = (t) => [0.1 - t * 0.29, 0.9 + t * 0.19, -0.155 - 0.012 * Math.sin(t * Math.PI)];
  kit.strand([axis(0), axis(0.35), axis(0.7), axis(1)], 0.036, 0.03, [0, 0, -1], 'boots', 'hips', { profile: (t) => 0.86 + t * 0.24, steps: 5, seg: 8 });
  for (const t of [0.1, 0.92]) kit.strand([axis(t - 0.04), axis(t), axis(t + 0.04)], 0.042, 0.036, [0, 0, -1], 'metal', 'hips', { profile: even, steps: 2, seg: 8 });
  for (const [dy, dz, l] of [[0.012, 0.006, 0.42], [-0.012, 0, 0.36], [0, -0.014, 0.46]]) {
    const at = (t) => { const q = axis(t); return [q[0], q[1] + dy, q[2] + dz]; };
    kit.strand([at(0.95), at(1.1), at(1 + l)], 0.006, 0.006, [0, 0, -1], 'glow', 'hips', { profile: even, steps: 2, seg: 4 });
    kit.strand([at(1 + l * 0.4), at(1 + l * 0.75), at(1 + l + 0.06)], 0.02, 0.004, [0, 0.3, -1], 'glow', 'hips', { profile: (t) => 0.4 + 1.1 * t - Math.max(0, t - 0.7) * 3, steps: 4, seg: 4 });
  }
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.02 });
    sleeve(kit, a, 'main');
    const { x, F } = a;
    if (s > 0) { // 左前臂護具：承受弓弦
      kit.loft([a.ring(0.91, 0.03), a.ring(0.912, 0.041), a.ring(0.97, 0.042), a.ring(1.03, 0.043, 0.044), a.ring(1.05, 0.038), a.ring(1.052, 0.03)], 'boots', F, { seg: 12 });
      for (const y of [0.925, 1.02]) band(kit, y, y + 0.014, [0.041, 0.042, 0.042, x(y)], 0.004, 'metal', F, 12);
    } else band(kit, 0.9, 0.925, [0.036, 0.036, 0.036, x(0.91)], 0.006, 'metal', F, 12);
    hand(kit, a, { palm: 'inner', tips: s > 0 ? 'skin' : 'inner', size: 1.05 });
    const l = legFrame(side, s, { bulk: 0.98 });
    trouser(kit, l, 'legs');
    boot(kit, l, { top: 0.33, cuff: 'metal' });
    piping(kit, [[l.x(0.8) + 0.078 * s, 0.82, 0], [l.x(0.6) + 0.063 * s, 0.6, 0], [l.x(0.45) + 0.053 * s, 0.46, 0], [l.x(0.35) + 0.052 * s, 0.35, 0]], 'accent', l.hip, { width: 0.008, out: [s, 0, 0], steps: 8 });
    for (const k of [0, 1]) feather(kit, [[l.x(0.3) + 0.05 * s, 0.32 - k * 0.015, -0.01], [l.x(0.3) + 0.075 * s, 0.35, -0.045 - k * 0.01], [l.x(0.3) + 0.08 * s, 0.41 - k * 0.05, -0.09]], 0.017, [s, 0, 0.2], k ? 'accent' : 'light', l.S);
  }
}

/** 雷羽弓：弓臂如展翼，外側三枚翎羽；弓身沿 Z 展開、-Y 朝前 */
function bow(kit) {
  for (const s of [1, -1]) {
    kit.strand([[0, -0.015, 0.05 * s], [0, -0.07, 0.24 * s], [0, 0.02, 0.5 * s], [0, 0.17, 0.66 * s]], 0.021, 0.0145, [1, 0, 0], 'metal', 'root', { profile: (t) => 1.25 - t * 0.85, steps: 10, seg: 6 });
    kit.strand([[0, -0.032, 0.09 * s], [0, -0.082, 0.24 * s], [0, 0.0, 0.47 * s]], 0.01, 0.017, [1, 0, 0], 'glow', 'root', { profile: (t) => 1 - t * 0.7, steps: 7, seg: 5 });
    for (const [z, l] of [[0.16, 0.13], [0.26, 0.15], [0.36, 0.12]]) kit.strand([[0, -0.07, z * s], [0, -0.085 - l * 0.3, (z + l * 0.5) * s], [0, -0.05 - l * 0.35, (z + l) * s]], 0.017, 0.004, [1, 0, 0], 'light', 'root', { profile: (t) => (0.6 + t) * (1 - t ** 4) + 0.03, steps: 5, seg: 4 });
  }
  kit.strand([[0, 0.17, -0.66], [0, 0.172, 0], [0, 0.17, 0.66]], 0.0032, 0.0032, [1, 0, 0], 'light', 'root', { profile: even, steps: 2, seg: 4 });
  kit.strand([[0, 0, -0.075], [0, -0.004, 0], [0, 0, 0.075]], 0.017, 0.016, [1, 0, 0], 'inner', 'root', { profile: even, steps: 3, seg: 8 });
  kit.rock([0, -0.03, 0], [0.016, 0.014, 0.03], 'glow', 'root', { seg: 6 });
}

export const ETHAN = Object.freeze({
  shoulder: SHOULDER, scale: 1.045,
  bones: [
    ['queue1', 'head', [0, 1.45, -0.125]], ['queue2', 'queue1', [0, 1.28, -0.18]], ['queue3', 'queue2', [0, 1.1, -0.185]],
    ...PLUME.map((q, i) => [`plume${i + 1}`, i ? `plume${i}` : 'chest', q]),
  ],
  flow: [
    { bones: ['queue1', 'queue2', 'queue3'], gain: 0.8, offset: 0.6, avoid: 'back' },
    { bones: ['plume1', 'plume2', 'plume3'], gain: 0.62, offset: 1.5, avoid: 'back' },
  ],
  weapons: { left: bow }, hair,
  body: (kit) => { neck(kit, 0.037); clothes(kit); mantle(kit); quiver(kit); limbs(kit); },
});
