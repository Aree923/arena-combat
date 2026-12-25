import { SIDES, armFrame, band, boot, hand, legFrame, legSkin, neck, sleeve, torso } from '../kit/anatomy.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, belt, hairRing, hoop, panel, plate, suit } from '../kit/wear.js';

/** 57 熾陽・薇恩：兩肩立起的日輪肩飾、外翹短髮、開衩長戰裙。昂首、雙腳站開 */
const SHOULDER = 0.03;
const BULK = 1.06;
const flick = (t) => (0.62 + 0.55 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.8)) * (1 - t ** 4) + 0.02;

function hair(kit) {
  scalp(kit, { front: 48, low: -34 });
  // 左分短髮：髮尾全部往外翹
  [[-12, 20, 0.026, 0.02], [6, 17, 0.026, 0.04], [24, 13, 0.026, 0.016]].forEach(([tip, el, w, h]) => fringe(kit, -30, tip, el, w, { height: h, sweep: -8 }));
  fringe(kit, -32, -44, 14, 0.026, { height: 0.02, sweep: 6 });
  const tips = (az, r, y) => { const a = (az * Math.PI) / 180; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  for (const s of [1, -1]) lock(kit, [onHead(46 * s, 72, 1.07), onHead(60 * s, 34, 1.17), onHead(62 * s, -6, 1.17), onHead(60 * s, -30, 1.12), tips(66 * s, 0.168, 1.43)], 0.034, { profile: flick, steps: 10 });
  hairRing(kit, { from: 78, count: 9, step: 25.5, els: [76, 36, -6], r: [1.1, 1.21, 1.21], width: 0.046, profile: flick, steps: 9, end: (az, i) => tips(az, 0.182 + (i % 2) * 0.014, 1.452 - (i % 2) * 0.012) });
  hairRing(kit, { from: 92, count: 8, step: 25.5, els: [10, -20, -36], r: [1.13, 1.16, 1.06], width: 0.038, flip: 1, profile: flick, steps: 8, end: (az) => tips(az, 0.152, 1.404) });
  // 日芒額飾
  const c = onHead(0, 36, 1.25);
  kit.blob(c, [0.014, 0.014, 0.009], 'glow', 'head', { seg: 8, rows: 4 });
  for (let i = 0; i < 5; i++) { const a = (-64 + i * 32) * (Math.PI / 180); const l = i % 2 ? 0.032 : 0.048; kit.strand([[c[0] + Math.sin(a) * 0.013, c[1] + Math.cos(a) * 0.013, c[2]], [c[0] + Math.sin(a) * l * 0.6, c[1] + Math.cos(a) * l * 0.6, c[2] - 0.004], [c[0] + Math.sin(a) * l, c[1] + Math.cos(a) * l, c[2] - 0.012]], 0.008, 0.005, [0, 0, 1], 'metal', 'head', { profile: (t) => 1.05 - t, steps: 2, seg: 4 }); }
}

/** 一枚日輪：圓盤、外環與光芒，立在肩上 */
function sunDisc(kit, s) {
  const A = `arm${s > 0 ? 'L' : 'R'}`;
  const c = [(0.15 + SHOULDER + 0.052) * s, 1.385, 0];
  const at = (u, v, w = 0) => [c[0] + w * s, c[1] + v, c[2] + u]; // 圓面朝外側
  const ring = (r, w) => Array.from({ length: 16 }, (_, j) => { const a = (j / 16) * Math.PI * 2; return at(Math.cos(a) * r, Math.sin(a) * r, w); });
  kit.grid([ring(0.02, 0.026), ring(0.05, 0.022), ring(0.078, 0.008), ring(0.08, -0.012), ring(0.03, -0.016)], 'main', A, { flat: true });
  hoop(kit, at(0, 0, 0.004), 0.082, 0.0105, 'metal', A, { plane: 'x', seg: 18 });
  kit.blob(at(0, 0, 0.026), [0.012, 0.026, 0.026], 'glow', A, { seg: 9, rows: 4 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    const far = i % 2 ? 0.122 : 0.148;
    kit.strand([at(Math.cos(a) * 0.088, Math.sin(a) * 0.088), at(Math.cos(a) * far * 0.85, Math.sin(a) * far * 0.85), at(Math.cos(a) * far, Math.sin(a) * far)], 0.0165, 0.007, [s, 0, 0], 'metal', A, { profile: (t) => 1.1 - t * 1.05, steps: 2, seg: 4 });
  }
}

function armour(kit) {
  suit(kit, 'female', 'inner', BULK);
  // 紅色板甲胸鎧
  kit.loft([[1.075, 0.092, 0.08, 0.074], [1.078, 0.11, 0.099, 0.09], [1.14, 0.118, 0.117, 0.096], [1.2, 0.133, 0.14, 0.102], [1.25, 0.14, 0.132, 0.104], [1.3, 0.134, 0.104, 0.099], [1.342, 0.098, 0.08, 0.082], [1.346, 0.078, 0.062, 0.064]], 'main', torso, { seg: 12, flat: true });
  band(kit, 1.066, 1.086, [0.106, 0.095, 0.087], 0.007, 'metal', torso, 12);
  // 胸前日紋
  kit.blob([0, 1.215, 0.143], [0.021, 0.021, 0.012], 'glow', torso, { seg: 9, rows: 4 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const l = i % 2 ? 0.045 : 0.062; const z = (r) => 0.144 - Math.abs(Math.sin(a) * r) * 0.35 - Math.max(0, -Math.cos(a)) * r * 0.45; kit.strand([[Math.sin(a) * 0.024, 1.215 + Math.cos(a) * 0.024, z(0.024)], [Math.sin(a) * l * 0.7, 1.215 + Math.cos(a) * l * 0.7, z(l * 0.7)], [Math.sin(a) * l, 1.215 + Math.cos(a) * l, z(l)]], 0.0085, 0.005, [0, 0, 1], 'metal', torso, { profile: (t) => 1.1 - t, steps: 2, seg: 4 }); }
  // 頸甲
  kit.loft([[1.33, 0.08, 0.07, 0.076], [1.335, 0.094, 0.08, 0.088], [1.395, 0.078, 0.062, 0.078, 0, -0.006], [1.398, 0.064, 0.05, 0.064, 0, -0.006]], 'accent', 'chest', { seg: 11, flat: true });
  band(kit, 1.383, 1.4, [0.079, 0.063, 0.079, 0, -0.006], 0.004, 'metal', 'chest', 11);
  // 腹部疊甲
  for (const [y, g] of [[1.042, 0.002], [1.008, 0.008]]) kit.loft([[y - 0.022, 0.088 + g, 0.07 + g, 0.07 + g], [y - 0.02, 0.1 + g, 0.082 + g, 0.082 + g], [y + 0.016, 0.092 + g, 0.077 + g, 0.077 + g], [y + 0.018, 0.08 + g, 0.066 + g, 0.066 + g]], 'accent', torso, { seg: 11, flat: true });
  belt(kit, 'female', 'metal', { y: 0.95, h: 0.034, bulk: BULK });
  // 裙甲與長戰裙
  for (const az of [42, 78, 282, 318]) panel(kit, az, { y: 0.965, rx: 0.134, rz: 0.106, length: 0.22, width: 0.066, spread: 0.035, thick: 0.013, color: 'main', stripe: 'metal', profile: HEM.point, steps: 5, flat: true });
  panel(kit, 0, { y: 0.965, rx: 0.13, rz: 0.108, length: 0.5, width: 0.056, spread: 0.02, color: 'accent', lining: 'trim', stripe: 'metal', profile: HEM.point });
  for (const [az, l] of [[108, 0.52], [138, 0.6], [166, 0.64], [194, 0.64], [222, 0.6], [252, 0.52]]) panel(kit, az, { y: 0.97, rx: 0.13, rz: 0.108, length: l, width: 0.07, spread: 0.1, color: 'accent', lining: 'trim', profile: HEM.square, grow: 0.006 });
  for (const az of [122, 180, 238]) panel(kit, az, { y: 0.97, rx: 0.136, rz: 0.116, length: 0.62, width: 0.014, spread: 0.105, color: 'metal', profile: HEM.square, grow: 0.012 });
  for (const s of [1, -1]) sunDisc(kit, s);
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.08 });
    const { ring: R, x, A, F, H } = a;
    sleeve(kit, a, 'inner');
    kit.loft([[1.27, 0.05, 0.056, 0.056, x(1.27) + 0.008 * s], [1.273, 0.066, 0.074, 0.074, x(1.27) + 0.008 * s], [1.33, 0.063, 0.07, 0.07, x(1.33) - 0.002 * s], [1.372, 0.03, 0.036, 0.036, x(1.36) - 0.016 * s]], 'main', A, { seg: 10, flat: true });
    kit.loft([R(1.13, 0.032), R(1.133, 0.044), R(1.21, 0.047), R(1.213, 0.034)], 'main', A, { seg: 9, flat: true });
    kit.loft([R(0.898, 0.03), R(0.9, 0.05, 0.052), R(0.96, 0.046), R(1.05, 0.046), R(1.053, 0.032)], 'main', F, { seg: 9, flat: true });
    for (const y of [0.9, 1.036]) band(kit, y, y + 0.016, [0.05, 0.05, 0.05, x(y)], 0.004, 'metal', F, 9);
    kit.blob([x(1.08), 1.08, -0.022], [0.034, 0.034, 0.032], 'metal', F, { seg: 8, rows: 4, flat: true });
    hand(kit, a, { palm: 'accent', tips: 'accent', size: 1.06 });
    kit.rock([x(0.86) + 0.034 * s, 0.848, 0.004], [0.011, 0.024, 0.034], 'metal', H, { seg: 6 });
    const l = legFrame(side, s, { bulk: 1.05 });
    legSkin(kit, l, 'legs');
    boot(kit, l, { top: 0.44, cuff: null, foot: 1.08 });
    // 腿甲：大腿、膝日輪、脛甲、鞋甲
    kit.loft([l.ring(0.58, 0.05, 0.054), l.ring(0.583, 0.067, 0.071, 0.067), l.ring(0.7, 0.079, 0.084, 0.078), l.ring(0.703, 0.062, 0.066, 0.062)], 'main', l.T, { seg: 9, flat: true });
    band(kit, 0.69, 0.708, [0.081, 0.086, 0.08, l.x(0.7)], 0.004, 'metal', l.T, 9);
    kit.blob([l.x(0.48), 0.482, 0.058], [0.04, 0.042, 0.024], 'metal', l.S, { seg: 9, rows: 5, flat: true });
    kit.blob([l.x(0.48), 0.482, 0.08], [0.014, 0.014, 0.008], 'glow', l.S, { seg: 7, rows: 3 });
    plate(kit, [[l.x(0.42), 0.43, 0.062], [l.x(0.3), 0.3, 0.05], [l.x(0.15), 0.15, 0.044], [l.x(0.09), 0.1, 0.052]], 0.04, [0, 0, 1], 'main', l.ankle, { profile: (t) => 1.05 - t * 0.35 });
    bar(kit, [[l.x(0.42), 0.42, 0.075], [l.x(0.3), 0.3, 0.0635], [l.x(0.16), 0.16, 0.057]], 0.006, 'metal', l.ankle, { out: [0, 0, 1], seg: 4 });
    plate(kit, [[l.x(0.06), 0.078, 0.03], [l.x(0.06), 0.064, 0.085], [l.x(0.06), 0.028, 0.17]], 0.038, [0, 1, 0.2], 'main', l.F, { thick: 0.012, steps: 3 });
  }
}

/** 日冕巨劍：劍格是一輪太陽，劍身金邊、中央鏤空透光 */
function greatsword(kit) {
  kit.grid(Array.from({ length: 12 }, (_, i) => {
    const t = i / 11;
    const z = 0.24 + 1.36 * t;
    const w = t < 0.8 ? 0.064 + 0.012 * Math.sin(t * Math.PI) : 0.071 * ((1 - t) / 0.2) + 0.0008;
    const d = 0.0145 * (1 - t * 0.55);
    return [[0, w, z], [d, w * 0.5, z], [d, -w * 0.5, z], [0, -w, z], [-d, -w * 0.5, z], [-d, w * 0.5, z]];
  }), 'light', 'root', { flat: true });
  for (const x of [1, -1]) {
    kit.strand([[0.0145 * x, 0, 0.3], [0.013 * x, 0, 0.75], [0.0095 * x, 0, 1.18]], 0.024, 0.004, [x, 0, 0], 'main', 'root', { profile: (t) => 1 - t * 0.55, steps: 7, seg: 4 });
    kit.strand([[0.0168 * x, 0, 0.34], [0.0152 * x, 0, 0.72], [0.0118 * x, 0, 1.05]], 0.009, 0.004, [x, 0, 0], 'glow', 'root', { profile: (t) => 1 - t * 0.6, steps: 6, seg: 4 });
  }
  hoop(kit, [0, 0, 0.19], 0.082, 0.0125, 'metal', 'root', { plane: 'x', seg: 20 });
  kit.blob([0, 0, 0.19], [0.026, 0.045, 0.045], 'glow', 'root', { seg: 10, rows: 5 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + Math.PI; if (Math.cos(a) > 0.72) continue; const l = i % 2 ? 0.128 : 0.156; kit.strand([[0, Math.sin(a) * 0.09, 0.19 + Math.cos(a) * 0.09], [0, Math.sin(a) * l * 0.85, 0.19 + Math.cos(a) * l * 0.85], [0, Math.sin(a) * l, 0.19 + Math.cos(a) * l]], 0.017, 0.009, [1, 0, 0], 'metal', 'root', { profile: (t) => 1.1 - t, steps: 2, seg: 4 }); }
  bar(kit, [[0, 0, -0.27], [0, 0, -0.08], [0, 0, 0.12]], 0.0155, 'accent', 'root');
  for (const z of [-0.2, -0.06, 0.07]) bar(kit, [[0, 0, z - 0.007], [0, 0, z], [0, 0, z + 0.007]], 0.019, 'metal', 'root', { steps: 2 });
  kit.blob([0, 0, -0.295], [0.024, 0.024, 0.026], 'metal', 'root', { seg: 8, rows: 4 });
}

export const VAYNE = Object.freeze({
  shoulder: SHOULDER, scale: 1.06,
  weapons: { right: greatsword }, hair,
  body: (kit) => { neck(kit, 0.036); armour(kit); limbs(kit); },
});
