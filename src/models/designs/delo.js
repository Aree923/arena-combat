import { SIDES, armFrame, band, boot, hand, legFrame, neck, sleeve, torso, trouser } from '../kit/anatomy.js';
import { even } from '../kit/MeshKit.js';
import { lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, belt, hairRing, hoop, panel, plate, suit } from '../kit/wear.js';

/** 21 熔岩・德洛：圓鼓的冷卻熔岩甲、甲縫發光、背後兩根火山噴口、大鬍子。寬而前傾，像一座移動的山 */
const SHOULDER = 0.052;
const BULK = 1.26;

function hair(kit) {
  scalp(kit, { front: 60, low: -40, r: 1.04 });
  // 全部往後梳平的短髮
  [-44, -22, 0, 22, 44].forEach((az, i) => lock(kit, [onHead(az, 56, 1.06), onHead(az * 0.9, 72, 1.15), [Math.sin(az / 57) * 0.09, 1.665, -0.07], [Math.sin(az / 57) * 0.1, 1.6, -0.135]], 0.034, { color: i % 2 ? 'hairDark' : 'hair', thick: 0.3, steps: 7 }));
  hairRing(kit, { from: 74, count: 10, step: 23.5, els: [48, 12, -30], r: [1.09, 1.16, 1.1], width: 0.038, thick: 0.3 });
  // 絡腮鬍：由鬢角連到下巴，尖端朝下
  for (let i = 0; i < 9; i++) {
    const az = -72 + i * 18;
    const front = Math.cos((az * Math.PI) / 180);
    lock(kit, [onHead(az, -22 - front * 28, 1.0), onHead(az, -40 - front * 16, 1.17), onHead(az * 0.8, -64 - front * 6, 1.3 + front * 0.1), onHead(az * 0.5, -80, 1.42 + front * 0.16)], 0.036, { color: i % 2 ? 'hair' : 'hairDark', thick: 0.55, steps: 6, profile: (t) => (0.75 + 0.45 * Math.sin(t * Math.PI)) * (1 - t ** 3) + 0.02 });
  }
  for (const s of [1, -1]) {
    lock(kit, [onHead(76 * s, 26, 1.04), onHead(76 * s, -8, 1.06), onHead(70 * s, -38, 1.03)], 0.024, { color: 'hairDark', thick: 0.4, steps: 5 });
  }
}

/** 甲面裂紋：沿曲面走的發光細縫 */
const crack = (kit, points, bind, out = [0, 0, 1], w = 0.009) => kit.strand(points, w, 0.007, out, 'glow', bind, { profile: (t) => 0.55 + Math.abs(Math.sin(t * 9)) * 0.6, steps: points.length - 1, seg: 4 });

function armour(kit) {
  suit(kit, 'male', 'inner', BULK);
  // 圓桶胸甲
  kit.loft([[1.0, 0.146, 0.122, 0.114], [1.004, 0.166, 0.142, 0.13], [1.1, 0.184, 0.164, 0.144], [1.2, 0.2, 0.17, 0.154], [1.29, 0.188, 0.14, 0.146], [1.345, 0.142, 0.1, 0.112], [1.35, 0.11, 0.08, 0.09]], 'main', torso, { seg: 13, flat: true });
  kit.loft([[1.325, 0.128, 0.098, 0.108], [1.33, 0.146, 0.116, 0.126], [1.385, 0.128, 0.096, 0.122, 0, -0.008], [1.4, 0.118, 0.084, 0.116, 0, -0.012], [1.402, 0.098, 0.066, 0.094, 0, -0.012]], 'accent', 'chest', { seg: 12, flat: true });
  crack(kit, [[-0.13, 1.24, 0.13], [-0.075, 1.19, 0.162], [-0.04, 1.225, 0.17], [0.01, 1.15, 0.17], [0.055, 1.185, 0.166], [0.12, 1.12, 0.137]], torso);
  crack(kit, [[0.01, 1.15, 0.17], [-0.02, 1.09, 0.164], [0.015, 1.02, 0.148]], torso);
  crack(kit, [[-0.04, 1.225, 0.17], [-0.02, 1.29, 0.143]], torso);
  crack(kit, [[-0.1, 1.27, -0.13], [-0.03, 1.2, -0.157], [0.03, 1.24, -0.156], [0.1, 1.14, -0.14]], torso, [0, 0, -1]);
  // 背後火山噴口
  for (const s of [1, -1]) {
    kit.strand([[0.08 * s, 1.12, -0.14], [0.115 * s, 1.32, -0.225], [0.15 * s, 1.56, -0.265]], 0.105, 0.1, [0, 0, -1], 'main', 'chest', { profile: (t) => 1.12 - t * 0.52, steps: 5, seg: 7, flat: true });
    kit.strand([[0.149 * s, 1.545, -0.263], [0.1505 * s, 1.566, -0.266], [0.151 * s, 1.574, -0.267]], 0.05, 0.048, [0, 0, -1], 'glow', 'chest', { profile: even, steps: 2, seg: 7 });
    crack(kit, [[0.17 * s, 1.5, -0.318], [0.12 * s, 1.41, -0.325], [0.145 * s, 1.31, -0.318], [0.08 * s, 1.2, -0.27]], 'chest', [0, 0, -1], 0.011);
    // 噴口旁的冷卻岩塊
    kit.rock([0.215 * s, 1.36, -0.2], [0.05, 0.08, 0.05], 'accent', 'chest', { seg: 6, turn: 0.5 * s, top: 0.35 });
    kit.rock([0.035 * s, 1.43, -0.245], [0.036, 0.075, 0.036], 'accent', 'chest', { seg: 5, turn: 0.9 * s, top: 0.35 });
  }
  belt(kit, 'male', 'boots', { bulk: BULK, h: 0.048 });
  kit.blob([0, 0.978, 0.133], [0.046, 0.036, 0.02], 'glow', 'hips', { seg: 9, rows: 5 });
  hoop(kit, [0, 0.978, 0.138], 0.045, 0.01, 'metal', 'hips', { seg: 10, squash: 0.8 });
  // 厚裙甲：六片
  for (const az of [38, 82, 134, 180, 226, 278, 322]) {
    const front = az < 60 || az > 300;
    panel(kit, az, { y: 0.965, rx: 0.15, rz: 0.12, length: front ? 0.24 : az > 100 && az < 260 ? 0.46 : 0.33, width: 0.09, spread: front ? 0.03 : 0.1, thick: 0.016, color: az % 4 ? 'main' : 'accent', profile: HEM.square, steps: 5, flat: true });
  }
  panel(kit, 0, { y: 0.96, rz: 0.122, length: 0.36, width: 0.062, spread: 0.01, color: 'trim', profile: HEM.point });
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.46 });
    const { ring: R, x, A, F, H } = a;
    sleeve(kit, a, 'inner');
    // 圓頂疊層肩甲：三層，越下越大
    const c = x(1.31);
    for (const [y, r, dx, color] of [[1.262, 0.1, 0.05, 'accent'], [1.318, 0.112, 0.03, 'main'], [1.378, 0.092, 0.004, 'accent']]) kit.loft([[y - 0.05, r * 0.84, r * 0.95, r * 0.95, c + dx * s], [y - 0.046, r, r * 1.12, r * 1.12, c + dx * s], [y + 0.004, r * 0.94, r * 1.04, r * 1.04, c + (dx - 0.008) * s], [y + 0.044, r * 0.6, r * 0.7, r * 0.7, c + (dx - 0.02) * s], [y + 0.058, r * 0.16, r * 0.2, r * 0.2, c + (dx - 0.028) * s]], color, A, { seg: 10, flat: true });
    for (const [y, r, dx] of [[1.272, 0.106, 0.048], [1.33, 0.113, 0.026]]) band(kit, y - 0.014, y, [r * 0.93, r * 1.04, r * 1.04, c + dx * s], 0.003, 'glow', A, 10);
    // 熔岩拳套
    kit.loft([R(0.9, 0.034), R(0.902, 0.052), R(0.96, 0.056), R(1.02, 0.05), R(1.06, 0.052), R(1.062, 0.034)], 'main', F, { seg: 9, flat: true });
    band(kit, 0.955, 0.966, [0.0805, 0.0805, 0.0805, x(0.96)], 0.002, 'glow', F, 9);
    kit.loft([R(1.04, 0.034), R(1.045, 0.052), R(1.1, 0.05), R(1.13, 0.034)], 'accent', F, { seg: 8, flat: true });
    hand(kit, a, { palm: 'boots', tips: 'boots', size: 1.32 });
    kit.blob([x(0.86) + 0.044 * s, 0.842, 0.004], [0.02, 0.038, 0.046], 'main', H, { seg: 7, rows: 4, flat: true });
    const l = legFrame(side, s, { bulk: 1.2 });
    trouser(kit, l, 'legs', { flare: 0.012, bottom: 0.36 });
    boot(kit, l, { top: 0.42, cuff: null, heel: false, thick: 0.004, foot: 1.26, color: 'boots' });
    // 脛甲與圓膝
    kit.loft([[0.11, 0.05, 0.052, 0.05, l.x(0.11), 0.0], [0.113, 0.06, 0.064, 0.062, l.x(0.11), 0.0], [0.26, 0.068, 0.068, 0.082, l.x(0.26), -0.008], [0.38, 0.068, 0.074, 0.072, l.x(0.38), -0.003], [0.384, 0.05, 0.05, 0.05, l.x(0.38)]], 'accent', l.S, { seg: 8, flat: true });
    for (const y of [0.13, 0.36]) band(kit, y, y + 0.03, [0.07, 0.073, 0.082, l.x(y), -0.004], 0.008, 'metal', l.S, 8);
    crack(kit, [[l.x(0.36), 0.36, 0.074], [l.x(0.3) + 0.014, 0.3, 0.068], [l.x(0.24) - 0.01, 0.23, 0.062], [l.x(0.15), 0.15, 0.063]], l.S);
    kit.blob([l.x(0.47), 0.47, 0.05], [0.054, 0.05, 0.036], 'metal', l.S, { seg: 9, rows: 5, flat: true });
    plate(kit, [[l.x(0.06), 0.09, 0.03], [l.x(0.06), 0.075, 0.09], [l.x(0.06), 0.034, 0.17]], 0.048, [0, 1, 0.2], 'accent', l.F, { thick: 0.018, steps: 3 });
  }
}

/** 熔核巨劍：厚重的斷頭劍，刃口與中央溝槽發光 */
function greatsword(kit) {
  const shape = (t) => (t < 0.9 ? 0.1 + 0.018 * t : 0.118 - (t - 0.9) * 0.2);
  kit.grid(Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    const z = 0.22 + 1.36 * t + (i === 9 ? 0.02 : 0);
    const [w, d] = [shape(t), 0.022 * (1 - t * 0.3)];
    const slant = i === 9 ? 0.07 : 0;
    return [[0, w, z - slant], [d, w * 0.55, z - slant * 0.7], [d, -w * 0.55, z], [0, -w, z], [-d, -w * 0.55, z], [-d, w * 0.55, z - slant * 0.7]];
  }), 'metal', 'root', { flat: true });
  for (const x of [1, -1]) {
    kit.strand([[0.0225 * x, 0, 0.3], [0.021 * x, 0.012, 0.6], [0.019 * x, -0.012, 0.9], [0.017 * x, 0.008, 1.2], [0.0155 * x, 0, 1.42]], 0.02, 0.006, [x, 0, 0], 'glow', 'root', { profile: (t) => 1 - t * 0.35 + Math.sin(t * 14) * 0.18, steps: 10, seg: 4 });
    for (const z of [0.5, 0.82, 1.12]) kit.strand([[0.0195 * x, 0.012, z], [0.018 * x, -0.05, z + 0.05], [0.013 * x, -0.088, z + 0.06]], 0.009, 0.005, [x, 0, 0], 'glow', 'root', { profile: (t) => 1 - t * 0.7, steps: 3, seg: 4 });
  }
  bar(kit, [[0, -0.108, 0.3], [0, -0.116, 0.8], [0, -0.122, 1.42]], 0.006, 'glow', 'root', { z: 0.012, seg: 5 });
  bar(kit, [[0, 0, -0.27], [0, 0, -0.05], [0, 0, 0.17]], 0.018, 'boots', 'root');
  kit.loft([[-0.12, 0.03, 0.04, 0.04, 0, 0.2], [-0.115, 0.044, 0.05, 0.05, 0, 0.2], [0.115, 0.044, 0.05, 0.05, 0, 0.2], [0.12, 0.03, 0.04, 0.04, 0, 0.2]], 'accent', 'root', { seg: 6, flat: true });
  kit.blob([0, 0, 0.2], [0.052, 0.034, 0.034], 'glow', 'root', { seg: 8, rows: 5 });
  kit.blob([0, 0, -0.3], [0.036, 0.036, 0.04], 'accent', 'root', { seg: 7, rows: 4, flat: true });
}

export const DELO = Object.freeze({
  shoulder: SHOULDER, scale: 1.1,
  weapons: { right: greatsword }, hair,
  body: (kit) => { neck(kit, 0.052); armour(kit); limbs(kit); },
});
