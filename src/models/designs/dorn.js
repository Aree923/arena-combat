import { SIDES, armFrame, band, boot, hand, legFrame, neck, sleeve, tail, torso, trouser } from '../kit/anatomy.js';
import { blend, even } from '../kit/MeshKit.js';
import { lock, onHead, scalp } from '../kit/hair.js';

/** 27 山嶽・多恩：方塊岩石巨肩、岩拳、胸口發光山稜。全場最高最寬，重心低 */
const SHOULDER = 0.05;
const p = (...v) => v;
const tuft = (t) => (0.8 + 0.4 * Math.sin(t * Math.PI)) * (1 - t ** 3) + 0.02;

function hair(kit) {
  scalp(kit, { front: 50, low: -14, r: 1.07 });
  // 平頭短刺：頂面大致水平，前緣較高
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r === 3 ? 1 : 0); i++) {
    const [x, z] = [(-0.082 + i * 0.0328 + (r % 2) * 0.012) * (1 - r * 0.06), 0.088 - r * 0.052];
    const root = [x, 1.545 + Math.sqrt(Math.max(0.002, 0.0205 - x * x - z * z * 0.9)), z + 0.004];
    lock(kit, [[root[0], root[1] - 0.02, root[2]], [root[0] * 1.08, root[1] + 0.018, root[2] + 0.004], [root[0] * 1.16, 1.742 - r * 0.012 - Math.abs(x) * 0.28 + (i % 2) * 0.008, root[2] - 0.01]], 0.025, { profile: tuft, thick: 0.62, steps: 4, seg: 5, color: (i + r) % 2 ? 'hairDark' : 'hair', out: [0, 0.2, 1] });
  }
  for (let i = 0; i < 9; i++) { const az = 72 + i * 27; lock(kit, [onHead(az, 56, 1.09), onHead(az, 22, 1.16), onHead(az, -8, 1.12)], 0.041, { profile: tuft, thick: 0.34, steps: 5, color: i % 2 ? 'hair' : 'hairDark' }); }
  // 頸後剃短的下緣，露在束帶下方
  for (let i = 0; i < 9; i++) { const az = 84 + i * 24; lock(kit, [onHead(az, 14, 1.12), onHead(az, -14, 1.15), onHead(az, -34 - (i % 2) * 6, 1.05)], 0.036, { profile: tuft, thick: 0.32, steps: 5, color: i % 2 ? 'hairDark' : 'hair' }); }
  // 鬢角與下巴短鬍
  for (const s of [1, -1]) lock(kit, [onHead(78 * s, 24, 1.05), onHead(80 * s, -8, 1.05), onHead(74 * s, -26, 1.01)], 0.02, { profile: (t) => 1 - 0.6 * t, thick: 0.45, steps: 5, color: 'hairDark' });
  kit.strand([onHead(26, -60, 1.0), onHead(0, -62, 1.045), onHead(-26, -60, 1.0)], 0.017, 0.009, [0, -0.6, 1], 'hairDark', 'head', { profile: (t) => 0.5 + Math.sin(t * Math.PI) * 0.7, steps: 5, seg: 5 });
  // 束帶
  const ring = (el, r) => Array.from({ length: 18 }, (_, j) => onHead(j * 20, el + Math.cos((j * Math.PI) / 9) * 9, r));
  kit.grid([ring(22, 1.08), ring(23, 1.2), ring(33, 1.21), ring(34, 1.08)], 'trim', 'head');
  kit.rock(onHead(0, 37, 1.24), [0.02, 0.018, 0.012], 'glow', 'head', { seg: 6 });
  for (const [x, l] of [[0.012, 0.16], [-0.016, 0.21]]) kit.strand([p(x, 1.6, -0.15), p(x * 2, 1.54, -0.19), p(x * 3, 1.6 - l, -0.19)], 0.016, 0.004, [0, 0.2, -1], 'trim', 'head', { profile: (t) => 0.8 + 0.4 * t, steps: 5, seg: 4 });
}

function clothes(kit) {
  kit.loft([[0.795, 0.02], [0.82, 0.134, 0.106, 0.114], [0.88, 0.15, 0.112, 0.124], [0.95, 0.142, 0.112, 0.11], [1.03, 0.136, 0.108, 0.102], [1.12, 0.152, 0.116, 0.108], [1.22, 0.172, 0.126, 0.118], [1.3, 0.166, 0.104, 0.108], [1.345, 0.12, 0.076, 0.084], [1.385, 0.066, 0.062, 0.064]], 'inner', torso, { seg: 14 });
  // 無袖皮背心
  kit.loft([[0.99, 0.146, 0.118, 0.112], [1.06, 0.146, 0.117, 0.109], [1.14, 0.162, 0.126, 0.116], [1.23, 0.181, 0.135, 0.126], [1.3, 0.174, 0.114, 0.117], [1.34, 0.134, 0.09, 0.096]], 'main', torso, { seg: 15 });
  band(kit, 0.982, 1.0, [0.148, 0.12, 0.114], 0.004, 'trim', torso, 15);
  // 岩石胸甲：左右各兩塊，中央露出發光山稜
  for (const [, s] of SIDES) {
    kit.rock([0.079 * s, 1.262, 0.106], [0.088, 0.062, 0.05], 'metal', 'chest', { seg: 7, turn: 0.4 * s });
    kit.rock([0.062 * s, 1.158, 0.1], [0.07, 0.05, 0.04], 'accent', torso, { seg: 6, turn: 0.9 * s });
    kit.rock([0.084 * s, 1.235, -0.105], [0.09, 0.085, 0.04], 'metal', 'chest', { seg: 7, turn: 0.2 * s });
  }
  for (const [a, b] of [[p(-0.12, 1.185, 0.153), p(-0.055, 1.262, 0.166)], [p(-0.055, 1.262, 0.166), p(-0.012, 1.212, 0.162)], [p(-0.012, 1.212, 0.162), p(0.03, 1.29, 0.162)], [p(0.03, 1.29, 0.162), p(0.075, 1.225, 0.166)], [p(0.075, 1.225, 0.166), p(0.125, 1.19, 0.152)]]) kit.strand([a, a.map((v, i) => (v + b[i]) / 2), b], 0.0085, 0.008, [0, 0, 1], 'glow', 'chest', { profile: even, steps: 2, seg: 4 });
  // 厚重腰帶與毛皮
  kit.loft([[0.925, 0.142, 0.114, 0.12], [0.928, 0.159, 0.13, 0.134], [0.985, 0.156, 0.128, 0.124], [0.988, 0.138, 0.11, 0.106]], 'boots', 'hips', { seg: 15 });
  kit.rock([0, 0.957, 0.132], [0.05, 0.036, 0.018], 'metal', 'hips', { seg: 6 });
  kit.rock([0, 0.957, 0.146], [0.022, 0.018, 0.01], 'glow', 'hips', { seg: 5 });
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 16; i++) { const a = ((i * 22.5 + ring * 11) * Math.PI) / 180; const [sx, cz] = [Math.sin(a), Math.cos(a)]; const side = sx > 0 ? 'L' : 'R'; const back = cz < -0.3; const l = ring ? 0.085 : 0.135; kit.strand([[sx * 0.146, 0.945, cz * 0.124], [sx * (0.172 + ring * 0.008), 0.935 - l * 0.5, cz * (0.148 + ring * 0.008)], [sx * (0.178 + ring * 0.01), 0.935 - l - (i % 3) * 0.012, cz * (0.156 + ring * 0.01)]], 0.036, 0.014, [sx, 0.2, cz], ring ? 'legs' : 'main', back ? tail(side) : blend(`thigh${side}`, 'hips', 0.86, 0.06), { profile: tuft, steps: 3, seg: 5 }); }
  // 前後垂布
  for (const [z, bind, l] of [[1, blend('thighL', 'hips', 0.84, 0.08), 0.32], [-1, tail('L'), 0.42]]) {
    const share = z > 0 ? (q) => { const [[, w]] = bind(q); const k = 1 - w; return [['hips', 1 - k], ['thighL', k * 0.5], ['thighR', k * 0.5]]; } : (q) => tail('L')(q).flatMap(([n, w]) => (n === 'hips' ? [[n, w]] : [[n, w / 2], [n.replace('L', 'R'), w / 2]])).filter(([, w]) => w > 0.02).slice(0, 4);
    kit.strand([[0, 0.94, 0.118 * z], [0, 0.82, 0.142 * z], [0, 0.94 - l, 0.152 * z - (z < 0 ? 0.05 : 0)]], 0.062, 0.006, [0, 0.1, z], 'accent', share, { profile: (t) => 0.95 + 0.2 * t - Math.max(0, t - 0.8) ** 1.2 * 5.6, steps: 7 });
    kit.strand([[0, 0.8, 0.151 * z], [0, 0.76, 0.153 * z - (z < 0 ? 0.012 : 0)], [0, 0.72, 0.156 * z - (z < 0 ? 0.022 : 0)]], 0.026, 0.004, [0, 0, z], 'glow', share, { profile: (t) => 1.1 - t, steps: 3, seg: 4 });
  }
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.42 });
    const { ring: R, x, A, F, H } = a;
    sleeve(kit, a, 'inner');
    kit.loft([R(1.135, 0.031), R(1.137, 0.037), R(1.16, 0.037), R(1.162, 0.031)], 'trim', A, { seg: 12 });
    // 巨肩：大小岩塊交疊，左側較大
    const g = s > 0 ? 1.12 : 0.96;
    kit.rock([x(1.3) + 0.03 * s, 1.335, 0], [0.105 * g, 0.075 * g, 0.105 * g], 'metal', A, { seg: 7, turn: 0.35 * s, top: 0.7 });
    kit.rock([x(1.3) + 0.055 * s, 1.415 + (g - 1) * 0.1, -0.025], [0.066 * g, 0.056 * g, 0.066 * g], 'accent', A, { seg: 6, turn: 0.8 * s });
    kit.rock([x(1.3) + 0.064 * s, 1.265, 0.022], [0.072 * g, 0.05 * g, 0.078 * g], 'main', A, { seg: 6, turn: 0.15 * s });
    kit.rock([x(1.3) + 0.092 * s, 1.345, 0.07], [0.026, 0.034, 0.026], 'glow', A, { seg: 5 });
    if (s > 0) kit.rock([x(1.3) + 0.03 * s, 1.475, -0.02], [0.036, 0.05, 0.036], 'metal', A, { seg: 5, turn: 0.5, top: 0.3 });
    // 岩拳與前臂甲
    kit.rock([x(1.0) + 0.006 * s, 0.99, 0], [0.068, 0.062, 0.07], 'metal', F, { seg: 7, turn: 0.2 * s, top: 0.86, bottom: 0.86 });
    kit.rock([x(0.92) + 0.01 * s, 0.912, 0.002], [0.062, 0.036, 0.064], 'accent', F, { seg: 7, turn: 0.6 * s, top: 0.9 });
    kit.rock([x(1.0) + 0.058 * s, 1.0, 0.02], [0.016, 0.034, 0.02], 'glow', F, { seg: 5 });
    hand(kit, a, { palm: 'boots', tips: 'boots', size: 1.3 });
    kit.rock([x(0.86) + 0.043 * s, 0.832, 0.004], [0.02, 0.036, 0.044], 'metal', H, { seg: 6 });
    const l = legFrame(side, s, { bulk: 1.16 });
    trouser(kit, l, 'legs', { flare: 0.012, bottom: 0.27 });
    boot(kit, l, { top: 0.35, cuff: 'trim', heel: false, foot: 1.22 });
    kit.rock([l.x(0.7) + 0.066 * s, 0.735, 0.012], [0.042, 0.082, 0.07], 'metal', l.T, { seg: 6, turn: 0.3 * s });
    kit.rock([l.x(0.47), 0.475, 0.064], [0.05, 0.046, 0.032], 'metal', l.S, { seg: 6 });
    kit.rock([l.x(0.27), 0.29, 0.056], [0.046, 0.095, 0.03], 'accent', l.S, { seg: 6, turn: 0.4 * s, bottom: 0.62 });
    kit.rock([l.x(0.06), 0.052, 0.12], [0.045, 0.028, 0.045], 'metal', l.F, { seg: 6 });
  }
}

/** 山稜巨劍：未琢磨的石板刃、鋸齒刀背、中央發光礦脈 */
function greatsword(kit) {
  const back = [0.075, 0.1, 0.082, 0.112, 0.09, 0.118, 0.092, 0.112, 0.086, 0.07, 0.004];
  kit.grid(back.map((w, i) => {
    const t = i / (back.length - 1);
    const z = 0.2 + 1.4 * t;
    const e = t < 0.88 ? 0.088 - 0.012 * t : ((1 - t) / 0.12) * 0.08 + 0.002;
    const d = 0.019 * (1 - t * 0.45);
    return [[0, w, z], [d, w * 0.45, z], [d * 0.9, -e * 0.4, z], [0, -e, z], [-d * 0.9, -e * 0.4, z], [-d, w * 0.45, z]];
  }), 'metal', 'root', { flat: true });
  for (const x of [1, -1]) kit.strand([[0.0175 * x, 0.01, 0.26], [0.0165 * x, 0.03, 0.56], [0.015 * x, -0.01, 0.86], [0.013 * x, 0.022, 1.14], [0.011 * x, 0.004, 1.38]], 0.013, 0.005, [x, 0, 0], 'glow', 'root', { profile: (t) => 1.1 - t * 0.8, steps: 8, seg: 4 });
  kit.strand([[0, 0, -0.28], [0, 0, -0.06], [0, 0, 0.17]], 0.0165, 0.0175, [1, 0, 0], 'boots', 'root', { profile: even, steps: 3, seg: 8 });
  for (const z of [-0.2, -0.12, 0.1]) kit.strand([[0, 0, z - 0.008], [0, 0, z], [0, 0, z + 0.008]], 0.0205, 0.0215, [1, 0, 0], 'trim', 'root', { profile: even, steps: 2, seg: 8 });
  kit.rock([0, 0, 0.185], [0.034, 0.125, 0.034], 'accent', 'root', { seg: 6, top: 0.6, bottom: 0.6 });
  kit.rock([0, 0, 0.185], [0.04, 0.036, 0.042], 'metal', 'root', { seg: 6 });
  kit.rock([0, 0, -0.31], [0.034, 0.034, 0.04], 'metal', 'root', { seg: 6 });
}

export const DORN = Object.freeze({
  shoulder: SHOULDER, scale: 1.1,
  weapons: { right: greatsword }, hair,
  body: (kit) => { neck(kit, 0.05); clothes(kit); limbs(kit); },
});
