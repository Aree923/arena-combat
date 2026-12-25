import { SIDES, armFrame, band, boot, hand, legFrame, legSkin, neck, piping, sleeve, torso } from '../kit/anatomy.js';
import { chain, even } from '../kit/MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';

/** 53 雨星・艾米：透明傘狀雨披、低雙馬尾、短蓬裙與厚底雨靴。站姿放鬆 */
const p = (...v) => v;
const TWIN = [[0.125, 1.44, -0.05], [0.17, 1.27, -0.075], [0.195, 1.1, -0.085]];
const mirror = (s, points) => points.map(([x, y, z]) => [x * s, y, z]);

function hair(kit) {
  scalp(kit, { front: 44, low: -30 });
  // 圓潤齊瀏海，中央略短，兩側長一點
  [[34, 15, 0.024], [20, 17, 0.024], [6, 19, 0.024], [-8, 19, 0.024], [-22, 17, 0.024], [-36, 15, 0.024]].forEach(([tip, el, w], k) => fringe(kit, tip * 0.45, tip, el, w, { height: k % 2 ? 0.026 : 0, sweep: tip > 0 ? -3 : 3 }));
  for (const s of [1, -1]) {
    lock(kit, [onHead(40 * s, 74, 1.07), onHead(56 * s, 40, 1.15), onHead(63 * s, 0, 1.16), onHead(60 * s, -30, 1.1), p(0.09 * s, 1.41, 0.082)], 0.027, { profile: bang, steps: 9 });
    lock(kit, [onHead(62 * s, 70, 1.07), onHead(80 * s, 30, 1.14), onHead(92 * s, -12, 1.14), p(0.118 * s, 1.455, -0.045)], 0.036, { color: 'hairDark', steps: 7 });
    // 後腦分成兩邊往耳後收
    for (let i = 0; i < 4; i++) { const az = (102 + i * 22) * s; lock(kit, [onHead(az * 0.98, 76, 1.09), onHead(az, 34, 1.18), onHead(az * 0.95, -10, 1.17), p((0.118 - i * 0.006) * s, 1.45, -0.055 - i * 0.008)], 0.042, { color: i % 2 ? 'hairDark' : 'hair', thick: 0.32, steps: 7 }); }
    for (let i = 0; i < 4; i++) { const az = (180 - i * 17) * s; lock(kit, [onHead(az, 10, 1.14), onHead(az - 6 * s, -14, 1.16), onHead(az - 16 * s, -31, 1.13), p((0.07 + i * 0.012) * s, 1.448, -0.085 + i * 0.006)], 0.03, { color: i % 2 ? 'hair' : 'hairDark', thick: 0.34, steps: 5 }); }
    // 水滴髮圈與三束馬尾，末端向外捲
    kit.blob([0.128 * s, 1.445, -0.054], [0.024, 0.024, 0.024], 'glow', 'head', { seg: 8, rows: 5 });
    const side = s > 0 ? 'L' : 'R';
    const bind = chain([['head', 1.52], ...TWIN.map((q, i) => [`twin${side}${i + 1}`, q[1]])]);
    for (const [dx, dz, end, w, color] of [[0, 0, 0.84, 0.045, 'hair'], [0.026, 0.014, 0.93, 0.034, 'hairDark'], [-0.012, -0.024, 0.9, 0.036, 'hair']]) lock(kit, mirror(s, [p(0.125, 1.45, -0.054), p(0.172 + dx, 1.33, -0.075 + dz), p(0.182 + dx, 1.15, -0.09 + dz), p(0.215 + dx, 1.0, -0.08 + dz), p(0.255 + dx, end, -0.06 + dz)]), w, { color, bind, thick: 0.52, steps: 11, out: [s, 0.1, 0.1], profile: (t) => (0.42 + 0.95 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.72)) * (1 - t ** 4) + 0.02 });
  }
  for (const [az, el, tip] of [[178, 80, p(0.03, 1.725, -0.03)]]) lock(kit, [onHead(az, el, 1.05), onHead(az, el - 6, 1.17), tip], 0.013, { thick: 0.5, steps: 6 });
  // 左側水滴髮夾
  for (const [az, el, r] of [[46, 34, 0.017], [57, 25, 0.012]]) { const c = onHead(az, el, 1.27); drop(kit, c, r, 'glow', 'head'); }
}

/** 水滴：下圓上尖 */
function drop(kit, [x, y, z], r, color, bind) {
  kit.loft([[y - r, r * 0.25], [y - r * 0.8, r * 0.7], [y - r * 0.25, r], [y + r * 0.3, r * 0.82], [y + r * 1.1, r * 0.34], [y + r * 1.9, r * 0.04]].map(([h, w]) => [h, w, w, w, x, z]), color, bind, { seg: 8 });
}

function clothes(kit) {
  kit.loft([[0.795, 0.02], [0.82, 0.116, 0.09, 0.1], [0.88, 0.138, 0.092, 0.12], [0.93, 0.13, 0.088, 0.108], [0.99, 0.098, 0.075, 0.075], [1.05, 0.082, 0.066, 0.066], [1.11, 0.088, 0.074, 0.07], [1.18, 0.102, 0.095, 0.079], [1.225, 0.108, 0.107, 0.082], [1.28, 0.112, 0.086, 0.08], [1.325, 0.092, 0.061, 0.067], [1.355, 0.05, 0.045, 0.048]], 'inner', torso, { seg: 13 });
  // 白色科技背心：胸線以下收腰
  kit.loft([[1.0, 0.1, 0.08, 0.08], [1.05, 0.089, 0.073, 0.073], [1.11, 0.095, 0.081, 0.077], [1.18, 0.109, 0.103, 0.086], [1.225, 0.116, 0.115, 0.089], [1.27, 0.119, 0.099, 0.088], [1.315, 0.112, 0.077, 0.082], [1.35, 0.074, 0.06, 0.063]], 'main', torso, { seg: 15 });
  for (const [, s] of SIDES) piping(kit, [[0.062 * s, 1.335, 0.064], [0.07 * s, 1.25, 0.1], [0.052 * s, 1.15, 0.088], [0.044 * s, 1.02, 0.074]], 'trim', torso, { width: 0.008, thick: 0.006, steps: 9 });
  piping(kit, [[0, 1.3, 0.09], [0, 1.225, 0.117], [0, 1.12, 0.086], [0, 1.02, 0.08]], 'glow', torso, { width: 0.005, steps: 8 });
  drop(kit, [0, 1.268, 0.112], 0.017, 'glow', 'chest');
  // 折下的兜帽領
  kit.loft([[1.325, 0.096, 0.07, 0.1], [1.33, 0.112, 0.08, 0.122, 0, -0.004], [1.365, 0.108, 0.07, 0.126, 0, -0.012], [1.395, 0.086, 0.052, 0.104, 0, -0.014], [1.398, 0.07, 0.042, 0.082, 0, -0.012]], 'main', 'chest', { seg: 16 });
  band(kit, 1.385, 1.402, [0.084, 0.05, 0.101, 0, -0.014], 0.005, 'trim', 'chest', 16);
  // 腰帶與兩側水槽
  band(kit, 0.985, 1.012, [0.099, 0.078, 0.078], 0.006, 'trim', torso, 14);
  for (const [, s] of SIDES) { kit.strand([[0.112 * s, 1.035, 0.012], [0.118 * s, 0.998, 0.012], [0.124 * s, 0.955, 0.012]], 0.017, 0.017, [s, 0, 0], 'glow', 'hips', { profile: (t) => 0.7 + 0.5 * Math.sin(t * Math.PI), steps: 4, seg: 8 }); for (const y of [1.028, 0.962]) kit.blob([(0.113 + (1.03 - y) * 0.15) * s, y, 0.012], [0.017, 0.007, 0.017], 'metal', 'hips', { seg: 8, rows: 3 }); }
}

/** 短蓬裙：雙層圓裙，外層分八片隨腰部骨骼擺動 */
function skirt(kit) {
  const bind = (q) => {
    const k = Math.min(1, Math.max(0, (0.97 - q[1]) / 0.12));
    const side = q[0] > 0 ? 'L' : 'R';
    const front = Math.max(0, Math.min(1, (q[2] + 0.02) / 0.1));
    return [['hips', 1 - k * 0.85], [`thigh${side}`, k * 0.45 * front], [`tail${side}`, k * (0.85 - 0.45 * front) * (1 - Math.max(0, 0.5 - Math.abs(q[0]) * 8))], [`tail${side === 'L' ? 'R' : 'L'}`, k * (0.85 - 0.45 * front) * Math.max(0, 0.5 - Math.abs(q[0]) * 8)]];
  };
  const ring = (y, r, wave, seg = 32) => Array.from({ length: seg }, (_, j) => { const a = (Math.PI * 2 * j) / seg; const w = r * (1 + wave * Math.cos(a * 8)); return [Math.cos(a) * w * 1.06, y + wave * 0.12 * Math.cos(a * 8), Math.sin(a) * w * 0.98 - 0.006]; });
  kit.grid([ring(0.992, 0.09, 0), ring(0.95, 0.142, 0.01), ring(0.89, 0.186, 0.035), ring(0.82, 0.216, 0.06), ring(0.812, 0.214, 0.06), ring(0.86, 0.15, 0.02)], 'main', bind, { caps: false });
  kit.grid([ring(0.826, 0.214, 0.058), ring(0.828, 0.221, 0.06), ring(0.812, 0.2235, 0.06), ring(0.81, 0.214, 0.058)], 'trim', bind, { caps: false });
  kit.loft([[0.76, 0.02], [0.8, 0.118, 0.096, 0.106], [0.87, 0.142, 0.097, 0.126], [0.95, 0.12, 0.084, 0.1]], 'inner', 'hips', { seg: 12 });
  for (let i = 0; i < 8; i++) { const a = ((i * 45 + 22.5) * Math.PI) / 180; const q = [Math.sin(a) * 0.226, 0.79, Math.cos(a) * 0.21 - 0.006]; drop(kit, q, 0.0095, 'glow', () => bind([q[0], 0.82, q[2]])); }
}

/** 透明雨披：由領口張開成傘狀，手臂抬起時側邊跟著上揚 */
function cape(kit) {
  const bind = (q) => {
    const reach = Math.min(1, Math.max(0, (Math.abs(q[0]) - 0.1) / 0.1)) * Math.min(1, Math.max(0, (1.33 - q[1]) / 0.1));
    return [['chest', 1 - reach * 0.62], [`arm${q[0] > 0 ? 'L' : 'R'}`, reach * 0.62]];
  };
  const ring = (y, rx, rz, wave, dz = 0) => Array.from({ length: 28 }, (_, j) => { const a = (Math.PI * 2 * j) / 28; const w = 1 + wave * Math.cos(a * 7); return [Math.cos(a) * rx * w, y - wave * 0.22 * Math.sin(a * 7), Math.sin(a) * rz * w + dz]; });
  const rings = [ring(1.37, 0.1, 0.085, 0, -0.01), ring(1.335, 0.17, 0.115, 0.004, -0.006), ring(1.27, 0.226, 0.155, 0.012), ring(1.17, 0.262, 0.2, 0.03, -0.004), ring(1.07, 0.292, 0.232, 0.05, -0.01)];
  kit.grid(rings, 'sheer', bind, { layer: 'sheer', caps: false, vt: (t) => 0.32 + t * 0.62 });
  // 披緣：不透明滾邊讓輪廓清楚
  kit.grid([ring(1.075, 0.291, 0.231, 0.05, -0.01), ring(1.074, 0.297, 0.237, 0.05, -0.01), ring(1.062, 0.298, 0.238, 0.05, -0.01), ring(1.061, 0.29, 0.23, 0.05, -0.01)], 'trim', bind, { caps: false });
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { bulk: 0.94 });
    const { ring: R, x, F } = a;
    sleeve(kit, a, 'main');
    band(kit, 1.12, 1.142, [0.034, 0.034, 0.034, x(1.13)], 0.0045, 'trim', a.A, 12);
    kit.loft([R(0.9, 0.032), R(0.902, 0.048, 0.05), R(0.95, 0.047, 0.049), R(0.985, 0.041, 0.042), R(0.987, 0.03)], 'main', F, { seg: 12 });
    band(kit, 0.898, 0.914, [0.0455, 0.047, 0.047, x(0.906)], 0.004, 'trim', F, 12);
    kit.rock([x(0.95) + 0.044 * s, 0.95, 0.008], [0.009, 0.02, 0.016], 'glow', F, { seg: 6 });
    hand(kit, a, { size: 0.96 });
    const l = legFrame(side, s, { bulk: 0.98 });
    legSkin(kit, l, 'legs');
    kit.loft([l.ring(0.66, 0.056, 0.059), l.ring(0.662, 0.065, 0.069), l.ring(0.684, 0.067, 0.071), l.ring(0.686, 0.058, 0.061)], 'trim', l.T, { seg: 12 });
    // 寬口厚底雨靴
    boot(kit, l, { top: 0.36, cuff: null, thick: 0.02, heel: false, foot: 1.16 });
    kit.loft([l.ring(0.27, 0.046, 0.044, 0.062, -0.008), l.ring(0.33, 0.056, 0.055, 0.064, -0.006), l.ring(0.365, 0.063, 0.064, 0.066, -0.005), l.ring(0.367, 0.046, 0.046, 0.05, -0.005)], 'boots', l.S, { seg: 13 });
    band(kit, 0.348, 0.37, [0.0605, 0.061, 0.0645, l.x(0.36), -0.005], 0.004, 'trim', l.S, 13);
    band(kit, 0.1, 0.122, [0.033, 0.037, 0.04, l.x(0.1)], 0.004, 'trim', l.F, 12);
    drop(kit, [l.x(0.25), 0.245, 0.047], 0.014, 'glow', l.S);
  }
}

/** 雨滴手槍：圓潤槍身、上方透明水槽。槍管沿 -Y 往前，握把沿 Z */
function pistol(kit) {
  const tube = (list, color, seg = 9) => kit.grid(list.map(([y, z, r, h = r]) => Array.from({ length: seg }, (_, j) => { const a = (Math.PI * 2 * j) / seg; return [Math.cos(a) * r, y, z + Math.sin(a) * h]; })), color, 'root');
  tube([[0.07, 0.05, 0.004], [0.062, 0.05, 0.022, 0.026], [0.0, 0.05, 0.028, 0.032], [-0.1, 0.052, 0.027, 0.03], [-0.17, 0.054, 0.021, 0.023], [-0.18, 0.054, 0.014]], 'main', 10);
  tube([[-0.16, 0.055, 0.013], [-0.3, 0.056, 0.012], [-0.302, 0.056, 0.021], [-0.335, 0.056, 0.023], [-0.337, 0.056, 0.012]], 'trim');
  tube([[-0.334, 0.056, 0.0125], [-0.345, 0.056, 0.0125]], 'glow', 8);
  tube([[0.035, 0.092, 0.003], [0.02, 0.095, 0.016], [-0.045, 0.098, 0.02], [-0.11, 0.095, 0.015], [-0.128, 0.092, 0.003]], 'glow', 10);
  for (const y of [0.018, -0.108]) tube([[y + 0.007, 0.094, 0.013], [y + 0.0065, 0.094, 0.019], [y - 0.0065, 0.094, 0.019], [y - 0.007, 0.094, 0.013]], 'metal');
  kit.strand([[0, 0.012, 0.045], [0, 0.006, 0], [0, 0.016, -0.075]], 0.02, 0.0165, [1, 0, 0], 'inner', 'root', { profile: (t) => 0.95 + 0.14 * t, steps: 4, seg: 8 });
  kit.strand([[0, -0.02, 0.028], [0, -0.055, 0.018], [0, -0.062, -0.014], [0, -0.022, -0.022]], 0.0045, 0.0055, [1, 0, 0], 'trim', 'root', { profile: even, steps: 6, seg: 5 });
}

export const AMY = Object.freeze({
  bones: SIDES.flatMap(([side, s]) => mirror(s, TWIN).map((q, i) => [`twin${side}${i + 1}`, i ? `twin${side}${i}` : 'head', q])),
  flow: [
    { bones: ['twinL1', 'twinL2', 'twinL3'], gain: 0.8, offset: 0.3, avoid: 'back' },
    { bones: ['twinR1', 'twinR2', 'twinR3'], gain: 0.8, offset: 1.2, avoid: 'back' },
  ],
  weapons: { right: pistol }, hair,
  body: (kit) => { neck(kit); clothes(kit); skirt(kit); limbs(kit); cape(kit); },
});
