import { SIDES, band, boot, hand, legSkin, piping, sleeve, armSkin, tail, torso, trouser } from './anatomy.js';
import { blend, chain, even } from './MeshKit.js';
import { motif } from './motif.js';
import { HEM, bar, bareShoulder, belt, collar, feather, girth, hemBind, hoop, jacket, panel, plate, suit } from './wear.js';

/**
 * 服裝零件庫。每個函式回傳一個零件：可以是 (kit, body) => void，
 * 或 { build, bones, flow }（需要自己的飄動骨鏈時）。body 為身體尺寸與左右肢體座標。
 */
const RAD = Math.PI / 180;
const sideOf = (sides) => SIDES.filter(([n]) => sides.includes(n));
const mix = (a, b, t) => a + (b - a) * t;
/** 以 [y, 半寬倍率, 前深倍率] 描述、貼合上衣的一圈 */
const wrap = (b, y, add = 0) => girth(b.sex, y, b.bulk).map((v) => v + add);

// ── 軀幹 ──
export const base = (color = 'inner') => (kit, b) => suit(kit, b.sex, color, b.bulk);
/** 上衣；line 為門襟樣式 */
export const coat = ({ color = 'main', bottom = 1, trim = 'trim', line = 'center', hem = true, add = 0, back = false } = {}) => (kit, b) => {
  jacket(kit, b.sex, color, { bulk: b.bulk, bottom, add });
  const at = (x, y, g = 0.003) => { const [w, f] = wrap(b, y, add); return [x, y, f * Math.sqrt(Math.max(0.05, 1 - (x / w) ** 2)) + g]; };
  const run = (points, width = 0.007, col = trim) => piping(kit, points.map(([x, y]) => at(x, y)), col, torso, { width, thick: 0.006, steps: 9 });
  const low = bottom + 0.004;
  if (line === 'center') run([[0, 1.335], [0, 1.25], [0, 1.15], [0, low]]);
  if (line === 'double') for (const s of [1, -1]) { run([[0.034 * s, 1.335], [0.046 * s, 1.25], [0.04 * s, 1.14], [0.036 * s, low]], 0.005); for (const y of [1.28, 1.21, 1.14, 1.07].filter((v) => v > bottom + 0.03)) kit.blob(at(0.026 * s, y, 0.004), [0.0075, 0.0075, 0.005], 'metal', torso, { seg: 6, rows: 3 }); }
  if (line === 'cross') { run([[-0.05, 1.34], [0.01, 1.25], [0.05, 1.13], [0.07, low]], 0.014); run([[0.05, 1.34], [0.012, 1.27], [-0.02, 1.22]], 0.014); }
  if (line === 'slant') run([[-0.045, 1.335], [-0.05, 1.27], [-0.02, 1.16], [-0.045, low]], 0.01);
  if (line === 'vee') for (const s of [1, -1]) run([[0.075 * s, 1.33], [0.052 * s, 1.24], [0.012 * s, 1.13]], 0.012);
  if (line === 'tech') for (const s of [1, -1]) { run([[0.07 * s, 1.33], [0.088 * s, 1.25], [0.058 * s, 1.17], [0.066 * s, low]], 0.0055); run([[0.024 * s, 1.31], [0.024 * s, 1.2]], 0.004, 'glow'); }
  if (line === 'web') { for (const s of [1, -1]) run([[0.09 * s, 1.31], [0.03 * s, 1.21], [0.085 * s, 1.1]], 0.006); run([[0, 1.33], [0, 1.21], [0, low]], 0.006, 'glow'); }
  if (back) for (const s of [1, -1]) piping(kit, [[0.05 * s, 1.32, -0.082 * b.bulk], [0.075 * s, 1.21, -0.086 * b.bulk], [0.045 * s, 1.08, -0.076 * b.bulk]], trim, torso, { out: [0, 0, -1], steps: 6 });
  if (hem) band(kit, bottom - 0.004, bottom + 0.014, wrap(b, bottom + 0.004, add), 0.006, trim, torso, 14);
};
/** 立領 */
export const neckline = (height, color = 'main', trim = 'trim', o) => (kit) => collar(kit, height, color, trim, o);
/** 高圍領：一圈布領蓋住下巴 */
export const cowl = ({ color = 'accent', layers = 2, r = 0.096 } = {}) => (kit) => {
  for (let i = 0; i < layers; i++) { const [y, k] = [1.352 + i * 0.038, r + i * 0.006]; kit.loft([[y - 0.024, k * 0.7, k * 0.7, k * 0.72, 0, i * 0.012], [y - 0.016, k, k * 1.05, k, 0, i * 0.012], [y + 0.006, k * 1.07, k * 1.13, k * 1.03, 0, i * 0.012], [y + 0.022, k * 0.96, k * 1.02, k * 0.94, 0, i * 0.012], [y + 0.028, k * 0.7, k * 0.74, k * 0.7, 0, i * 0.012]], i % 2 ? 'trim' : color, 'chest', { seg: 14 }); }
};
/** 胸甲。flat 為切面；ridge 為中央稜線 */
export const cuirass = ({ color = 'main', trim = 'metal', flat = true, low = 1.08, grow = 0.012, ridge = null, lames = 0, lameColor = 'accent' } = {}) => (kit, b) => {
  const ring = (y, g, dy = 0) => { const [w, f, k] = wrap(b, y, g); return [y + dy, w, f, k]; };
  kit.loft([ring(low, -0.006), ring(low, grow, 0.003), ...[1.14, 1.2, 1.25, 1.3].filter((y) => y > low + 0.02).map((y) => ring(y, grow + (y > 1.17 && y < 1.27 ? 0.008 : 0))), ring(1.343, 0.002), ring(1.346, -0.02)], color, torso, { seg: 12, flat });
  if (trim) band(kit, low - 0.01, low + 0.01, wrap(b, low, grow - 0.004), 0.007, trim, torso, 12);
  if (ridge) kit.strand([1.325, 1.24, 1.16, low + 0.01].map((y) => [0, y, wrap(b, y, grow + 0.004)[1]]), 0.016, 0.012, [0, 0, 1], ridge, torso, { profile: (t) => 1.1 - t * 0.5, steps: 5, seg: 4, flat: true });
  for (let i = 0; i < lames; i++) { const y = low - 0.034 - i * 0.034; const [w, f, k] = wrap(b, Math.max(1, y), 0.007 + i * 0.004); kit.loft([[y - 0.02, w - 0.012, f - 0.012, k - 0.012], [y - 0.018, w, f, k], [y + 0.018, w - 0.006, f - 0.005, k - 0.005], [y + 0.02, w - 0.018, f - 0.016, k - 0.016]], lameColor, torso, { seg: 12, flat: true }); }
};
/** 胸前紋章 */
export const crest = (kind, { y = 1.225, x = 0, size = 0.034, color = 'metal', core = 'glow', lift = 0.012, back = false } = {}) => (kit, b) => {
  const [, f, k] = wrap(b, y, lift);
  motif(kit, kind, [x, y, back ? -k : f], size, { color, core, bind: torso, face: back ? 'back' : 'front' });
};
/** 斜背帶與扣具 */
export const strap = ({ color = 'boots', side = 1, buckle = 'metal', pouches = 0 } = {}) => (kit, b) => {
  const f = (y) => wrap(b, y, 0.007)[1];
  kit.strand([[-0.115 * side, 1.31, 0.035], [-0.04 * side, 1.23, f(1.23)], [0.05 * side, 1.1, f(1.1) - 0.006], [0.112 * side, 1.0, 0.045]], 0.015, 0.006, [0, 0, 1], color, torso, { profile: even, steps: 9, seg: 5 });
  if (buckle) kit.rock([-0.02 * side, 1.2, f(1.2) + 0.006], [0.018, 0.018, 0.007], buckle, torso, { seg: 6 });
  for (let i = 0; i < pouches; i++) kit.rock([(0.03 + i * 0.035) * side, 1.135 - i * 0.05, f(1.1) + 0.006], [0.017, 0.022, 0.014], color, torso, { seg: 6 });
};
/** 背面交叉帶與前方 X 帶 */
export const harness = ({ color = 'trim' } = {}) => (kit, b) => {
  for (const s of [1, -1]) {
    kit.strand([[0.1 * s, 1.325, 0.03], [0.05 * s, 1.24, wrap(b, 1.24, 0.006)[1]], [-0.05 * s, 1.12, wrap(b, 1.12, 0.006)[1]]], 0.0095, 0.005, [0, 0, 1], color, torso, { profile: even, steps: 7, seg: 4 });
    kit.strand([[0.1 * s, 1.32, -0.05], [0.03 * s, 1.22, -wrap(b, 1.22, 0.006)[2]], [-0.07 * s, 1.1, -wrap(b, 1.1, 0.006)[2]]], 0.0095, 0.005, [0, 0, -1], color, torso, { profile: even, steps: 7, seg: 4 });
  }
};

// ── 腰與下半身 ──
export const waist = ({ color = 'boots', y = 0.955, h = 0.034, grow = 1, buckle = 'metal', kind = null, size = 0.026 } = {}) => (kit, b) => {
  belt(kit, b.sex, color, { y, h, bulk: b.bulk * grow });
  const z = (b.sex === 'male' ? 0.105 : 0.103) * b.bulk * grow;
  if (kind) motif(kit, kind, [0, y + h / 2, z + 0.004], size, { color: buckle, bind: 'hips' });
  else if (buckle) kit.rock([0, y + h / 2, z], [0.022, h * 0.62, 0.009], buckle, 'hips', { seg: 6 });
};
/** 束腰 */
export const corset = ({ color = 'trim', top = 1.075, lace = 'light' } = {}) => (kit, b) => {
  const r = (y, g) => [y, ...wrap(b, y, g)];
  kit.loft([r(1, -0.01), r(1.002, 0.008), r(1.035, 0.004), r(top, 0.007), r(top + 0.002, -0.01)], color, torso, { seg: 14 });
  if (lace) for (const y of [1.02, 1.04, 1.06]) bar(kit, [[-0.02, y - 0.006, wrap(b, y, 0.012)[1]], [0, y, wrap(b, y, 0.014)[1]], [0.02, y + 0.006, wrap(b, y, 0.012)[1]]], 0.0035, lace, torso, { out: [0, 0, 1], steps: 2, seg: 4 });
};
/** 腰巾；結打在 side 側並垂下兩條帶子 */
export const sash = ({ color = 'accent', side = 1, length = 0.36, width = 0.03, y = 0.965, tip = null } = {}) => (kit, b) => {
  belt(kit, b.sex, color, { y: y - 0.012, h: 0.052, bulk: b.bulk * 1.03 });
  const [x, z] = [0.118 * b.bulk * side, 0.045];
  kit.blob([x, y + 0.012, z], [0.024, 0.026, 0.026], color, 'hips', { seg: 8, rows: 4 });
  for (const [k, l] of [[-0.012, 1], [0.02, 0.76]]) kit.strand([[x, y, z + k], [x + 0.02 * side, y - length * l * 0.4, z + k + 0.012], [x + 0.03 * side, y - length * l, z + k * 1.5 + 0.02]], width, 0.004, [side, 0, 0.5], tip ? (t) => (t > 0.86 ? tip : color) : color, hemBind(side > 0 ? 62 : 298), { profile: (t) => 0.6 + 0.6 * t - Math.max(0, t - 0.88) * 6, steps: 7, seg: 5 });
};
/** 下襬。groups 為 [[方位…], 長度, 覆寫]；方位 0 為正前方、180 為背後 */
export const hem = (...groups) => (kit, b) => {
  const k = b.bulk;
  for (const [azimuths, length, o = {}] of groups) azimuths.forEach((az, i) => panel(kit, az, { rx: 0.118 * k, rz: 0.098 * k, length: Array.isArray(length) ? length[i] : length, ...o, ...(o.profile && { profile: HEM[o.profile] ?? o.profile }) }));
};
/** 一整圈下襬：n 片，前短後長 */
export const skirt = ({ n = 10, front = 0.24, back = 0.4, width = 0.06, spread = 0.07, color = 'main', alt = null, stripe = null, profile = 'round', y = 0.985, lining = null, gap = 0, thick = 0.005, flat = false } = {}) => (kit, b) => {
  for (let i = 0; i < n; i++) {
    const az = (i + 0.5) * (360 / n);
    const c = Math.cos(az * RAD);
    if (c > 1 - gap) continue;
    panel(kit, az, { y, rx: 0.118 * b.bulk, rz: 0.098 * b.bulk, length: mix(back, front, (c + 1) / 2), width, spread, color: alt && i % 2 ? alt : color, lining, stripe, profile: HEM[profile] ?? profile, grow: i % 2 ? 0.004 : 0, thick, flat, steps: 6 });
  }
};
/** 褲、襪與鞋。legs：trouser | skin | legs（緊身） */
export const legs = ({ kind = 'trouser', flare = 0, top = 0.36, cuff = 'trim', heel = true, foot = 1, strapped = false, shorts = null, sock = null, stripe = null, thigh = null } = {}) => (kit, b) => {
  for (const [side, s] of SIDES) {
    const l = b.leg(side);
    if (kind === 'trouser') trouser(kit, l, 'legs', { flare, bottom: Math.min(0.392, top - 0.006) });
    else {
      legSkin(kit, l, kind);
      if (top < 0.33) kit.loft([l.ring(0.14, 0.027, 0.03, 0.035, -0.002), l.ring(0.19, 0.033, 0.033, 0.045, -0.004), l.ring(0.25, 0.041, 0.037, 0.057, -0.008), l.ring(0.31, 0.0445, 0.041, 0.056, -0.007)], kind, l.S, { seg: 12 }); // 短靴：露出的小腿
    }
    if (sock) { const y = sock; kit.loft([l.ring(0.42, 0.047, 0.05, 0.047), l.ring(0.48, 0.046, 0.053, 0.044), l.ring(0.6, 0.0585, 0.062, 0.06), l.ring(y, 0.066, 0.069, 0.067), l.ring(y + 0.002, 0.055, 0.058, 0.056)], 'boots', l.hip, { seg: 12 }); }
    if (shorts) { kit.loft([l.ring(0.72, 0.062, 0.066), l.ring(0.722, 0.083, 0.087, 0.088), l.ring(0.8, 0.083, 0.089, 0.096), l.ring(0.88, 0.062, 0.07, 0.08)], shorts, blend(l.T, 'hips', 0.85, 0.05), { seg: 12 }); band(kit, 0.714, 0.732, [0.082 * b.lb, 0.086 * b.lb, 0.087 * b.lb, l.x(0.72)], 0.004, 'trim', l.T, 12); }
    if (thigh) band(kit, 0.66, 0.684, [0.065 * b.lb, 0.068 * b.lb, 0.066 * b.lb, l.x(0.67)], 0.005, thigh, l.T, 12);
    if (stripe) piping(kit, [[l.x(0.8) + 0.078 * b.lb * s, 0.82, 0], [l.x(0.6) + 0.0635 * b.lb * s, 0.6, 0], [l.x(0.46) + 0.053 * b.lb * s, 0.46, 0]], stripe, l.hip, { width: 0.009, out: [s, 0, 0], steps: 6 });
    boot(kit, l, { top, cuff, heel, foot });
    if (strapped) for (const y of [0.13, 0.22, 0.31].filter((v) => v < top - 0.06)) band(kit, y, y + 0.018, [0.04 * b.lb, 0.042 * b.lb, 0.054 * b.lb, l.x(y), -0.005], 0.004, 'metal', l.S, 10);
  }
};
/** 腿甲：knee 為膝蓋造型 round | spike | plate */
export const greaves = ({ color = 'metal', trim = 'trim', knee = 'plate', thigh = false, shin = true, sides = 'LR' } = {}) => (kit, b) => {
  for (const [side, s] of sideOf(sides)) {
    const l = b.leg(side);
    if (thigh) { kit.loft([l.ring(0.57, 0.05, 0.054), l.ring(0.573, 0.067, 0.071, 0.067), l.ring(0.7, 0.079, 0.084, 0.078), l.ring(0.703, 0.062, 0.066)], color, l.T, { seg: 9, flat: true }); if (trim) band(kit, 0.69, 0.708, [0.08 * b.lb, 0.085 * b.lb, 0.079 * b.lb, l.x(0.7)], 0.004, trim, l.T, 9); }
    if (knee === 'round') kit.blob([l.x(0.48), 0.485, 0.045 * b.lb], [0.04, 0.046, 0.03], color, l.S, { seg: 8, rows: 4, flat: true });
    if (knee === 'plate') plate(kit, [[l.x(0.55), 0.555, 0.053 * b.lb], [l.x(0.49), 0.49, 0.071 * b.lb], [l.x(0.42), 0.425, 0.06 * b.lb]], 0.043, [0, 0, 1], color, l.S, { steps: 3 });
    if (knee === 'spike') kit.strand([[l.x(0.46), 0.45, 0.055 * b.lb], [l.x(0.5), 0.51, 0.09 * b.lb], [l.x(0.56) + 0.01 * s, 0.6, 0.115 * b.lb]], 0.036, 0.024, [0, 0, 1], color, l.S, { profile: (t) => 1.05 - t, steps: 3, seg: 5, flat: true });
    if (shin) plate(kit, [[l.x(0.42), 0.425, 0.064 * b.lb], [l.x(0.28), 0.28, 0.06 * b.lb], [l.x(0.12), 0.125, 0.052 * b.lb]], 0.046, [0, 0, 1], color, l.S, { steps: 4, thick: 0.013, profile: (t) => 1.05 - t * 0.32 });
    if (trim && shin) kit.strand([[l.x(0.36), 0.38, 0.077 * b.lb], [l.x(0.28), 0.28, 0.074 * b.lb], [l.x(0.18), 0.18, 0.067 * b.lb]], 0.008, 0.005, [0, 0, 1], trim, l.S, { steps: 3, seg: 4 });
  }
};
/** 腰側甲片 */
export const tassets = ({ color = 'main', stripe = 'metal', az = [48, 88, 272, 312], length = 0.22, width = 0.066, profile = 'point', thick = 0.013, spread = 0.035, y = 0.965 } = {}) => (kit, b) => {
  for (const a of az) panel(kit, a, { y, rx: 0.13 * b.bulk, rz: 0.106 * b.bulk, length, width, spread, thick, color, stripe, profile: HEM[profile], steps: 5, flat: true });
};

// ── 手臂 ──
/** 袖子。kind：fit | bare | short | wide | bell | puff | loose */
export const arms = ({ kind = 'fit', color = 'main', trim = 'trim', sides = 'LR', length = 0.9, palm = 'inner', tips = 'skin', size = 1, noHand = false } = {}) => (kit, b) => {
  for (const [side] of sideOf(sides)) {
    const a = b.arm(side);
    const { x, ring: R, A, F } = a;
    if (kind === 'fit') { sleeve(kit, a, color); if (trim) band(kit, 0.898, 0.916, [0.035 * b.ab, 0.035 * b.ab, 0.035 * b.ab, x(0.905)], 0.005, trim, F, 11); }
    else {
      armSkin(kit, a);
      if (kind === 'bare') bareShoulder(kit, a, { r: 0.038 * b.ab });
      if (kind === 'short' || kind === 'puff' || kind === 'wide' || kind === 'bell' || kind === 'loose') {
        const cap = [R(1.335, 0.03, 0.036), R(1.35, 0.014)];
        if (kind === 'short') kit.loft([R(1.18, 0.036), R(1.182, 0.049), R(1.25, 0.05, 0.052), R(1.3, 0.047, 0.051), ...cap], color, a.upper, { seg: 11 });
        if (kind === 'puff') kit.loft([R(1.17, 0.034), R(1.174, 0.044), R(1.205, 0.064, 0.066), R(1.26, 0.072, 0.076), R(1.31, 0.058, 0.064), ...cap], color, a.upper, { seg: 11 });
        if (kind === 'loose') kit.loft([R(length, 0.034), R(length + 0.003, 0.05), R(0.98, 0.052), R(1.1, 0.049), R(1.2, 0.05), R(1.28, 0.05, 0.053), ...cap], color, a.upper, { seg: 11 });
        if (kind === 'wide') kit.loft([R(length, 0.05, 0.07, -0.02), R(length + 0.003, 0.064, 0.094, -0.022), R(0.98, 0.056, 0.074, -0.012), R(1.08, 0.048, 0.054, -0.002), R(1.18, 0.047), R(1.28, 0.048, 0.052), ...cap], color, a.upper, { seg: 12 });
        if (kind === 'bell') kit.loft([R(length, 0.052), R(length + 0.003, 0.078, 0.084), R(length + 0.07, 0.058, 0.06), R(1.02, 0.038), R(1.1, 0.036), R(1.2, 0.041), R(1.28, 0.046, 0.05), ...cap], color, a.upper, { seg: 12 });
        const edge = { short: [1.176, 0.048, 0.048, 0], puff: [1.166, 0.042, 0.042, 0], loose: [length - 0.004, 0.049, 0.049, 0], wide: [length - 0.004, 0.064, 0.094, -0.022], bell: [length - 0.004, 0.078, 0.084, 0] }[kind];
        if (trim) band(kit, edge[0], edge[0] + 0.02, [edge[1] * b.ab, edge[2] * b.ab, edge[2] * b.ab, x(edge[0] + 0.01), edge[3]], 0.004, trim, edge[0] > 1.1 ? A : F, 12);
      }
    }
    if (!noHand) hand(kit, a, { palm, tips, size });
  }
};
/** 前臂護具。kind：band | plate | claw | cuff | tech | wrap */
export const gauntlets = ({ kind = 'plate', color = 'metal', trim = 'trim', sides = 'LR' } = {}) => (kit, b) => {
  for (const [side, s] of sideOf(sides)) {
    const { ring: R, x, F, H } = b.arm(side);
    const r = 0.036 * b.ab;
    if (kind === 'band') for (const y of [0.915, 0.975]) band(kit, y, y + 0.022, [r, r, r, x(y)], 0.007, color, F, 10);
    if (kind === 'wrap') for (const [i, y] of [0.905, 0.932, 0.959, 0.986, 1.013].entries()) band(kit, y, y + 0.024, [r - 0.003, r - 0.003, r - 0.003, x(y)], 0.005, i % 2 ? trim : color, F, 10);
    if (kind === 'cuff') { kit.loft([R(0.9, 0.032), R(0.902, 0.053, 0.057), R(0.965, 0.044), R(0.968, 0.032)], color, F, { seg: 12 }); band(kit, 0.896, 0.912, [0.053 * b.ab, 0.057 * b.ab, 0.057 * b.ab, x(0.9)], 0.004, trim, F, 12); }
    if (kind === 'plate' || kind === 'claw') {
      kit.loft([R(0.9, 0.032), R(0.902, 0.05, 0.053), R(0.96, 0.047), R(1.05, 0.049), R(1.053, 0.034)], color, F, { seg: 8, flat: true });
      for (const y of [0.9, 1.036]) band(kit, y, y + 0.016, [0.05 * b.ab, 0.052 * b.ab, 0.052 * b.ab, x(y)], 0.004, trim, F, 8);
      kit.rock([x(0.86) + 0.036 * s, 0.848, 0.004], [0.012, 0.024, 0.034], color, H, { seg: 6 });
    }
    if (kind === 'claw') for (const [z, h] of [[0.03, 0.05], [0, 0.075], [-0.03, 0.05]]) kit.strand([[x(1.0) + 0.045 * s * b.ab, 0.99, z], [x(1.04) + 0.075 * s, 1.02, z * 1.2], [x(1.1) + 0.085 * s, 1.04 + h, z * 1.35]], 0.016, 0.01, [s, 0, 0], color, F, { profile: (t) => 1.05 - t, steps: 3, seg: 4, flat: true });
    if (kind === 'tech') { kit.loft([R(0.9, 0.028), R(0.902, 0.043), R(1.0, 0.045), R(1.002, 0.03)], color, F, { seg: 8, flat: true }); for (const y of [0.925, 0.95, 0.975]) bar(kit, [[x(y) + 0.045 * b.ab * s, y, -0.013], [x(y) + 0.048 * b.ab * s, y, 0], [x(y) + 0.045 * b.ab * s, y, 0.013]], 0.0045, 'glow', F, { out: [s, 0, 0], steps: 2, seg: 4 }); }
  }
};

// ── 肩 ──
/**
 * 肩飾。kind：dome 圓甲 | stack 疊甲 | block 方甲 | spike 尖角 | fin 鰭 | crystal 晶簇 | fur 毛領 | feather 羽 | disc 圓盤 | petal 花瓣 | rock 岩塊 | tech 科技片 | knot 繩結
 */
export const shoulders = (kind, { sides = 'LR', color = 'main', trim = 'metal', core = 'glow', size = 1, emblem = null } = {}) => (kit, b) => {
  for (const [side, s] of sideOf(sides)) {
    const { x, A } = b.arm(side);
    const up = (q) => blend(A, 'chest', 1.36, 0.05)(q);
    const c = Math.abs(x(1.31));
    const g = size;
    const dome = (y0, y1, r, col, cx = c + 0.006, flat = true, seg = 10) => kit.loft([[y0, r * 0.8, r * 0.88, r * 0.88, cx * s], [y0 + 0.004, r, r * 1.1, r * 1.1, cx * s], [mix(y0, y1, 0.55), r * 0.92, r * 1.02, r * 1.02, (cx - 0.004) * s], [mix(y0, y1, 0.85), r * 0.6, r * 0.7, r * 0.7, (cx - 0.012) * s], [y1, r * 0.22, r * 0.26, r * 0.26, (cx - 0.018) * s]], col, A, { seg, flat });
    if (kind === 'dome') { dome(1.255 - 0.02 * g, 1.375 + 0.01 * g, 0.066 * g, color, c + 0.008, false, 12); if (trim) band(kit, 1.25 - 0.02 * g, 1.27 - 0.02 * g, [0.066 * g, 0.0725 * g, 0.0725 * g, (c + 0.008) * s], 0.004, trim, A, 12); }
    if (kind === 'stack') for (let i = 0; i < 3; i++) dome(1.21 + i * 0.047 - 0.012 * g, 1.31 + i * 0.03, (0.06 + i * 0.008) * g, i % 2 ? trim : color, c + 0.006 - i * 0.004);
    if (kind === 'block') { kit.rock([(c + 0.028) * s, 1.335, 0], [0.074 * g, 0.056 * g, 0.082 * g], color, A, { seg: 6, turn: 0.52, top: 0.8, bottom: 0.86 }); band(kit, 1.288, 1.306, [0.066 * g, 0.074 * g, 0.074 * g, (c + 0.028) * s], 0.004, trim, A, 6); }
    if (kind === 'spike') { dome(1.25, 1.37, 0.066 * g, color); for (const [z, l, h] of [[0, 0.15, 0.13], [0.045, 0.1, 0.075], [-0.045, 0.1, 0.075]]) kit.strand([[(c + 0.03) * s, 1.335, z], [(c + 0.05 + l * 0.5 * g) * s, 1.36 + h * 0.3 * g, z * 1.3], [(c + 0.04 + l * g) * s, 1.36 + h * g, z * 1.6]], 0.027 * g, 0.022 * g, [0, 0, 1], trim, A, { profile: (t) => 1.06 - t, steps: 3, seg: 5, flat: true }); }
    if (kind === 'fin') { dome(1.255, 1.365, 0.06 * g, color); for (let i = 0; i < 4; i++) kit.strand([[(c + 0.01) * s, 1.33 + i * 0.012, 0.035 - i * 0.02], [(c + 0.06 + i * 0.012) * s, 1.36 + i * 0.026 * g, 0.005 - i * 0.04 * g], [(c + 0.07 + i * 0.014) * s, 1.375 + i * 0.045 * g, -0.05 - i * 0.058 * g]], 0.024 * g, 0.006, [s, 0.3, 0], i % 2 ? trim : color, up, { profile: (t) => 1.05 - t * 0.95, steps: 5, seg: 5 }); }
    if (kind === 'crystal') { dome(1.255, 1.36, 0.06 * g, color); for (const [z, dx, h, r] of [[0, 0.02, 0.16, 0.026], [0.04, 0.045, 0.1, 0.02], [-0.045, 0.04, 0.115, 0.021], [-0.01, 0.07, 0.075, 0.017]]) kit.strand([[(c + dx * 0.4) * s, 1.33, z * 0.7], [(c + dx) * s, 1.345 + h * 0.55 * g, z], [(c + dx * 1.5) * s, 1.345 + h * g, z * 1.3]], r * g, r * g, [0, 0, 1], core, A, { profile: (t) => (t < 0.6 ? 0.9 + t * 0.2 : 2.5 * (1 - t) + 0.02), steps: 4, seg: 5, flat: true }); }
    if (kind === 'fur') for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + ring * 0.35; kit.strand([[(c - 0.02 + Math.cos(a) * 0.03) * s, 1.365 - ring * 0.03, Math.sin(a) * 0.035], [(c - 0.01 + Math.cos(a) * 0.075 * g) * s, 1.36 - ring * 0.04, Math.sin(a) * 0.08 * g], [(c + Math.cos(a) * 0.1 * g) * s, 1.315 - ring * 0.05, Math.sin(a) * 0.105 * g]], 0.03 * g, 0.018, [Math.cos(a) * s, 0.5, Math.sin(a)], ring ? trim : color, up, { profile: (t) => 1 - t * 0.92, steps: 3, seg: 4 }); }
    if (kind === 'feather') for (const [row, n, len, y, col] of [[0, 7, 0.2, 1.3, trim], [1, 6, 0.15, 1.335, color], [2, 5, 0.1, 1.362, trim]]) for (let i = 0; i < n; i++) { const a = (-0.62 + (i / (n - 1)) * 1.24) * Math.PI * 0.82; const [dx, dz] = [Math.cos(a), Math.sin(a)]; const r = 0.05 - row * 0.008; feather(kit, [[(c - 0.012 + dx * r * 0.5) * s, y + 0.012, dz * r], [(c + dx * (r + 0.02)) * s, y - len * 0.32 * g, dz * (r + 0.02)], [(c + dx * (r + 0.045 * g)) * s, y - len * g, dz * (r + 0.045 * g)]], 0.026 * g, [dx * s, 0.25, dz], col, up, { steps: 4 }); }
    if (kind === 'disc') { const at = (u, v, w) => [(c + 0.045 + w) * s, 1.33 + v, u]; const ring = (r, w) => Array.from({ length: 14 }, (_, j) => { const a = (j / 14) * Math.PI * 2; return at(Math.cos(a) * r * g, Math.sin(a) * r * g, w); }); kit.grid([ring(0.02, 0.026), ring(0.055, 0.02), ring(0.086, 0.004), ring(0.086, -0.012), ring(0.03, -0.018)], color, A, { flat: true }); hoop(kit, at(0, 0, 0.004), 0.089 * g, 0.0095, trim, A, { plane: 'x', seg: 16 }); }
    if (kind === 'petal') for (let i = 0; i < 5; i++) { const a = (-0.5 + i / 4) * 2.3; kit.strand([[(c - 0.03) * s, 1.355, 0], [(c + 0.02 + Math.cos(a) * 0.05) * s, 1.35, Math.sin(a) * 0.06], [(c + 0.03 + Math.cos(a) * 0.1 * g) * s, 1.27 - 0.02 * g, Math.sin(a) * 0.11 * g]], 0.045 * g, 0.006, [Math.cos(a) * s, 0.7, Math.sin(a)], i % 2 ? trim : color, up, { profile: HEM.leaf, steps: 6, seg: 5 }); }
    if (kind === 'rock') { for (const [dx, y, z, r] of [[0.02, 1.335, 0, 0.062], [0.07, 1.31, 0.032, 0.036], [0.066, 1.35, -0.036, 0.04], [0.02, 1.395, -0.01, 0.034]]) kit.rock([(c + dx * g) * s, y, z * g], [r * g, r * 0.9 * g, r * g], y > 1.38 ? trim : color, A, { seg: 6, turn: dx * 40 }); kit.rock([(c + 0.085 * g) * s, 1.335, 0], [0.016, 0.026, 0.02], core, A, { seg: 5, top: 0.3 }); }
    if (kind === 'tech') { kit.rock([(c + 0.028) * s, 1.33, 0], [0.034 * g, 0.044 * g, 0.054 * g], color, A, { seg: 6, turn: 0 }); kit.rock([(c + 0.058 * g) * s, 1.33, 0], [0.009, 0.02 * g, 0.026 * g], core, A, { seg: 6, turn: 0 }); kit.strand([[(c + 0.02) * s, 1.36, 0.01], [(c + 0.05) * s, 1.4, -0.03], [(c + 0.075 * g) * s, 1.435 + 0.03 * g, -0.09 * g]], 0.022, 0.007, [s, 0, 0.3], trim, A, { profile: (t) => 1.05 - t * 0.85, steps: 4, seg: 5, flat: true }); }
    if (kind === 'knot') { for (let i = 0; i < 3; i++) hoop(kit, [(c + 0.004 + i * 0.012) * s, 1.262 + i * 0.022, 0], 0.057 * g, 0.0105, i % 2 ? trim : color, A, { plane: 'x', seg: 14, squash: 0.9 }); for (const z of [0.02, -0.02]) kit.strand([[(c + 0.062) * s, 1.27, z], [(c + 0.072) * s, 1.2, z * 1.3], [(c + 0.07) * s, 1.12, z * 1.5]], 0.012, 0.008, [s, 0, 0], color, A, { profile: (t) => 0.8 + t * 0.7, steps: 4, seg: 5 }); }
    if (emblem) motif(kit, emblem, [(c + (kind === 'block' ? 0.106 : 0.078) * g) * s, 1.325, 0], 0.034 * g, { color: trim, core, bind: A, face: s > 0 ? 'left' : 'right' });
  }
};

// ── 背後與飄動 ──
const FLOWS = { gain: 0.6, avoid: 'back' };
/** 披風。x 為中心偏移（單側披風）；shape：square | point | round | ragged | swallow */
export const cape = ({ name = 'cape', length = 0.8, width = 0.15, x = 0, color = 'main', lining = 'trim', edge = null, shape = 'square', top = 1.335, flare = 1.5, clasp = 'metal', gain = 0.55, z = 0 } = {}) => {
  const [y1, y2, y3] = [top - 0.17, top - 0.17 - (length - 0.17) * 0.36, top - 0.17 - (length - 0.17) * 0.7];
  const names = [1, 2, 3].map((i) => `${name}${i}`);
  return {
    bones: [[names[0], 'chest', [x * 0.9, y1, -0.135]], [names[1], names[0], [x * 1.05, y2, -0.17]], [names[2], names[1], [x * 1.15, y3, -0.2]]],
    flow: [{ ...FLOWS, bones: names, gain, offset: x * 3 }],
    build(kit) {
      const bind = chain([['chest', top], [names[0], y1], [names[1], y2], [names[2], y3]]);
      const n = Math.max(3, Math.round(width / 0.04));
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? -1 + (2 * i) / (n - 1) : 0;
        const fan = u * width;
        const cut = { square: 0, round: Math.abs(u) ** 2 * 0.12, point: (1 - Math.abs(u)) * -0.14 + 0.1, ragged: (i % 2) * 0.1, swallow: (1 - Math.abs(u)) * 0.2 }[shape];
        const end = top - length + cut;
        const px = (k) => x + fan * k;
        const back = 0.018 * Math.abs(u);
        const points = [[px(0.62), top + 0.004 - Math.abs(u) * 0.012, -0.082 + back], [px(0.9), mix(top, end, 0.2), -0.135 + back - z], [px(1 + (flare - 1) * 0.45), mix(top, end, 0.55), -0.172 + back - z], [px(flare), end, -0.215 + back - z]];
        const w = (width / (n - 1)) * 1.18;
        const profile = (t) => (0.66 + (flare - 0.66) * t) * (shape === 'square' || shape === 'round' ? 1 : 1 - Math.max(0, t - 0.82) * 4.4) + 0.01;
        kit.strand(points, w, 0.0055, [u * 0.35, 0.1, -1], edge ? (t) => (t > 0.9 ? edge : color) : color, bind, { profile, steps: 9, seg: 5 });
        if (lining) kit.strand(points.map(([a, y, z]) => [a, y + 0.006, z + 0.008]), w * 0.97, 0.003, [u * 0.35, 0.1, -1], lining, bind, { profile, steps: 7, seg: 4 });
      }
      if (clasp) for (const s of x ? [Math.sign(x)] : [1, -1]) kit.blob([x ? x * 0.7 : 0.078 * s, 1.335, 0.058], [0.017, 0.017, 0.012], clasp, 'chest', { seg: 8, rows: 4 });
    },
  };
};
/** 圍巾：繞頸一圈，一或兩條長尾 */
export const scarf = ({ color = 'trim', alt = null, length = 0.85, side = 1, tails = 1, width = 0.05, tip = null, loops = 2 } = {}) => {
  const at = (t, k) => [(0.03 + 0.14 * t + k * 0.07) * side, 1.36 - length * t, -0.1 - 0.11 * Math.sin(t * Math.PI * 0.55) - 0.05 * t];
  const names = ['scarf1', 'scarf2', 'scarf3'];
  return {
    bones: names.map((n, i) => [n, i ? names[i - 1] : 'chest', at([0.18, 0.42, 0.68][i], 0)]), flow: [{ ...FLOWS, bones: names, gain: 0.85, offset: side }],
    build(kit, b) {
      cowl({ color, layers: loops, r: 0.092 })(kit, b);
      const bind = chain([['chest', 1.36], ...[0.18, 0.42, 0.68].map((t, i) => [names[i], 1.36 - length * t])]);
      for (let k = 0; k < tails; k++) { const l = k ? 0.78 : 1; kit.strand([0, 0.2, 0.45, 0.7, 1].map((t) => at(t * l, k * (0.6 - t * 0.2))), width * (k ? 0.8 : 1), 0.0055, [-0.25 * side, 0.15, -1], tip ? (t) => (t > 0.88 ? tip : k && alt ? alt : color) : k && alt ? alt : color, bind, { profile: (t) => 0.62 + 0.5 * t - Math.max(0, t - 0.94) * 3, steps: 12, seg: 6 }); }
    },
  };
};
/** 一對長帶：由 from 高度垂下；sheer 為半透明 */
export const ribbons = ({ color = 'trim', from = 1.3, length = 0.9, x = 0.07, width = 0.032, spread = 0.2, sheer = false, tip = 'glow', name = 'rib', sides = 'LR', uneven = 0 } = {}) => {
  const at = (s, t) => [(x + spread * t * (0.6 + 0.4 * Math.sin(t * 3))) * s, from - (length - (s < 0 ? uneven : 0)) * t, -0.1 - 0.12 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.6) - t * 0.04];
  const list = sideOf(sides);
  return {
    bones: list.flatMap(([n, s]) => [0.25, 0.58].map((t, i) => [`${name}${n}${i + 1}`, i ? `${name}${n}1` : 'chest', at(s, t)])),
    flow: list.map(([n, s]) => ({ ...FLOWS, bones: [`${name}${n}1`, `${name}${n}2`], gain: 0.8, offset: s })),
    build(kit) {
      for (const [n, s] of list) kit.strand([0, 0.22, 0.48, 0.74, 1].map((t) => at(s, t)), width, sheer ? 0.0025 : 0.005, [0.25 * s, 0.1, -1], sheer ? 'sheer' : (t) => (t > 0.88 ? tip : color), chain([['chest', from], [`${name}${n}1`, from - length * 0.25], [`${name}${n}2`, from - length * 0.58]]), { profile: (t) => 0.55 + 0.7 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.7) - Math.max(0, t - 0.86) * 4, steps: 13, seg: 6, ...(sheer && { layer: 'sheer', across: true }) });
    },
  };
};
/** 半透明披肩 */
export const shawl = ({ length = 0.3, spread = 0.09, layer = 'sheer' } = {}) => (kit, b) => {
  const low = 1.33 - length;
  const c = 0.13 + b.shoulder;
  kit.loft([[low, c + spread, 0.135 + spread * 0.3, 0.13 + spread * 0.5, 0, -0.01], [low + length * 0.45, c + spread * 0.62, 0.128, 0.122], [1.315, c + 0.018, 0.105, 0.1], [1.35, 0.09, 0.078, 0.08], [1.352, 0.08, 0.07]], layer, (q) => { const m = Math.min(1, Math.max(0, (Math.abs(q[0]) - 0.1) / 0.09)) * 0.6; return [['chest', 1 - m], [q[0] > 0 ? 'armL' : 'armR', m]]; }, { seg: 20, caps: false, layer: layer === 'sheer' ? 'sheer' : 'solid', vt: (t) => 1 - t * 0.7 });
};
/** 短披肩：一片片繞肩 */
export const mantle = ({ color = 'main', trim = 'trim', length = 0.2, n = 13, open = 0.8, spread = 0.03, shape = 'square', back = 0 } = {}) => (kit, b) => {
  const w = 0.142 + b.shoulder;
  for (let i = 0; i < n; i++) {
    const az = (i / n) * 360 + 180 / n;
    const [sx, cz] = [Math.sin(az * RAD), Math.cos(az * RAD)];
    if (cz > open) continue;
    const l = length + back * Math.max(0, -cz);
    const arm = Math.abs(sx) > 0.55 ? `arm${sx > 0 ? 'L' : 'R'}` : null;
    kit.strand([[sx * 0.07, 1.37, cz * 0.07], [sx * w, 1.345, cz * 0.11], [sx * (w + spread + 0.014), 1.345 - l * 0.6, cz * 0.136], [sx * (w + spread * 1.6 + 0.018), 1.345 - l, cz * (0.142 + spread)]], (Math.PI * 2 * w) / n * 0.74, 0.0065, [sx, 0.4, cz], trim ? (t) => (t > 0.86 ? trim : color) : color, arm ? (q) => { const m = Math.min(1, Math.max(0, (1.345 - q[1]) / 0.09)) * 0.65; return [['chest', 1 - m], [arm, m]]; } : 'chest', { profile: (t) => 0.5 + 0.72 * t - (shape === 'point' ? Math.max(0, t - 0.68) * 3.2 : 0), steps: 6, seg: 5 });
  }
};
/** 背翼。kind：feather | blade | crystal | energy */
export const wings = ({ kind = 'feather', size = 1, color = 'light', alt = 'accent', y = 1.24, n = 5, droop = 0, fold = false, sides = 'LR' } = {}) => (kit) => {
  for (const [, s] of sideOf(sides)) {
    const root = [0.045 * s, y, -0.115];
    if (kind !== 'energy') kit.strand([root, [0.12 * s * size, y + 0.09 * size, -0.17], [0.24 * s * size, y + 0.15 * size - droop, -0.2]], 0.018, 0.013, [0, 0, -1], alt, 'chest', { profile: (t) => 1.1 - t * 0.5, steps: 5, seg: 5 });
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = fold ? mix(-1.28, -1.75, t) : mix(0.5, -1.15, t) - droop * 1.2;
      const l = mix(0.4, 0.24, t) * size * (fold ? 1.5 : 1);
      const from = kind === 'energy' ? [root[0] + 0.05 * s, y + 0.06 - t * 0.12, -0.14] : [mix(0.23, 0.07, t) * s * size, y + mix(0.14, 0.02, t) * size - droop * (1 - t), mix(-0.2, -0.13, t)];
      const to = [from[0] + Math.cos(a) * l * s, from[1] + Math.sin(a) * l, from[2] - 0.05 * size];
      const mid = [mix(from[0], to[0], 0.5) + 0.01 * s, mix(from[1], to[1], 0.5) + 0.03 * size, mix(from[2], to[2], 0.5) - 0.01];
      const col = i % 2 ? alt : color;
      if (kind === 'feather') feather(kit, [from, mid, to], 0.04 * size, [0, 0, -1], col, 'chest', { steps: 5 });
      if (kind === 'blade') kit.strand([from, mid, to], 0.03 * size, 0.008, [0, 0, -1], col, 'chest', { profile: (k) => (0.7 + k * 0.7) * (1 - k ** 3) + 0.02, steps: 4, seg: 4, flat: true });
      if (kind === 'crystal') kit.strand([from, mid, to], 0.026 * size, 0.02 * size, [0, 0, -1], i % 2 ? 'glow' : color, 'chest', { profile: (k) => (k < 0.55 ? 0.6 + k * 0.8 : 2.35 * (1 - k)) + 0.02, steps: 4, seg: 5, flat: true });
      if (kind === 'energy') kit.strand([from, mid, to], 0.021 * size, 0.005, [0, 0, -1], i % 2 ? 'light' : 'glow', 'chest', { profile: (k) => Math.sin((k * 0.9 + 0.1) * Math.PI) + 0.05, steps: 5, seg: 4 });
    }
  }
};
/** 背後的懸浮圓環；motifs 為環上的紋章 */
export const halo = ({ r = 0.2, y = 1.32, z = -0.24, color = 'metal', core = 'glow', beads = 0, kind = null, tilt = 0, double = false, bind = 'chest' } = {}) => (kit) => {
  const at = (a, k) => [Math.sin(a) * r * k, y + Math.cos(a) * r * k, z - Math.cos(a) * tilt];
  hoop(kit, [0, y, z], r, 0.0075, color, bind, { seg: 26 });
  if (double) hoop(kit, [0, y, z - 0.012], r * 0.8, 0.005, core, bind, { seg: 22 });
  for (let i = 0; i < beads; i++) { const a = (i / beads) * Math.PI * 2; if (kind) motif(kit, kind, at(a, 1), r * 0.22, { color, core, bind, face: 'back' }); else kit.rock(at(a, 1), [0.018, 0.026, 0.014], core, bind, { seg: 5, top: 0.35, bottom: 0.35 }); }
};
/** 浮空碎片：[x, y, z, 大小]，左右對稱。kind：rock | gem | cube | feather | drop */
export const floaters = (kind, list, { color = 'metal', core = 'glow', bind = 'chest', mirror = true } = {}) => (kit) => {
  for (const [x, y, z, r] of list) for (const s of mirror ? [1, -1] : [1]) {
    const c = [x * s, y, z];
    if (kind === 'rock') kit.rock(c, [r, r * 0.86, r * 0.92], color, bind, { seg: 6, turn: x * 20 });
    if (kind === 'gem') kit.rock(c, [r * 0.6, r * 1.3, r * 0.6], core, bind, { seg: 5, top: 0.12, bottom: 0.12 });
    if (kind === 'cube') { kit.rock(c, [r, r, r], color, bind, { seg: 4, turn: 0.78, top: 0.96, bottom: 0.96 }); kit.rock([c[0] + r * 0.72 * s, y, z], [r * 0.2, r * 0.4, r * 0.4], core, bind, { seg: 4, turn: 0.78 }); }
    if (kind === 'feather') { feather(kit, [[c[0], y + r * 1.6, z], [c[0] + r * 0.5 * s, y, z - r * 0.2], [c[0] + r * 0.2 * s, y - r * 1.8, z]], r * 0.6, [s, 0, 0.6], color, bind, { steps: 5 }); }
    if (kind === 'drop') { kit.blob(c, [r * 0.8, r, r * 0.8], core, bind, { seg: 8, rows: 5 }); kit.strand([[c[0], y + r * 0.5, z], [c[0], y + r * 1.3, z], [c[0], y + r * 2.1, z]], r * 0.55, r * 0.55, [0, 0, 1], core, bind, { profile: (t) => 1 - t, steps: 2, seg: 6 }); }
  }
};
/** 箭筒：tilt 為斜角 */
export const quiver = ({ color = 'boots', trim = 'metal', arrows = 'light', at = 'back', n = 4 } = {}) => (kit) => {
  const hip = at === 'hip';
  const p = (t) => (hip ? [-0.17 - 0.02 * t, 0.72 + t * 0.32, -0.06 - 0.06 * t] : [0.1 - t * 0.24, 1.0 + t * 0.4, -0.155 - 0.02 * Math.sin(t * Math.PI)]);
  const bind = hip ? 'hips' : 'chest';
  kit.strand([p(0), p(0.35), p(0.7), p(1)], 0.04, 0.035, [0, 0, -1], color, bind, { profile: (t) => 0.84 + t * 0.24, steps: 4, seg: 8 });
  for (const t of [0.08, 0.94]) kit.strand([p(t - 0.04), p(t), p(t + 0.04)], 0.046, 0.041, [0, 0, -1], trim, bind, { profile: even, steps: 2, seg: 8 });
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const [dx, dz] = [Math.cos(a) * 0.018, Math.sin(a) * 0.016]; const q = (t) => { const v = p(t); return [v[0] + dx, v[1], v[2] + dz]; }; const l = 0.34 + (i % 2) * 0.08; bar(kit, [q(0.96), q(1.1), q(1 + l)], 0.0055, 'metal', bind, { seg: 4, steps: 2 }); kit.strand([q(1 + l * 0.4), q(1 + l * 0.75), q(1 + l + 0.05)], 0.021, 0.004, [0, 0.3, -1], arrows, bind, { profile: (t) => 0.4 + 1.1 * t - Math.max(0, t - 0.7) * 3, steps: 4, seg: 4 }); }
};
/** 背包式裝置。kind：tank | gear | box | drum */
export const pack = (kind, { color = 'main', trim = 'metal', core = 'glow', size = 1, y = 1.2 } = {}) => (kit) => {
  const g = size;
  if (kind === 'tank') for (const s of [1, -1]) { kit.loft([[y - 0.13 * g, 0.022 * g, 0.022 * g, 0.022 * g, 0.056 * s * g, -0.16], [y - 0.11 * g, 0.042 * g, 0.042 * g, 0.042 * g, 0.056 * s * g, -0.16], [y + 0.1 * g, 0.042 * g, 0.042 * g, 0.042 * g, 0.056 * s * g, -0.16], [y + 0.125 * g, 0.02 * g, 0.02 * g, 0.02 * g, 0.056 * s * g, -0.16]], color, 'chest', { seg: 10 }); for (const dy of [-0.06, 0.05]) band(kit, y + dy * g, y + (dy + 0.02) * g, [0.042 * g, 0.042 * g, 0.042 * g, 0.056 * s * g, -0.16], 0.004, trim, 'chest', 10); kit.blob([0.056 * s * g, y + 0.135 * g, -0.16], [0.014, 0.018, 0.014], core, 'chest', { seg: 7, rows: 3 }); }
  if (kind === 'gear') { motif(kit, 'gear', [0, y, -0.16], 0.13 * g, { color, core, bind: 'chest', face: 'back' }); motif(kit, 'gear', [0.12 * g, y - 0.1 * g, -0.175], 0.075 * g, { color: trim, core, bind: 'chest', face: 'back', turn: 0.3 }); }
  if (kind === 'box') { kit.rock([0, y, -0.165], [0.105 * g, 0.12 * g, 0.055 * g], color, 'chest', { seg: 4, turn: 0.785, top: 0.94, bottom: 0.94 }); for (const s of [1, -1]) bar(kit, [[0.05 * s * g, y - 0.115 * g, -0.205], [0.05 * s * g, y, -0.212], [0.05 * s * g, y + 0.115 * g, -0.205]], 0.008, trim, 'chest', { out: [0, 0, -1], seg: 4, steps: 2 }); kit.blob([0, y, -0.21], [0.022, 0.022, 0.012], core, 'chest', { seg: 8, rows: 4 }); }
  if (kind === 'drum') { const ring = (r, z) => Array.from({ length: 14 }, (_, j) => { const a = (j / 14) * Math.PI * 2; return [Math.cos(a) * r * g, y + Math.sin(a) * r * g, z]; }); kit.grid([ring(0.05, -0.115), ring(0.11, -0.12), ring(0.11, -0.19), ring(0.04, -0.205)], color, 'chest', { flat: true }); hoop(kit, [0, y, -0.19], 0.108 * g, 0.009, trim, 'chest', { seg: 18 }); kit.blob([0, y, -0.205], [0.034 * g, 0.034 * g, 0.014], core, 'chest', { seg: 9, rows: 4 }); }
};
/** 背後的晶簇或岩簇 */
export const cluster = ({ color = 'glow', n = 6, size = 1, y = 1.22, spread = 1 } = {}) => (kit) => {
  for (let i = 0; i < n; i++) { const a = mix(-1.15, 1.15, i / (n - 1)) * spread; const l = (0.3 - Math.abs(a) * 0.07 + (i % 2) * 0.05) * size; const from = [Math.sin(a) * 0.05, y + 0.02, -0.12]; const to = [Math.sin(a) * (l + 0.05), y + Math.cos(a) * l, -0.2 - (i % 2) * 0.03]; kit.strand([from, [mix(from[0], to[0], 0.6), mix(from[1], to[1], 0.6), mix(from[2], to[2], 0.6)], to], 0.032 * size, 0.028 * size, [0, 0, -1], i % 2 ? 'accent' : color, 'chest', { profile: (t) => (t < 0.62 ? 0.75 + t * 0.4 : 2.6 * (1 - t)) + 0.02, steps: 4, seg: 5, flat: true }); }
};
/** 背後大蝴蝶結 */
export const bow = ({ color = 'trim', y = 1.0, size = 1, tails = 0.45, tip = null } = {}) => (kit) => {
  const z = -0.115;
  for (const s of [1, -1]) {
    for (const [dy, l] of [[0.045, 0.17], [-0.03, 0.14]]) kit.strand([[0.012 * s, y, z], [l * 0.55 * s * size, y + dy * size + 0.015, z - 0.035], [l * s * size, y + dy * size, z - 0.03]], 0.05 * size, 0.017, [0, 0, -1], color, 'hips', { profile: (t) => 0.35 + 0.95 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) - Math.max(0, t - 0.86) * 3.4, steps: 6, seg: 6 });
    if (tails) kit.strand([[0.02 * s, y - 0.01, z - 0.01], [0.055 * s, y - tails * 0.45, z - 0.045], [0.1 * s, y - tails, z - 0.07]], 0.034 * size, 0.005, [0.2 * s, 0, -1], tip ? (t) => (t > 0.87 ? tip : color) : color, tail(s > 0 ? 'L' : 'R'), { profile: (t) => 0.6 + 0.6 * t - Math.max(0, t - 0.9) * 5, steps: 8, seg: 5 });
  }
  kit.blob([0, y, z - 0.018], [0.026 * size, 0.03 * size, 0.022], color, 'hips', { seg: 8, rows: 4 });
};
/** 腰側或背後的刀鞘、捲軸、短杖等長條物 */
export const rod = ({ from, to, r = 0.016, color = 'boots', caps = 'metal', bind = 'hips' }) => (kit) => {
  const at = (t) => from.map((v, i) => mix(v, to[i], t));
  bar(kit, [at(0), at(0.5), at(1)], r, color, bind, { out: [0, 0, 1], seg: 7, steps: 2 });
  for (const t of [0.03, 0.97]) bar(kit, [at(t - 0.035), at(t), at(t + 0.035)], r * 1.35, caps, bind, { out: [0, 0, 1], seg: 7, steps: 2 });
};
/** 自訂零件：直接操作 MeshKit */
export const custom = (build, rig = {}) => ({ build, ...rig });
export { motif };
