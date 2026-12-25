import { SIDES, armFrame, armSkin, band, boot, hand, legFrame, neck, torso, trouser } from '../kit/anatomy.js';
import { even } from '../kit/MeshKit.js';
import { lock, onHead, scalp } from '../kit/hair.js';
import { HEM, bar, bareShoulder, belt, briefs, hoop, jacket, panel, plate, suit } from '../kit/wear.js';

/** 24 炎獄・布魯克：莫霍克、赤裸雙臂、右肩巨大籠形尖甲、斜纏全身的鎖鏈與長戰裙。寬肩、壓迫感 */
const SHOULDER = 0.05;
const BULK = 1.22;
const spike = (t) => (0.8 + 0.4 * Math.sin(t * Math.PI)) * (1 - t ** 2.4) + 0.02;

function hair(kit) {
  // 兩側剃短，只留深色髮根
  scalp(kit, { front: 44, low: -38, r: 1.03 });
  // 中央一排高聳的髮冠，由前額延伸到後頸
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const el = 58 + t * 150; // 由前額翻過頭頂到後頸
    const [az, e] = el > 90 ? [180, 180 - el] : [0, el];
    const root = onHead(az, e, 1.0);
    const dir = onHead(az, e, 1.0).map((v, k) => v - [0, 1.555, 0.012][k]);
    const h = 0.52 + 0.4 * Math.sin(Math.min(1, t * 1.25) * Math.PI) - t * 0.1;
    for (const [x, w, c] of [[0, 0.036, 'hair'], [0.02, 0.027, 'hairDark'], [-0.02, 0.027, 'hairDark']]) lock(kit, [[root[0] + x * 0.8, root[1], root[2]], [x * 1.1, root[1] + dir[1] * h * 0.45, root[2] + dir[2] * h * 0.45 - 0.006], [x * 0.5, root[1] + dir[1] * h * (0.9 + (i % 2) * 0.14) + 0.01, root[2] + dir[2] * h * 0.86 - 0.05]], w, { profile: spike, thick: 0.62, steps: 5, seg: 5, color: c, out: [1, 0, 0.001] });
  }
  // 粗鬢角與下巴短鬚
  for (const s of [1, -1]) lock(kit, [onHead(80 * s, 16, 1.03), onHead(78 * s, -16, 1.05), onHead(62 * s, -42, 1.02)], 0.022, { profile: (t) => 1 - 0.45 * t, thick: 0.4, steps: 5 });
  for (const az of [-14, 0, 14]) lock(kit, [onHead(az, -58, 1.0), onHead(az, -70, 1.12), onHead(az * 0.5, -80, 1.22)], 0.018, { thick: 0.6, steps: 4, color: az ? 'hairDark' : 'hair' });
}

/** 沿路徑排列的鍊環，方向交錯 */
function chainAlong(kit, points, bind, { size = 0.019, step = 0.031 } = {}) {
  let left = 0;
  let n = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (let d = left; d < length; d += step) {
      const t = d / length;
      const c = a.map((v, k) => v + (b[k] - v) * t);
      const dir = b.map((v, k) => (v - a[k]) / length);
      const k = size * 0.95;
      const out = [c[0], 0, c[2]];
      kit.strand([[c[0] - dir[0] * k, c[1] - dir[1] * k, c[2] - dir[2] * k], c, [c[0] + dir[0] * k, c[1] + dir[1] * k, c[2] + dir[2] * k]], n % 2 ? size * 0.45 : size, n % 2 ? size * 0.9 : size * 0.42, out, n % 2 ? 'metal' : 'trim', bind, { profile: (u) => 0.55 + 0.6 * Math.sin(u * Math.PI), steps: 2, seg: 5 });
      n += 1;
      left = d + step - length;
    }
  }
}

function clothes(kit) {
  suit(kit, 'male', 'skin', BULK * 0.99);
  briefs(kit, 'male', 'legs', BULK);
  // 皮背心：前襟敞開，只到肋下
  jacket(kit, 'male', 'main', { bulk: BULK, bottom: 1.0, top: 1.33 });
  kit.strand([[0, 1.33, 0.092], [0, 1.24, 0.137], [0, 1.13, 0.124], [0, 1.0, 0.112]], 0.062, 0.006, [0, 0, 1], 'skin', torso, { profile: (t) => 0.95 - t * 0.3, steps: 8, seg: 6 });
  for (const s of [1, -1]) {
    kit.strand([[0.07 * s, 1.335, 0.088], [0.072 * s, 1.24, 0.134], [0.056 * s, 1.12, 0.124], [0.044 * s, 1.0, 0.115]], 0.012, 0.01, [0, 0, 1], 'metal', torso, { profile: even, steps: 8, seg: 5 });
    kit.strand([[0.02 * s, 1.27, 0.137], [0.05 * s, 1.215, 0.139], [0.012 * s, 1.2, 0.138]], 0.007, 0.004, [0, 0, 1], 'boots', torso, { steps: 4, seg: 4 }); // 胸口舊傷
  }
  // 厚毛領
  for (let i = 0; i < 16; i++) { const a = ((35 + i * 19.3) * Math.PI) / 180; const [sx, cz] = [Math.sin(a), Math.cos(a)]; kit.strand([[sx * 0.075, 1.375, cz * 0.075 - 0.01], [sx * 0.14, 1.385, cz * 0.122 - 0.01], [sx * 0.178, 1.325 - (i % 2) * 0.022, cz * 0.146 - 0.01]], 0.042, 0.02, [sx, 0.7, cz], i % 2 ? 'hairDark' : 'accent', 'chest', { steps: 4, seg: 5 }); }
  // 腰甲與獄卒鑰匙圈
  belt(kit, 'male', 'boots', { bulk: BULK, h: 0.056, y: 0.945 });
  plate(kit, [[0, 1.02, 0.126], [0, 0.97, 0.142], [0, 0.9, 0.146]], 0.066, [0, 0, 1], 'metal', 'hips', { thick: 0.014, steps: 4 });
  kit.rock([0, 0.972, 0.158], [0.024, 0.026, 0.012], 'glow', 'hips', { seg: 6 });
  hoop(kit, [-0.158, 0.9, 0.05], 0.036, 0.005, 'metal', 'hips', { seg: 12, plane: 'x' });
  for (const dz of [-0.018, 0.008, 0.028]) bar(kit, [[-0.162, 0.868, 0.05 + dz], [-0.165, 0.83, 0.05 + dz * 1.3], [-0.166, 0.795, 0.05 + dz * 1.5]], 0.006, 'metal', 'hips', { seg: 4 });
  // 長戰裙：前後大片，兩側短甲片
  panel(kit, 0, { y: 0.96, rz: 0.12, length: 0.5, width: 0.074, spread: 0.02, color: 'accent', lining: 'inner', profile: HEM.square, stripe: 'trim' });
  for (const az of [148, 180, 212]) panel(kit, az, { y: 0.965, rx: 0.14, rz: 0.118, length: 0.66, width: 0.084, spread: 0.13, grow: 0.01, color: az === 180 ? 'accent' : 'main', lining: 'trim', profile: HEM.point });
  for (const az of [54, 92, 268, 306]) panel(kit, az, { y: 0.962, rx: 0.146, rz: 0.118, length: 0.26, width: 0.07, spread: 0.026, thick: 0.014, color: az === 92 || az === 268 ? 'main' : 'boots', stripe: 'metal', profile: HEM.square, steps: 5, flat: true });
  // 斜纏的鎖鏈：左肩到右腰，再繞過背後
  chainAlong(kit, [[0.13, 1.35, 0.085], [0.07, 1.25, 0.152], [-0.03, 1.14, 0.144], [-0.12, 1.045, 0.1], [-0.15, 1.01, 0.02]], torso);
  chainAlong(kit, [[0.14, 1.34, -0.06], [0.06, 1.23, -0.132], [-0.05, 1.12, -0.124], [-0.14, 1.02, -0.05]], torso);
}

function pauldron(kit) {
  // 右肩：籠形尖甲，內部透出火光
  const c = -(0.15 + SHOULDER) - 0.02;
  const A = 'armR';
  kit.blob([c - 0.012, 1.345, 0], [0.074, 0.066, 0.082], 'glow', A, { seg: 9, rows: 5 });
  for (let i = 0; i < 7; i++) {
    const a = (-78 + i * 26) * (Math.PI / 180);
    const [dz, dx] = [Math.sin(a), Math.cos(a)];
    kit.strand([[c + 0.05, 1.415, dz * 0.03], [c - dx * 0.06, 1.42, dz * 0.075], [c - dx * 0.105 - 0.006, 1.345, dz * 0.108], [c - dx * 0.1 - 0.01, 1.262, dz * 0.112]], 0.0175, 0.012, [-dx, 0.35, dz], 'main', A, { profile: even, steps: 7, seg: 5 });
  }
  kit.loft([[1.248, 0.09, 0.1, 0.1, c - 0.014], [1.25, 0.11, 0.122, 0.122, c - 0.014], [1.276, 0.106, 0.118, 0.118, c - 0.012], [1.278, 0.088, 0.1, 0.1, c - 0.012]], 'metal', A, { seg: 11, flat: true });
  for (const [z, l, h] of [[0.0, 0.2, 0.14], [0.055, 0.15, 0.1], [-0.055, 0.15, 0.1]]) kit.strand([[c - 0.03, 1.405, z], [c - 0.05 - l * 0.35, 1.42 + h * 0.5, z * 1.25], [c - 0.05 - l * 0.55, 1.42 + h, z * 1.5]], 0.027, 0.024, [0, 0, 1], 'metal', A, { profile: (t) => 1.05 - t, steps: 4, seg: 5, flat: true });
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.5 });
    const { ring: R, x, A, F, H } = a;
    armSkin(kit, a);
    bareShoulder(kit, a, { r: 0.062 });
    // 皮護腕；左臂再纏上鎖鏈
    kit.loft([R(0.905, 0.026), R(0.907, 0.035), R(0.99, 0.035), R(1.03, 0.036), R(1.032, 0.026)], 'boots', F, { seg: 11 });
    for (const y of [0.912, 1.014]) band(kit, y, y + 0.016, [0.054, 0.054, 0.054, x(y)], 0.004, 'metal', F, 11);
    if (s > 0) {
      const spiral = (n, y0, y1, r) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); const y = y0 + (y1 - y0) * t; const b = t * Math.PI * 6; return [x(y) + Math.cos(b) * r, y, Math.sin(b) * r]; });
      chainAlong(kit, spiral(26, 0.93, 1.03, 0.061), F, { size: 0.016, step: 0.034 });
      band(kit, 1.15, 1.18, [0.047, 0.049, 0.049, x(1.165)], 0.006, 'metal', A, 11);
    }
    hand(kit, a, { palm: 'boots', tips: 'skin', size: 1.3 });
    kit.rock([x(0.86) + 0.042 * s, 0.846, 0.004], [0.014, 0.024, 0.036], 'metal', H, { seg: 6 });
    const l = legFrame(side, s, { bulk: 1.16 });
    trouser(kit, l, 'legs', { flare: 0.014, bottom: 0.28 });
    boot(kit, l, { top: 0.36, cuff: 'accent', heel: false, foot: 1.22 });
    plate(kit, [[l.x(0.42), 0.44, 0.066], [l.x(0.3), 0.3, 0.062], [l.x(0.14), 0.14, 0.052]], 0.05, [0, 0, 1], 'metal', l.S, { thick: 0.015, steps: 4, profile: (t) => 1.05 - t * 0.35 });
    kit.strand([[l.x(0.34), 0.38, 0.078], [l.x(0.3), 0.29, 0.076], [l.x(0.2), 0.2, 0.069]], 0.009, 0.005, [0, 0, 1], 'glow', l.S, { profile: (t) => 1.1 - t * 0.8, steps: 4, seg: 4 });
  }
}

/** 煉獄雙刃斧：斧面有爐格透出火光，柄尾接一小段鎖鏈 */
function axe(kit) {
  bar(kit, [[0, 0, -0.28], [0, 0, 0.4], [0, 0, 1.08]], 0.018, 'boots', 'root');
  for (const z of [-0.27, -0.1, 0.11, 0.55, 0.76]) bar(kit, [[0, 0, z - 0.016], [0, 0, z], [0, 0, z + 0.016]], 0.0235, 'metal', 'root', { steps: 2 });
  kit.rock([0, 0, 1.11], [0.03, 0.036, 0.05], 'metal', 'root', { seg: 6 });
  kit.strand([[0, 0, 1.12], [0, 0, 1.2], [0, 0, 1.25]], 0.026, 0.02, [1, 0, 0], 'metal', 'root', { profile: (t) => 1.05 - t, steps: 3, seg: 4, flat: true });
  for (const s of [-1, 1]) {
    const reach = s < 0 ? 0.25 : 0.2;
    const rows = [[0.016, 0.09, 0.022], [reach * 0.45, 0.13, 0.021], [reach * 0.8, 0.19, 0.013], [reach, s < 0 ? 0.235 : 0.19, 0.0015]];
    kit.grid(rows.map(([y, h, d], i) => { const dip = i === 3 ? 0.03 : 0; return [[0, (y - dip) * s, 0.93 + h], [d, y * s, 0.93 + h * 0.45], [d, y * s, 0.93 - h * 0.45], [0, (y - dip) * s, 0.93 - h], [-d, y * s, 0.93 - h * 0.45], [-d, y * s, 0.93 + h * 0.45]]; }), (t) => (t > 0.67 ? 'light' : 'accent'), 'root', { flat: true });
    for (const x of [1, -1]) for (const dz of [-0.05, 0, 0.05]) kit.strand([[0.0235 * x, reach * 0.22 * s, 0.93 + dz], [0.023 * x, reach * 0.42 * s, 0.93 + dz * 1.15], [0.017 * x, reach * 0.68 * s, 0.93 + dz * 1.35]], 0.011, 0.004, [x, 0, 0], 'glow', 'root', { profile: (t) => 1 - t * 0.35, steps: 3, seg: 4 });
  }
}

export const BRUK = Object.freeze({
  shoulder: SHOULDER, scale: 1.08,
  weapons: { right: axe }, hair,
  body: (kit) => { neck(kit, 0.053); clothes(kit); pauldron(kit); limbs(kit); },
});
