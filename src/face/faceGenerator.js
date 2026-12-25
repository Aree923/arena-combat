import { resolveFace } from './faceParams.js';

/**
 * 臉部生成器（純運算，不依賴 Three.js）。
 *
 * 臉皮是一整片連續網格：由立方球展開，眼睛與嘴巴各挖出一圈，周圍的環線再鬆弛成平滑佈線。
 * 中線固定有一整排頂點；只計算角色左半邊，右半邊逐點鏡射，因此左右必然完全相同。
 * 眼白、虹膜、睫毛、眉毛、唇線都是貼著臉部曲面生成的曲面，同樣只建一側再鏡射。
 */
const N = 18; // 立方球每邊格數（偶數，中線才有頂點）
const H = N / 2;
const EYE = { i0: H + 2, i1: H + 8, j0: H - 4, j1: H + 1, corner: H - 2 };
const MOUTH = { i0: H - 3, i1: H + 3, j0: H - 7, j1: H - 6 };
const NOSE_J = H - 4;
export const HEAD_TOP = 0.128;

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const normalize = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** 通過控制點的平滑曲線 */
function spline(points) {
  return (t) => {
    const s = clamp(t, 0, 1) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(s));
    const u = s - i;
    const p = (k) => points[clamp(k, 0, points.length - 1)];
    return [0, 1].map((c) => {
      const [a, b, d, e] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]];
      return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u ** 3);
    });
  };
}

/** 依弧長均分為 n 段 */
function even(curve, n) {
  const fine = Array.from({ length: 121 }, (_, i) => curve(i / 120));
  const length = [0];
  for (let i = 1; i < fine.length; i++) length.push(length[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  return Array.from({ length: n + 1 }, (_, k) => {
    const goal = (k / n) * length.at(-1);
    let i = 1;
    while (i < 120 && length[i] < goal) i++;
    const t = (goal - length[i - 1]) / Math.max(1e-9, length[i] - length[i - 1]);
    return [mix(fine[i - 1][0], fine[i][0], t), mix(fine[i - 1][1], fine[i][1], t)];
  });
}

// 左眼輪廓，內眼角在 x = -1、外眼角在 x = +1
const UPPER_LID = spline([[-1, -0.2], [-0.86, 0.42], [-0.45, 0.88], [0.1, 1], [0.6, 0.84], [0.9, 0.46], [1, 0.08]]);
const LOWER_LID = spline([[1, 0.08], [0.9, -0.42], [0.55, -0.84], [0, -1], [-0.5, -0.9], [-0.85, -0.6], [-1, -0.2]]);

// 臉寬隨高度的倍率（1 = 完整球面），由頭頂到下巴
const PROFILE = [[-1, 0.62], [-0.93, 0.7], [-0.82, 0.79], [-0.68, 0.875], [-0.5, 0.95], [-0.3, 0.99], [-0.1, 1.005], [0.1, 1], [0.5, 1], [1, 1]];
function widthAt(y) {
  let i = 1;
  while (i < PROFILE.length - 1 && PROFILE[i][0] < y) i++;
  const [p0, p1, p2, p3] = [PROFILE[Math.max(0, i - 2)], PROFILE[i - 1], PROFILE[i], PROFILE[Math.min(PROFILE.length - 1, i + 1)]];
  const h = p2[0] - p1[0];
  const t = (y - p1[0]) / h;
  const m1 = ((p2[1] - p0[1]) / Math.max(1e-6, p2[0] - p0[0])) * h;
  const m2 = ((p3[1] - p1[1]) / Math.max(1e-6, p3[0] - p1[0])) * h;
  return (2 * t ** 3 - 3 * t * t + 1) * p1[1] + (t ** 3 - 2 * t * t + t) * m1 + (-2 * t ** 3 + 3 * t * t) * p2[1] + (t ** 3 - t * t) * m2;
}

/** 臉部曲面：方向 → 位置。所有五官都落在這一個曲面上，不會各自為政 */
export function createSurface(p) {
  const half = (y) => p.faceWidth * widthAt(y) * mix(1, p.jawWidth, smooth(-0.2, -0.62, y));
  const toUnitY = (y) => (y > 0 ? y / HEAD_TOP : y / p.chinLength);
  const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  const eyeX = p.eyeSpacing / 2;
  const at = (d) => {
    const [ux, uy, uz] = d;
    const X = ux * half(uy);
    const Y = uy * (uy > 0 ? HEAD_TOP : p.chinLength);
    const chin = Math.max(0, -uy);
    let Z = (uz > 0 ? uz ** 0.88 : uz) * p.faceDepth * (1 - 0.16 * chin ** 2.4) + chin ** 2 * 0.027;
    if (uz > 0) {
      const f = smooth(0, 0.35, uz);
      const ax = Math.abs(X);
      Z += f * p.noseLength * bump(X, Y, 0, p.noseHeight, 0.0125, 0.0125); // 鼻尖
      Z += f * p.noseLength * 0.32 * bump(X, Y, 0, p.noseHeight + 0.021, 0.009, 0.02); // 鼻樑
      Z -= f * 0.0058 * bump(ax, Y, eyeX, p.eyeHeight, 0.03, 0.026); // 眼窩
      Z += f * 0.0032 * bump(ax, Y, eyeX + 0.008, p.eyeHeight - 0.05, 0.026, 0.02); // 臉頰
      Z += f * 0.0028 * bump(X, Y, 0, p.mouthHeight, 0.02, 0.0095); // 嘴部
      Z -= f * 0.002 * bump(X, Y, 0, p.mouthHeight - 0.017, 0.018, 0.007); // 下唇與下巴的轉折
    }
    return [X, Y, Z];
  };
  /** 正面座標 (x, y) → 方向 */
  const direction = (x, y) => {
    const uy = clamp(toUnitY(y), -0.995, 0.995);
    const limit = Math.sqrt(1 - uy * uy) * 0.995;
    const ux = clamp(x / half(uy), -limit, limit);
    return [ux, uy, Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy))];
  };
  const normal = (d) => {
    const u = normalize(Math.abs(d[1]) > 0.9 ? cross([1, 0, 0], d) : cross([0, 1, 0], d));
    const v = cross(d, u);
    const e = 0.02;
    const move = (a, s) => at(normalize([d[0] + a[0] * s, d[1] + a[1] * s, d[2] + a[2] * s]));
    const real = normalize(cross(sub(move(u, e), move(u, -e)), sub(move(v, e), move(v, -e))));
    // 混入球面法線，讓卡通陰影只有一條乾淨邊界
    const round = normalize([d[0], d[1] * 0.8, d[2]]);
    return normalize(real.map((c, i) => c * 0.35 + round[i] * 0.65));
  };
  return { at, direction, normal };
}

const id = (i, j, k) => i * 400 + j * 20 + k;

/** 立方球拓樸只需建立一次 */
const TOPOLOGY = (() => {
  const points = new Map();
  const quads = [];
  const add = (c) => { const key = id(...c); if (!points.has(key)) points.set(key, { c, d: normalize(c.map((v) => Math.tan(((v / N) * 2 - 1) * (Math.PI / 4)))) }); return key; };
  const inside = (b, i, j) => i >= b.i0 && i < b.i1 && j >= b.j0 && j < b.j1;
  for (let axis = 0; axis < 3; axis++) for (const side of [0, N]) for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    if (axis === 2 && side === N && (inside(EYE, a, b) || inside(EYE, N - 1 - a, b) || inside(MOUTH, a, b))) continue;
    const corners = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]].map(([u, v]) => { const c = [0, 0, 0]; c[axis] = side; c[(axis + 1) % 3] = u; c[(axis + 2) % 3] = v; return c; });
    // axis = 2 時 (axis+1, axis+2) = (x, y)
    const center = corners.reduce((s, c) => s.map((v, i) => v + Math.tan(((c[i] / N) * 2 - 1) * (Math.PI / 4)) / 4), [0, 0, 0]);
    const [, cy, cz] = normalize(center);
    if ((cz < (cy > 0 ? -0.25 : -0.42) && cy > -0.62) || cy > 0.68) continue; // 被頭髮完全蓋住的後腦與頭頂不建面
    quads.push((side ? corners : corners.reverse()).map(add));
  }
  const near = new Map([...points.keys()].map((k) => [k, new Set()]));
  for (const q of quads) q.forEach((k, n) => { near.get(k).add(q[(n + 1) % 4]); near.get(k).add(q[(n + 3) % 4]); });
  const keys = [...points.keys()].filter((k) => near.get(k).size);
  const order = new Map(keys.map((k, n) => [k, n]));
  const list = keys.map((k) => points.get(k));
  return {
    base: list.map((p) => p.d),
    near: keys.map((k) => [...near.get(k)].map((n) => order.get(n))),
    quads: quads.map((q) => q.map((k) => order.get(k))),
    twin: list.map(({ c: [i, j, k] }) => order.get(id(N - i, j, k))),
    index: (i, j) => order.get(id(i, j, N)),
    left: list.map(({ c }) => c[0] > H),
    middle: list.map(({ c }) => c[0] === H),
  };
})();

const frame = (p) => {
  const w = (p.eyeWidth * p.eyeScale) / 2;
  const h = (p.eyeOpen * p.eyeScale) / 2;
  const [c, s] = [Math.cos(p.eyeTilt), Math.sin(p.eyeTilt)];
  return { w, h, place: ([x, y]) => [p.eyeSpacing / 2 + x * w * c - y * h * s, p.eyeHeight + x * w * s + y * h * c] };
};

/** 眼皮輪廓；close 為閉合程度，arch 為閉合線的弧度（負為自然閉眼、正為笑眼） */
const lid = (curve, { close, arch }) => (t) => {
  const [x, y] = curve(t);
  const line = mix(-0.2, 0.08, (x + 1) / 2) + arch * (1 - x * x);
  return [x, mix(y, line, close)];
};
/** 嘴唇輪廓，x 由 -1 到 1 */
const lips = (p, { open }) => {
  const w = (p.mouthWidth / 2) * (1 + open * 0.22);
  const lift = p.mouthCurve + open * 0.003;
  const y = (x) => p.mouthHeight + lift * (x * x - 0.5);
  return { upper: (x) => [x * w, y(x) + (0.0004 + open * 0.0016) * (1 - x * x)], lower: (x) => [x * w, y(x) - (0.0004 + open * 0.0175) * (1 - x * x) ** 0.8] };
};

function skin(p, surface, expression) {
  const { base, near, quads, twin, index, left, middle } = TOPOLOGY;
  const fixed = new Map();
  const pin = (i, j, xy) => fixed.set(index(i, j), surface.direction(...xy));
  const { place } = frame(p);
  // 眼眶：沿格點外框走一圈，對應到上下眼皮曲線
  const top = [];
  for (let j = EYE.corner; j < EYE.j1; j++) top.push([EYE.i0, j]);
  for (let i = EYE.i0; i < EYE.i1; i++) top.push([i, EYE.j1]);
  for (let j = EYE.j1; j >= EYE.corner; j--) top.push([EYE.i1, j]);
  const bottom = [];
  for (let j = EYE.corner; j > EYE.j0; j--) bottom.push([EYE.i1, j]);
  for (let i = EYE.i1; i > EYE.i0; i--) bottom.push([i, EYE.j0]);
  for (let j = EYE.j0; j <= EYE.corner; j++) bottom.push([EYE.i0, j]);
  even(UPPER_LID, top.length - 1).forEach((q, n) => pin(...top[n], place(lid(() => q, expression)(0))));
  even(LOWER_LID, bottom.length - 1).forEach((q, n) => pin(...bottom[n], place(lid(() => q, expression)(0))));
  const mouth = lips(p, expression);
  for (let i = H; i <= MOUTH.i1; i++) {
    const x = (i - H) / 3;
    pin(i, MOUTH.j1, mouth.upper(x));
    pin(i, MOUTH.j0, mouth.lower(x));
  }
  pin(H, NOSE_J, [0, p.noseHeight]);

  let d = base.map((v, n) => fixed.get(n) ?? v);
  const mirrored = () => d.forEach((v, n) => { if (left[n]) d[twin[n]] = [-v[0], v[1], v[2]]; else if (middle[n]) d[n] = normalize([0, v[1], v[2]]); });
  mirrored();
  // 鬆弛：未固定的頂點往鄰點平均靠攏，形成圍繞眼睛與嘴巴的環線
  for (let step = 0; step < 60; step++) {
    const next = d.slice();
    for (let n = 0; n < d.length; n++) {
      if (!left[n] && !middle[n]) continue;
      if (fixed.has(n)) continue;
      const sum = [0, 0, 0];
      for (const m of near[n]) for (let c = 0; c < 3; c++) sum[c] += d[m][c] / near[n].length;
      next[n] = normalize(sum.map((v, c) => mix(v, base[n][c], base[n][2] > 0.55 ? 0.05 : 0.4)));
    }
    d = next;
    mirrored();
  }
  const eyeX = p.eyeSpacing / 2;
  const position = d.map(surface.at);
  return {
    position, normal: d.map(surface.normal), quads,
    // 腮紅：貼近眼睛外下方，左右由同一個式子決定
    tint: position.map(([x, y, z]) => (z > 0 ? Math.exp(-(((Math.abs(x) - eyeX - 0.012) / 0.0165) ** 2) - ((y - p.eyeHeight + 0.045) / 0.0085) ** 2) : 0)),
  };
}

/** 貼著曲面的薄片：rows × cols 的點，每點為 [x, y, 離面距離] */
function sheet(surface, rows, tint = (r) => r) {
  const cols = rows[0].length;
  const out = { position: [], normal: [], quads: [], tint: [] };
  rows.forEach((row, r) => row.forEach(([x, y, lift]) => {
    const d = surface.direction(x, y);
    const n = surface.normal(d);
    const q = surface.at(d);
    out.position.push(q.map((v, c) => v + n[c] * lift));
    out.normal.push(n);
    out.tint.push(tint(r / Math.max(1, rows.length - 1), x, y));
  }));
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < cols - 1; c++) out.quads.push([r * cols + c, r * cols + c + 1, (r + 1) * cols + c + 1, (r + 1) * cols + c]);
  return out;
}

/** 沿曲線的帶狀片；width(t) 回傳 [往下, 往上] */
function ribbon(surface, curve, width, lift, steps = 14) {
  const rows = [[], [], []];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = curve(t);
    const [ax, ay] = curve(Math.max(0, t - 0.01));
    const [bx, by] = curve(Math.min(1, t + 0.01));
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [-(by - ay) / l, (bx - ax) / l];
    const [down, up] = width(t);
    rows[0].push([x - nx * down, y - ny * down, lift]);
    rows[1].push([x + (nx * (up - down)) / 2, y + (ny * (up - down)) / 2, lift + 0.0004]);
    rows[2].push([x + nx * up, y + ny * up, lift]);
  }
  return sheet(surface, rows);
}

/** 橢圓片（虹膜、瞳孔、反光、眼白），tint 由上而下 0→1 */
function disc(surface, [cx, cy], rx, ry, lift, { rings = [0.55, 1], segments = 20 } = {}) {
  const rows = [0.0001, ...rings].map((r) => Array.from({ length: segments + 1 }, (_, k) => {
    const a = (k / segments) * Math.PI * 2;
    return [cx + Math.sin(a) * rx * r, cy + Math.cos(a) * ry * r, lift];
  }));
  return sheet(surface, rows, (_, x, y) => clamp((cy + ry - y) / (2 * ry), 0, 1));
}

const mirror = (part) => {
  const n = part.position.length;
  const flip = ([x, y, z]) => [-x, y, z];
  return {
    ...part,
    position: [...part.position, ...part.position.map(flip)], normal: [...part.normal, ...part.normal.map(flip)],
    tint: [...part.tint, ...part.tint], quads: [...part.quads, ...part.quads.map((q) => q.map((v) => v + n).reverse())],
  };
};

/** 耳朵：左耳外殼，之後鏡射 */
function ear(p) {
  const out = { position: [], normal: [], quads: [], tint: [] };
  const cx = p.faceWidth * 0.985;
  const [rows, cols] = [7, 9];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = (r / (rows - 1)) * Math.PI;
    const b = (c / (cols - 1)) * Math.PI * 2;
    const [u, v] = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)];
    const y = Math.cos(a);
    out.position.push([cx + u * 0.0105 + Math.max(0, y) * 0.004, -0.006 + y * 0.028, -0.006 + v * 0.0165 - y * 0.003]);
    out.normal.push(normalize([u + 0.2, y * 0.4, v]));
    out.tint.push(0);
  }
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) out.quads.push([r * cols + c, r * cols + c + 1, (r + 1) * cols + c + 1, (r + 1) * cols + c]);
  return out;
}

export const EXPRESSIONS = Object.freeze({
  neutral: Object.freeze({ close: 0, arch: 0, open: 0 }),
  blink: Object.freeze({ close: 1, arch: -0.5, open: 0 }),
  smile: Object.freeze({ close: 1, arch: 0.46, open: 1 }),
});

/**
 * 產生一張臉。同一組拓樸適用所有比例與表情，因此表情可直接作為變形目標。
 * @param {object} params 臉部比例（見 faceParams）
 * @param {object} [expression]
 * @returns {{name:string, position:number[][], normal:number[][], quads:number[][], tint:number[]}[]}
 */
export function generateFace(params, expression = EXPRESSIONS.neutral) {
  const p = resolveFace(params).values;
  const surface = createSurface(p);
  const { w, h, place } = frame(p);
  const upper = lid(UPPER_LID, expression);
  const lower = lid(LOWER_LID, expression);
  const s = p.eyeScale;
  // 虹膜在眼眶內側，沿法線內縮會往中線偏；往外補償後視線才會平行朝前
  const eye = place([0.1, 0.03]);
  const [ix, iy] = [w * 0.74 * p.irisSize, h * 0.97 * p.irisSize];
  const mouth = lips(p, expression);
  const eyeX = p.eyeSpacing / 2;
  const brow = (t) => { const x = mix(-0.92, 1.02, t); return [eyeX + x * w * 1.04, p.eyeHeight + p.browHeight + x * w * Math.sin(p.browTilt) + 0.0042 * (1 - (x - 0.1) ** 2)]; };
  const wing = (t) => { const [x, y] = place(upper(Math.min(1, t / 0.9))); const k = Math.max(0, (t - 0.9) / 0.1); return [x + k * 0.0078 * s, y + k * 0.0038 * s]; };
  const line = (t) => { const x = t * 2 - 1; const [a, b] = mouth.upper(x); return [a * 1.04, b - 0.0004]; };
  const part = (name, geometry) => ({ name, ...geometry });
  return [
    part('skin', skin(p, surface, expression)),
    part('ear', mirror(ear(p))),
    part('white', mirror(disc(surface, place([0, 0]), w * 1.24, h * 1.2, -0.0062, { rings: [1] }))),
    part('irisRim', mirror(disc(surface, eye, ix * 1.07, iy * 1.05, -0.0055, { rings: [1] }))),
    part('iris', mirror(disc(surface, eye, ix * 0.95, iy * 0.955, -0.005, { rings: [0.5, 1], segments: 22 }))),
    part('irisGlow', mirror(disc(surface, [eye[0], eye[1] - iy * 0.56], ix * 0.6, iy * 0.3, -0.0046, { rings: [1] }))),
    part('pupil', mirror(disc(surface, [eye[0], eye[1] + iy * 0.04], ix * 0.36, iy * 0.42, -0.0043, { rings: [1] }))),
    // 反光與其他五官一樣鏡射，兩眼才會完全一致
    part('shine', mirror(disc(surface, [eye[0] - ix * 0.36, eye[1] + iy * 0.42], ix * 0.39 * p.shineSize, iy * 0.36 * p.shineSize, -0.0038, { rings: [1], segments: 16 }))),
    part('shine', mirror(disc(surface, [eye[0] + ix * 0.4, eye[1] - iy * 0.4], ix * 0.17 * p.shineSize, iy * 0.155 * p.shineSize, -0.0038, { rings: [1], segments: 12 }))),
    part('lash', mirror(ribbon(surface, wing, (t) => [(0.0007 + expression.close * 0.0012) * mix(0.3 + expression.close * 0.7, 1, smooth(0, 0.14, t)), (0.0003 + p.lashThickness * smooth(0, 0.6, t)) * s * (1 - smooth(0.88, 1, t) * 0.92)], 0.0011, 20))),
    part('lash', mirror(ribbon(surface, (t) => place(lower(mix(0.02, 0.62, t))), (t) => [0.0004, 0.0013 * s * (1 - t) ** 0.7 + 0.0001], 0.0008, 10))),
    part('crease', mirror(ribbon(surface, (t) => { const [x, y] = place(upper(mix(0.2, 0.86, t))); return [x, y + (p.lashThickness + 0.0035) * s]; }, (t) => [0.0002, 0.0009 * Math.sin(t * Math.PI) + 0.0001], 0.0007, 12))),
    part('brow', mirror(ribbon(surface, brow, (t) => [p.browThickness * 0.5 * (1 - t ** 2.4) ** 0.9 * smooth(-0.12, 0.2, t), p.browThickness * 0.5 * (1 - t ** 3) * smooth(-0.12, 0.2, t) + 0.0001], 0.0014, 12))),
    part('noseShade', ribbon(surface, (t) => [mix(-0.0028, 0.0028, t), p.noseHeight - 0.0054 + 0.0009 * (2 * t - 1) ** 2], (t) => [0.0001, 0.0008 * Math.sin(t * Math.PI) + 0.0001], 0.0009, 6)),
    part('mouth', disc(surface, [0, p.mouthHeight - 0.006], p.mouthWidth * 0.8, 0.018, -0.0052)),
    part('tongue', disc(surface, [0, p.mouthHeight - 0.0165], p.mouthWidth * 0.36, 0.0082, -0.0046)),
    part('lip', ribbon(surface, line, (t) => [0.0003 + 0.0006 * Math.sin(t * Math.PI), 0.0003 + 0.0005 * Math.sin(t * Math.PI)], 0.0009, 16)),
    part('lipShade', ribbon(surface, (t) => { const x = (t * 2 - 1) * 0.36; const [a, b] = mouth.lower(x); return [a, b - 0.0068]; }, (t) => [0.0001, 0.0009 * Math.sin(t * Math.PI) + 0.0001], 0.0007, 6)),
  ];
}
