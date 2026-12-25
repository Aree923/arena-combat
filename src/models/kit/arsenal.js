import { even } from './MeshKit.js';
import { bar, hoop } from './wear.js';

/**
 * 武器產生器。握把沿 +Z、原點在握把中心，刀尖位置固定（見 bodyVolumes 的 BLADES），只改形狀。
 * 每個函式回傳可直接放進設計檔 weapons 的建模函式。
 */
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

/** 刀身：keys 為 [t, 上緣, 下緣, 厚度]，上緣 +Y、下緣 -Y */
function blade(kit, z0, z1, keys, color, { glow = null, bend = 0, twist = 0 } = {}) {
  const axis = (t) => [bend * t ** 2.2, mix(z0, z1, t)];
  kit.grid(keys.map(([t, up, low, d]) => { const [y, z] = axis(t); const c = (up - low) / 2; const a = twist * t; return [[0, up], [d, c], [0, -low], [-d, c]].map(([x, v]) => [x * Math.cos(a) - v * Math.sin(a), y + x * Math.sin(a) + v * Math.cos(a), z]); }), color, 'root', { flat: true });
  if (!glow) return;
  for (const s of [1, -1]) kit.strand([0.06, 0.32, 0.6, 0.84].map((t) => { const [y, z] = axis(t); const i = Math.max(1, keys.findIndex((k) => k[0] >= t)); const [a, b] = [keys[i - 1], keys[i]]; const k = (t - a[0]) / (b[0] - a[0] || 1); return [s * (mix(a[3], b[3], k) + 0.0012), y + (mix(a[1], b[1], k) - mix(a[2], b[2], k)) / 2, z]; }), 0.0075, 0.0022, [s, 0, 0], glow, 'root', { profile: (t) => 1 - t * 0.7, steps: 6, seg: 4 });
}
const hilt = (kit, z0, z1, { grip = 'boots', ring = 'metal', r = 0.0145, pommel = 'metal', gem = 'glow' } = {}) => {
  bar(kit, [[0, 0, z0], [0, 0, (z0 + z1) / 2], [0, 0, z1]], r, grip, 'root');
  for (const t of [0.12, 0.5, 0.88]) { const z = mix(z0, z1, t); bar(kit, [[0, 0, z - 0.006], [0, 0, z], [0, 0, z + 0.006]], r * 1.22, ring, 'root', { steps: 2 }); }
  kit.rock([0, 0, z0 - 0.012], [r * 1.5, r * 1.7, 0.02], pommel, 'root', { seg: 6 });
  if (gem) kit.blob([0, 0, z0 - 0.034], [r * 0.8, r * 0.8, r * 0.9], gem, 'root', { seg: 7, rows: 3 });
};
/** 護手。cross 十字 | wing 翼 | disc 圓盤 | basket 護籠 | claw 爪 | ring 環 | shard 晶簇 | none */
function guard(kit, kind, z, size, color, core = 'glow') {
  const arm = (points, r, col = color, profile = (t) => 1.15 - t * 0.7) => kit.strand(points, r, r * 1.05, [1, 0, 0], col, 'root', { profile, steps: 5, seg: 5, flat: true });
  if (kind === 'cross') for (const s of [1, -1]) arm([[0, 0.006 * s, z], [0, 0.055 * s * size, z + 0.004], [0, 0.105 * s * size, z + 0.018]], 0.015);
  if (kind === 'wing') for (const s of [1, -1]) { arm([[0, 0.006 * s, z], [0, 0.07 * s * size, z + 0.03], [0, 0.11 * s * size, z + 0.105 * size]], 0.018); arm([[0, 0.006 * s, z], [0, 0.05 * s * size, z + 0.045], [0, 0.07 * s * size, z + 0.11 * size]], 0.012, 'light'); }
  if (kind === 'disc') { const ring = (r, w) => Array.from({ length: 12 }, (_, j) => { const a = (j / 12) * Math.PI * 2; return [Math.cos(a) * r * 0.8, Math.sin(a) * r, z + w]; }); kit.grid([ring(0.012, -0.01), ring(0.058 * size, -0.006), ring(0.06 * size, 0.006), ring(0.012, 0.012)], color, 'root', { flat: true }); }
  if (kind === 'basket') { for (const x of [-0.02, 0, 0.02]) arm([[x, 0.02, z], [x * 1.5, 0.07, z - 0.05], [x, 0.045, z - 0.13], [0, 0.012, z - 0.16]], 0.007, color, even); guard(kit, 'disc', z, size * 0.9, color); }
  if (kind === 'claw') for (const s of [1, -1]) arm([[0, 0.006 * s, z], [0, 0.075 * s * size, z - 0.012], [0, 0.09 * s * size, z + 0.05], [0, 0.055 * s * size, z + 0.09]], 0.014, color, (t) => 1.1 - t);
  if (kind === 'ring') { hoop(kit, [0, 0, z + 0.045], 0.058 * size, 0.0085, color, 'root', { plane: 'x', seg: 16 }); kit.blob([0, 0, z + 0.045], [0.011, 0.02, 0.02], core, 'root', { seg: 8, rows: 4 }); return; }
  if (kind === 'shard') for (const [y, l, r] of [[0.03, 0.09, 0.015], [-0.03, 0.09, 0.015], [0.055, 0.055, 0.011], [-0.055, 0.055, 0.011]]) arm([[0, y * 0.5, z - 0.01], [0, y * size, z + l * 0.5], [0, y * 1.5 * size, z + l * size]], r, core, (t) => (t < 0.6 ? 0.9 : 2.3 * (1 - t)) + 0.02);
  if (kind !== 'none' && core) kit.blob([0, 0, z], [0.015, 0.02, 0.017], core, 'root', { seg: 8, rows: 4 });
}

/** 刀身外形：回傳 [t, 上緣, 下緣, 厚度] */
const SHAPES = {
  straight: (w) => [[0, w, w, 0.008], [0.12, w * 0.92, w * 0.92, 0.0085], [0.82, w * 0.72, w * 0.72, 0.007], [1, 0.001, 0.001, 0.0008]],
  leaf: (w) => [[0, w * 0.55, w * 0.55, 0.008], [0.3, w * 0.62, w * 0.62, 0.0085], [0.62, w * 1.15, w * 1.15, 0.0085], [0.82, w * 0.85, w * 0.85, 0.006], [1, 0.001, 0.001, 0.0008]],
  saber: (w) => [[0, w * 0.7, w * 0.8, 0.0075], [0.4, w * 0.66, w * 0.86, 0.0075], [0.8, w * 0.5, w * 0.8, 0.006], [1, 0.001, 0.001, 0.0008]],
  broad: (w) => [[0, w * 0.9, w * 0.9, 0.012], [0.08, w * 1.1, w * 1.1, 0.013], [0.78, w * 1.05, w * 1.05, 0.011], [0.88, w * 0.8, w * 0.8, 0.009], [1, 0.002, 0.002, 0.001]],
  cleaver: (w) => [[0, w * 0.5, w * 0.7, 0.012], [0.1, w * 0.5, w * 1.15, 0.013], [0.85, w * 0.5, w * 1.5, 0.011], [0.93, w * 0.42, w * 1.1, 0.008], [1, w * 0.2, w * 0.05, 0.002]],
  saw: (w) => Array.from({ length: 12 }, (_, i) => { const t = i / 11; const k = t < 0.88 ? 1 : (1 - t) / 0.12; return [t, w * (i % 2 ? 1.18 : 0.82) * k + 0.001, w * (i % 2 ? 1.18 : 0.82) * k + 0.001, 0.009 * k + 0.0008]; }),
  crystal: (w) => [[0, w * 0.7, w * 0.5, 0.014], [0.18, w * 1.2, w * 0.8, 0.018], [0.42, w * 0.8, w * 1.15, 0.017], [0.7, w * 1.05, w * 0.75, 0.014], [0.86, w * 0.55, w * 0.7, 0.01], [1, 0.001, 0.001, 0.001]],
  fork: (w) => [[0, w * 0.8, w * 0.8, 0.009], [0.7, w * 0.8, w * 0.8, 0.009], [0.8, w * 1.3, w * 1.3, 0.008], [1, 0.001, 0.001, 0.0008]],
  needle: (w) => [[0, w * 0.6, w * 0.6, 0.01], [0.1, w * 0.45, w * 0.45, 0.009], [1, 0.0008, 0.0008, 0.0008]],
  fang: (w) => [[0, w, w * 0.8, 0.0075], [0.3, w * 0.9, w * 1.1, 0.0075], [0.68, w * 0.5, w * 0.9, 0.006], [1, 0.0008, 0.0008, 0.0006]],
};
const edgeOf = (edge, color) => (edge ? (t) => (t > edge ? 'light' : color) : color);

export const sword = ({ shape = 'straight', width = 0.03, bend = 0, color = 'metal', glow = 'glow', guard: g = 'cross', size = 1, trim = 'trim', grip, tip = 0, extra } = {}) => (kit) => {
  blade(kit, 0.13, 1.1, SHAPES[shape](width), edgeOf(tip, color), { glow, bend });
  hilt(kit, -0.11, 0.1, { grip });
  guard(kit, g, 0.115, size, trim);
  extra?.(kit);
};
export const greatsword = ({ shape = 'broad', width = 0.075, bend = 0, color = 'metal', glow = 'glow', guard: g = 'cross', size = 1.5, trim = 'trim', grip, tip = 0, spine = null, extra } = {}) => (kit) => {
  blade(kit, 0.2, 1.6, SHAPES[shape](width).map(([t, a, b, d]) => [t, a, b, d * 1.5]), edgeOf(tip, color), { glow, bend });
  if (spine) for (const s of [1, -1]) kit.strand([0.24, 0.6, 1.0, 1.3].map((z) => [0.016 * s, bend * ((z - 0.2) / 1.4) ** 2.2, z]), width * 0.34, 0.007, [s, 0, 0], spine, 'root', { profile: (t) => 1 - t * 0.45, steps: 5, seg: 4, flat: true });
  hilt(kit, -0.3, 0.16, { grip, r: 0.018 });
  guard(kit, g, 0.185, size, trim);
  extra?.(kit);
};
export const dagger = ({ shape = 'fang', width = 0.026, bend = 0.05, color = 'metal', glow = 'glow', guard: g = 'claw', size = 0.62, trim = 'trim', grip, extra } = {}) => (kit) => {
  blade(kit, 0.075, 0.5, SHAPES[shape](width), color, { glow, bend });
  hilt(kit, -0.062, 0.058, { grip, r: 0.012, gem: null });
  guard(kit, g, 0.066, size, trim);
  extra?.(kit);
};
/** 斧刃一側：rows 為 [離柄距離, 半高, 厚度, 前移] */
const bit = (kit, s, z, rows, color, edge = 'light') => kit.grid(rows.map(([y, h, d, dz = 0]) => [[0, y * s, z + h + dz], [d, y * s, z + h * 0.45 + dz], [d, y * s, z - h * 0.45 + dz], [0, y * s, z - h + dz], [-d, y * s, z - h * 0.45 + dz], [-d, y * s, z + h * 0.45 + dz]]), (t) => (t > 0.68 ? edge : color), 'root', { flat: true });
const HEADS = {
  crescent: (kit, c, k) => { bit(kit, -1, 0.95, [[0.016, 0.05, 0.02], [0.1 * k, 0.07, 0.018], [0.19 * k, 0.17, 0.011], [0.25 * k, 0.25, 0.0015]], c); },
  double: (kit, c, k) => { for (const s of [1, -1]) bit(kit, s, 0.96, [[0.016, 0.07, 0.022], [0.09 * k, 0.1, 0.02], [0.17 * k, 0.17, 0.012], [0.215 * k, 0.21, 0.0015]], c); },
  bearded: (kit, c, k) => { bit(kit, -1, 1.0, [[0.016, 0.06, 0.022], [0.09 * k, 0.08, 0.019, -0.015], [0.18 * k, 0.15, 0.011, -0.055], [0.225 * k, 0.19, 0.0015, -0.075]], c); kit.strand([[0, 0.012, 1.0], [0, 0.07, 1.0], [0, 0.135, 0.985]], 0.026, 0.024, [1, 0, 0], 'trim', 'root', { profile: (t) => 1.05 - t, steps: 3, seg: 5, flat: true }); },
  hammer: (kit, c, k) => { bit(kit, -1, 1.0, [[0.016, 0.07, 0.024], [0.09 * k, 0.09, 0.021], [0.16 * k, 0.14, 0.012], [0.2 * k, 0.17, 0.0015]], c); kit.grid([[0.02, 0.05, 0.034], [0.05, 0.062, 0.044], [0.13 * k, 0.068, 0.048], [0.145 * k, 0.056, 0.038]].map(([y, h, d]) => [[d, y, 1 + h], [d, y, 1 - h], [-d, y, 1 - h], [-d, y, 1 + h]]), 'accent', 'root', { flat: true }); },
  halberd: (kit, c, k) => { bit(kit, -1, 0.93, [[0.016, 0.05, 0.02], [0.1 * k, 0.08, 0.016], [0.17 * k, 0.15, 0.0015]], c); kit.strand([[0, 0.012, 0.93], [0, 0.09, 0.91], [0, 0.15, 0.86]], 0.026, 0.018, [1, 0, 0], c, 'root', { profile: (t) => 1.05 - t, steps: 4, seg: 5, flat: true }); kit.strand([[0, 0, 1.02], [0, 0, 1.12], [0, 0, 1.25]], 0.032, 0.012, [1, 0, 0], 'light', 'root', { profile: (t) => 1.1 - t * 1.08, steps: 3, seg: 4, flat: true }); },
  shard: (kit, c, k) => { for (const [dz, l, r] of [[0.05, 0.25, 0.042], [-0.05, 0.22, 0.04], [0.13, 0.17, 0.032], [-0.13, 0.15, 0.03]]) kit.strand([[0, 0.02, 0.95 + dz * 0.5], [0, -l * 0.5 * k, 0.95 + dz], [0, -l * k, 0.95 + dz * 1.7]], r, 0.017, [1, 0, 0], dz > 0 && dz < 0.1 ? 'glow' : c, 'root', { profile: (t) => (t < 0.55 ? 0.9 : 2.1 * (1 - t)) + 0.02, steps: 4, seg: 4, flat: true }); kit.rock([0, 0.035, 0.95], [0.026, 0.05, 0.07], 'trim', 'root', { seg: 6 }); },
};
export const axe = ({ head = 'double', size = 1, color = 'metal', trim = 'trim', grip = 'boots', cap = true, core = 'glow', extra } = {}) => (kit) => {
  bar(kit, [[0, 0, -0.28], [0, 0, 0.4], [0, 0, 1.08]], 0.0175, grip, 'root');
  for (const z of [-0.27, -0.1, 0.11, 0.6, 0.8]) bar(kit, [[0, 0, z - 0.014], [0, 0, z], [0, 0, z + 0.014]], 0.0225, trim, 'root', { steps: 2 });
  HEADS[head](kit, color, size);
  if (cap && head !== 'halberd') kit.strand([[0, 0, 1.06], [0, 0, 1.15], [0, 0, 1.24]], 0.026, 0.02, [1, 0, 0], trim, 'root', { profile: (t) => 1.08 - t, steps: 3, seg: 5, flat: true });
  if (core) for (const s of [1, -1]) kit.blob([0.02 * s, 0, 0.97], [0.012, 0.024, 0.03], core, 'root', { seg: 7, rows: 4 });
  extra?.(kit);
};

/** 弓臂曲線：[z, y] 半邊；-Y 朝前 */
const LIMBS = {
  recurve: [[0.05, -0.012], [0.24, -0.07], [0.48, 0.01], [0.62, 0.13], [0.7, 0.1]],
  long: [[0.05, -0.01], [0.3, -0.05], [0.58, 0.02], [0.82, 0.13]],
  angular: [[0.05, -0.01], [0.2, -0.1], [0.24, -0.1], [0.52, 0.03], [0.66, 0.14]],
  crescent: [[0.05, -0.03], [0.26, -0.05], [0.46, 0.02], [0.6, 0.15]],
  winged: [[0.05, -0.012], [0.2, -0.085], [0.44, -0.035], [0.64, 0.14]],
};
export const bowOf = ({ shape = 'recurve', color = 'metal', glow = 'glow', width = 0.02, deco = null, decoColor = 'light', grip = 'inner', string = 'light', extra } = {}) => (kit) => {
  const keys = LIMBS[shape];
  const [tz, ty] = keys.at(-1);
  for (const s of [1, -1]) {
    kit.strand(keys.map(([z, y]) => [0, y, z * s]), width, width * 0.72, [1, 0, 0], color, 'root', { profile: (t) => 1.25 - t * 0.85, steps: 10, seg: 6, flat: shape === 'angular' });
    if (glow) kit.strand(keys.slice(0, -1).map(([z, y]) => [0, y - 0.014, z * s]), width * 0.45, width * 0.7, [1, 0, 0], glow, 'root', { profile: (t) => 1 - t * 0.6, steps: 6, seg: 4 });
    const on = (t) => { const i = Math.min(keys.length - 2, Math.floor(t * (keys.length - 1))); const k = t * (keys.length - 1) - i; return [mix(keys[i][1], keys[i + 1][1], k), mix(keys[i][0], keys[i + 1][0], k)]; };
    if (deco === 'feather' || deco === 'blade') for (const [t, l] of [[0.2, 0.15], [0.42, 0.16], [0.64, 0.12]]) { const [y, z] = on(t); kit.strand([[0, y, z * s], [0, y - l * 0.32, (z + l * 0.5) * s], [0, y - l * 0.3, (z + l) * s]], 0.018, deco === 'blade' ? 0.009 : 0.004, [1, 0, 0], decoColor, 'root', { profile: deco === 'blade' ? (k) => 1.1 - k * 1.05 : (k) => (0.6 + k) * (1 - k ** 4) + 0.03, steps: 4, seg: 4 }); }
    if (deco === 'crystal') for (const [t, l] of [[0.16, 0.1], [0.36, 0.13], [0.58, 0.1]]) { const [y, z] = on(t); kit.strand([[0, y, z * s], [0, y - l * 0.6, (z + 0.02) * s], [0, y - l, (z + 0.04) * s]], 0.017, 0.015, [1, 0, 0], decoColor, 'root', { profile: (k) => (k < 0.55 ? 0.9 : 2.1 * (1 - k)) + 0.02, steps: 4, seg: 5, flat: true }); }
    if (deco === 'ring') hoop(kit, [0, on(0.5)[0] - 0.01, on(0.5)[1] * s], 0.05, 0.007, decoColor, 'root', { plane: 'x', seg: 14 });
  }
  kit.strand([[0, ty, -tz], [0, ty + 0.002, 0], [0, ty, tz]], 0.003, 0.003, [1, 0, 0], string, 'root', { profile: even, steps: 2, seg: 4 });
  kit.strand([[0, 0, -0.075], [0, -0.004, 0], [0, 0, 0.075]], 0.017, 0.016, [1, 0, 0], grip, 'root', { profile: even, steps: 3, seg: 8 });
  if (glow) kit.rock([0, -0.03, 0], [0.016, 0.014, 0.03], glow, 'root', { seg: 6 });
  extra?.(kit);
};

/** 槍身方塊：y 為槍口方向（負）、z 為上下 */
export const box = (kit, y0, y1, z0, z1, w, color) => kit.grid([[y0, 0.72], [y0 - 0.004, 1], [y1 + 0.004, 1], [y1, 0.72]].map(([y, k]) => { const m = (z0 + z1) / 2; const h = ((z1 - z0) / 2) * k; return [[w * k, y, m + h * 0.6], [w * 0.5 * k, y, m + h], [-w * 0.5 * k, y, m + h], [-w * k, y, m + h * 0.6], [-w * k, y, m - h * 0.6], [-w * 0.5 * k, y, m - h], [w * 0.5 * k, y, m - h], [w * k, y, m - h * 0.6]]; }), color, 'root', { flat: true });
const tube = (kit, y0, y1, z, r, color, seg = 10) => kit.grid([[y0, 0.8], [y0 - 0.003, 1], [y1 + 0.003, 1], [y1, 0.8]].map(([y, k]) => Array.from({ length: seg }, (_, j) => { const a = (j / seg) * Math.PI * 2; return [Math.cos(a) * r * k, y, z + Math.sin(a) * r * k]; })), color, 'root', { flat: seg < 9 });
const BODIES = {
  revolver: (kit, c, t) => { box(kit, 0.05, -0.05, 0.03, 0.09, 0.016, c); tube(kit, -0.012, -0.075, 0.056, 0.031, t, 8); tube(kit, -0.07, -0.3, 0.074, 0.0135, c); box(kit, -0.07, -0.26, 0.044, 0.058, 0.009, t); kit.strand([[0, 0.05, 0.08], [0, 0.075, 0.105], [0, 0.07, 0.122]], 0.008, 0.007, [1, 0, 0], t, 'root', { steps: 3, seg: 4, profile: even }); },
  long: (kit, c, t) => { box(kit, 0.07, -0.12, 0.03, 0.095, 0.02, c); tube(kit, -0.11, -0.4, 0.068, 0.014, t); box(kit, -0.12, -0.3, 0.032, 0.052, 0.011, c); box(kit, 0.02, -0.08, 0.1, 0.122, 0.011, t); kit.blob([0, -0.085, 0.111], [0.007, 0.006, 0.008], 'glow', 'root', { seg: 7, rows: 3 }); },
  boxy: (kit, c, t) => { box(kit, 0.07, -0.26, 0.036, 0.1, 0.022, c); box(kit, -0.02, -0.28, 0.052, 0.082, 0.026, t); box(kit, -0.25, -0.29, 0.045, 0.094, 0.018, t); },
  twin: (kit, c, t) => { box(kit, 0.06, -0.09, 0.028, 0.1, 0.021, c); for (const z of [0.052, 0.082]) tube(kit, -0.085, -0.3, z, 0.0135, t); box(kit, -0.18, -0.21, 0.034, 0.1, 0.017, c); },
  flint: (kit, c, t) => { kit.strand([[0, 0.05, 0.05], [0, -0.06, 0.066], [0, -0.2, 0.068]], 0.022, 0.018, [1, 0, 0], c, 'root', { profile: (k) => 1.1 - k * 0.3, steps: 4, seg: 7 }); tube(kit, -0.03, -0.36, 0.082, 0.0145, t); tube(kit, -0.335, -0.37, 0.082, 0.02, t); kit.strand([[0.014, 0.01, 0.085], [0.016, 0.03, 0.115], [0.014, 0.012, 0.13]], 0.009, 0.006, [1, 0, 0], t, 'root', { steps: 3, seg: 4, profile: even }); },
  fin: (kit, c, t) => { box(kit, 0.075, -0.16, 0.034, 0.092, 0.02, c); box(kit, -0.15, -0.32, 0.048, 0.078, 0.013, t); kit.strand([[0, -0.02, 0.095], [0, -0.14, 0.125], [0, -0.3, 0.1]], 0.026, 0.006, [1, 0, 0], t, 'root', { steps: 5, seg: 4, profile: (k) => Math.sin(k * Math.PI) + 0.08 }); },
};
export const pistol = ({ body = 'boxy', color = 'main', trim = 'metal', grip = 'inner', glow = 'glow', extra } = {}) => (kit) => {
  BODIES[body](kit, color, trim);
  if (glow) for (const s of [1, -1]) bar(kit, [[0.022 * s, 0.03, 0.068], [0.0235 * s, -0.03, 0.068], [0.022 * s, -0.085, 0.068]], 0.0045, glow, 'root', { out: [s, 0, 0], seg: 4, steps: 2 });
  kit.strand([[0, 0.014, 0.04], [0, 0.01, 0], [0, 0.026, -0.078]], 0.021, 0.0155, [1, 0, 0], grip, 'root', { profile: (t) => 0.95 + 0.14 * t, steps: 4, seg: 6 });
  kit.strand([[0, -0.02, 0.026], [0, -0.052, 0.018], [0, -0.058, -0.012], [0, -0.022, -0.02]], 0.0045, 0.0055, [1, 0, 0], trim, 'root', { profile: even, steps: 5, seg: 5 });
  extra?.(kit);
};
export { bar, hoop, smooth };
