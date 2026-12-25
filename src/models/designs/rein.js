import { SIDES, armFrame, band, boot, hand, legFrame, neck, piping, sleeve, torso, trouser } from '../kit/anatomy.js';
import { bang, lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, belt, briefs, collar, girth, hairRing, hoop, jacket, panel, suit } from '../kit/wear.js';

/** 23 日耀・雷恩：白金短外套、背後立起的日輪、側分捲髮。重心後仰，像站在舞台上 */
const SHOULDER = 0.02;
const curl = (t) => (0.6 + 0.62 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.8)) * (1 - t ** 4) + 0.02;

function hair(kit) {
  scalp(kit, { front: 54, low: -26 });
  // 側分大波浪：由右側分線往左翻高再落下
  [[-14, 30, 0.034, 0.05], [6, 24, 0.034, 0.075], [28, 14, 0.034, 0.07], [50, 2, 0.032, 0.05]].forEach(([tip, el, w, h], k) => lock(kit, [onHead(-24, 70, 1.07), onHead(-14 + tip * 0.35, 66, 1.2 + h), onHead(tip * 0.9, 46, 1.24 + h), onHead(tip + 5, el + 12, 1.17 + h * 0.4), onHead(tip - 4, el, 1.18)], w, { profile: curl, steps: 9, color: k % 2 ? 'hairDark' : 'hair' }));
  lock(kit, [onHead(-26, 70, 1.06), onHead(-46, 50, 1.17), onHead(-60, 22, 1.17), onHead(-58, 2, 1.12)], 0.028, { profile: curl, steps: 7 });
  lock(kit, [onHead(-30, 66, 1.06), onHead(-36, 44, 1.15), onHead(-30, 26, 1.13)], 0.018, { profile: bang, steps: 6, color: 'hairDark' });
  // 後腦兩層外捲
  hairRing(kit, { from: 70, count: 10, step: 24.5, els: [70, 34, 4], r: [1.1, 1.22, 1.2], width: 0.046, profile: curl, end: (az, i) => { const a = (az * Math.PI) / 180; return [Math.sin(a) * (0.17 + (i % 2) * 0.014), 1.545, Math.cos(a) * 0.165]; }, steps: 8 });
  hairRing(kit, { from: 82, count: 9, step: 24.5, els: [24, -8, -28], r: [1.12, 1.18, 1.1], width: 0.04, flip: 1, profile: curl, end: (az, i) => { const a = (az * Math.PI) / 180; return [Math.sin(a) * 0.14, 1.425 + (i % 2) * 0.012, Math.cos(a) * 0.14]; }, steps: 8 });
  for (const s of [1, -1]) lock(kit, [onHead(68 * s, 44, 1.06), onHead(80 * s, 10, 1.13), onHead(74 * s, -18, 1.1)], 0.022, { color: 'hairDark', steps: 6 });
}

function clothes(kit) {
  suit(kit, 'male');
  briefs(kit, 'male', 'legs');
  jacket(kit, 'male', 'main', { bottom: 1.05, add: 0.004 });
  collar(kit, 0.1, 'main', 'metal', { r: 1.2, flare: 0.022 });
  // 敞開的翻領露出深色內搭
  const [x, f] = girth('male', 1.2);
  kit.strand([[0, 1.345, 0.072], [0, 1.25, f + 0.012], [0, 1.15, f + 0.002], [0, 1.05, 0.093]], 0.034, 0.005, [0, 0, 1], 'inner', torso, { profile: (t) => 0.55 + t * 0.55, steps: 8, seg: 5 });
  for (const s of [1, -1]) {
    kit.strand([[0.036 * s, 1.35, 0.075], [0.055 * s, 1.27, 0.111], [0.044 * s, 1.18, 0.119], [0.036 * s, 1.06, 0.098]], 0.021, 0.008, [0.25 * s, 0, 1], 'trim', torso, { profile: (t) => 1.1 - t * 0.55, steps: 8, seg: 5 });
    for (const y of [1.17, 1.12]) kit.blob([0.075 * s, y, 0.101], [0.009, 0.009, 0.006], 'metal', torso, { seg: 7, rows: 3 });
    // 肩章與流蘇
    const c = 0.15 + SHOULDER;
    kit.loft([[1.335, 0.05, 0.05, 0.05, c * s], [1.338, 0.074, 0.07, 0.07, (c + 0.016) * s], [1.352, 0.062, 0.057, 0.057, (c + 0.005) * s], [1.362, 0.03, 0.032, 0.032, (c - 0.012) * s]], 'metal', 'chest', { seg: 12 });
    for (let k = 0; k < 7; k++) { const a = (-75 + k * 25) * (Math.PI / 180); bar(kit, [[(c + 0.008 + Math.cos(a) * 0.063) * s, 1.336, Math.sin(a) * 0.057], [(c + 0.012 + Math.cos(a) * 0.066) * s, 1.318, Math.sin(a) * 0.06], [(c + 0.014 + Math.cos(a) * 0.066) * s, 1.292, Math.sin(a) * 0.06]], 0.007, 'metal', `arm${s > 0 ? 'L' : 'R'}`, { steps: 2, seg: 5 }); }
  }
  band(kit, 1.044, 1.06, [girth('male', 1.05)[0] + 0.004, 0.094, 0.091], 0.006, 'metal', torso, 15);
  belt(kit, 'male', 'boots', { h: 0.03 });
  hoop(kit, [0, 0.972, 0.112], 0.022, 0.006, 'metal', 'hips', { seg: 10 });
  // 兩片短燕尾與左腰紅披帶
  for (const [az, l] of [[138, 0.56], [222, 0.56]]) panel(kit, az, { y: 1.05, length: l, width: 0.07, profile: HEM.point, lining: 'accent', stripe: 'metal', spread: 0.15 });
  panel(kit, 96, { length: 0.6, width: 0.05, color: 'accent', profile: HEM.point, stripe: 'metal', spread: 0.12 });
  // 槍套
  kit.strand([[-0.135, 0.94, 0.02], [-0.147, 0.86, 0.025], [-0.15, 0.77, 0.03]], 0.03, 0.02, [-1, 0, 0], 'boots', 'thighR', { profile: (t) => 1.1 - t * 0.45, steps: 3, seg: 7 });
  for (const s of [1]) piping(kit, [[0.02 * s, 1.3, 0.103], [0.0, 1.22, 0.124], [0.01, 1.12, 0.108]], 'accent', torso, { width: 0.012, thick: 0.006, steps: 6 });
}

/** 背後的日輪：圓環、內圈與長短光芒，固定在背上 */
function halo(kit) {
  const c = [0, 1.3, -0.185];
  hoop(kit, c, 0.21, 0.012, 'metal', 'chest', { seg: 28 });
  hoop(kit, c, 0.145, 0.008, 'glow', 'chest', { seg: 22 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const [sx, cy] = [Math.sin(a), Math.cos(a)];
    const far = i % 2 ? 0.315 : 0.4;
    kit.strand([[c[0] + sx * 0.217, c[1] + cy * 0.217, c[2]], [c[0] + sx * (far - 0.03), c[1] + cy * (far - 0.03), c[2]], [c[0] + sx * far, c[1] + cy * far, c[2]]], i % 2 ? 0.015 : 0.02, 0.007, [0, 0, -1], i % 2 ? 'glow' : 'metal', 'chest', { profile: (t) => 1.05 - t, steps: 3, seg: 4 });
  }
  bar(kit, [[0, 1.29, -0.085], [0, 1.295, -0.13], [0, 1.3, -0.185]], 0.02, 'metal', 'chest');
  kit.blob([0, 1.3, -0.196], [0.034, 0.034, 0.02], 'glow', 'chest', { seg: 10, rows: 5 });
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.03 });
    const { ring: R, x, F } = a;
    sleeve(kit, a, 'main');
    kit.loft([R(0.898, 0.03), R(0.9, 0.045, 0.047), R(0.965, 0.042), R(0.967, 0.031)], 'accent', F, { seg: 12 });
    band(kit, 0.957, 0.972, [0.0435, 0.0435, 0.0435, x(0.965)], 0.004, 'metal', F, 12);
    hand(kit, a, { palm: 'main', tips: 'main', size: 1.05 });
    const l = legFrame(side, s);
    trouser(kit, l, 'legs', { bottom: 0.41 });
    piping(kit, [[l.x(0.8) + 0.08 * s, 0.84, 0], [l.x(0.6) + 0.064 * s, 0.6, 0], [l.x(0.46) + 0.054 * s, 0.46, 0]], 'metal', l.hip, { width: 0.008, out: [s, 0, 0], steps: 7 });
    boot(kit, l, { top: 0.45, cuff: 'accent' });
    kit.strand([[l.x(0.45), 0.44, 0.06], [l.x(0.47), 0.49, 0.07], [l.x(0.5), 0.54, 0.068]], 0.04, 0.012, [0, 0.1, 1], 'boots', l.S, { profile: (t) => 1.1 - t * 0.9, steps: 4, seg: 6 });
    kit.blob([l.x(0.4), 0.405, 0.062], [0.013, 0.013, 0.007], 'metal', l.S, { seg: 8, rows: 3 });
  }
}

/** 日曜短槍：雙層槍管、扇形日芒準星。槍管沿 -Y 往前，握把沿 Z */
function pistol(kit) {
  const tube = (list, color, seg = 8) => kit.grid(list.map(([y, z, r, h = r]) => Array.from({ length: seg }, (_, j) => { const a = (Math.PI * 2 * j) / seg + 0.39; return [Math.cos(a) * r, y, z + Math.sin(a) * h]; })), color, 'root', { flat: true });
  tube([[0.075, 0.056, 0.01], [0.066, 0.056, 0.022, 0.032], [-0.12, 0.058, 0.024, 0.034], [-0.13, 0.058, 0.014]], 'main', 6);
  tube([[-0.12, 0.07, 0.014], [-0.36, 0.07, 0.0125], [-0.362, 0.07, 0.018], [-0.39, 0.07, 0.018], [-0.392, 0.07, 0.01]], 'metal');
  tube([[-0.12, 0.042, 0.01], [-0.3, 0.042, 0.009], [-0.302, 0.042, 0.004]], 'accent');
  for (let i = -2; i <= 2; i++) kit.strand([[Math.sin(i * 0.5) * 0.016, -0.05, 0.088], [Math.sin(i * 0.5) * 0.03, -0.045, 0.088 + Math.cos(i * 0.5) * 0.028], [Math.sin(i * 0.5) * 0.042, -0.04, 0.088 + Math.cos(i * 0.5) * 0.045]], 0.008, 0.005, [0, 1, 0], 'metal', 'root', { profile: (t) => 1.05 - t, steps: 2, seg: 4 });
  kit.blob([0, -0.052, 0.09], [0.015, 0.012, 0.015], 'glow', 'root', { seg: 8, rows: 4 });
  kit.strand([[0, 0.02, 0.045], [0, 0.012, 0], [0, 0.03, -0.085]], 0.022, 0.017, [1, 0, 0], 'boots', 'root', { profile: (t) => 0.9 + 0.22 * t, steps: 4, seg: 7 });
  kit.blob([0, 0.032, -0.092], [0.018, 0.024, 0.012], 'metal', 'root', { seg: 8, rows: 4 });
  kit.strand([[0, -0.02, 0.028], [0, -0.055, 0.018], [0, -0.062, -0.014], [0, -0.022, -0.022]], 0.0045, 0.0055, [1, 0, 0], 'metal', 'root', { profile: () => 1, steps: 6, seg: 5 });
}

export const REIN = Object.freeze({
  shoulder: SHOULDER, scale: 1.04,
  weapons: { right: pistol }, hair,
  body: (kit) => { neck(kit, 0.038); clothes(kit); halo(kit); limbs(kit); },
});
