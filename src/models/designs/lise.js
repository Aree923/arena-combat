import { SIDES, armFrame, armSkin, band, boot, hand, legFrame, legSkin, neck, piping, tail, torso } from '../kit/anatomy.js';
import { blend, chain, even } from '../kit/MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';

/** 40 幻風・莉絲：不等長的透明披帶、左側長鬢髮、花瓣裙片。輕盈、重心在腳尖 */
const VEIL = {
  L: [[0.05, 1.337, -0.076], [0.12, 1.24, -0.13], [0.215, 1.08, -0.185], [0.3, 0.89, -0.225], [0.33, 0.69, -0.25], [0.31, 0.52, -0.275], [0.4, 0.37, -0.31]],
  R: [[-0.05, 1.337, -0.076], [-0.125, 1.25, -0.125], [-0.22, 1.12, -0.17], [-0.285, 0.97, -0.2], [-0.29, 0.83, -0.22], [-0.385, 0.69, -0.25]],
};
const veilBones = ['L', 'R'].flatMap((s) => VEIL[s].slice(1, 5).map((p, i) => [`veil${s}${i + 1}`, i ? `veil${s}${i}` : 'chest', p]));
const p = (...v) => v;

function hair(kit) {
  scalp(kit);
  [[14, 22, 0.021], [1, 15, 0.024], [-12, 19, 0.021], [-24, 14.5, 0.024], [-37, 15, 0.023]].forEach(([tip, el, w], k) => fringe(kit, 24, tip, el, w, { height: [0, 0.034, 0.012, 0.044, 0.016][k], sweep: 7 }));
  lock(kit, [onHead(0, 80, 1.09), onHead(-30, 58, 1.17), onHead(-50, 30, 1.19), onHead(-60, 2, 1.18), onHead(-64, -24, 1.12)], 0.027, { profile: bang, steps: 7 });
  [[35, 17, 0.024], [50, 8, 0.025]].forEach(([tip, el, w], k) => fringe(kit, 27, tip, el, w, { height: k * 0.03, sweep: -6 }));
  // 鬢髮：左側長至胸口，右側齊下巴
  lock(kit, [onHead(50, 74, 1.07), onHead(62, 40, 1.15), onHead(66, -5, 1.17), p(0.114, 1.42, 0.084), p(0.1, 1.29, 0.112), p(0.116, 1.17, 0.108)], 0.034, { steps: 12, bind: chain([['head', 1.6], ['lock1', 1.44], ['lock2', 1.31]]), profile: (t) => (0.5 + 0.75 * Math.sin(t * Math.PI * 0.8)) * (1 - t ** 5) + 0.015 });
  lock(kit, [onHead(60, 70, 1.07), onHead(76, 34, 1.15), onHead(78, -10, 1.16), p(0.118, 1.41, 0.05), p(0.11, 1.33, 0.06)], 0.027, { color: 'hairDark', steps: 8 });
  lock(kit, [onHead(-52, 74, 1.07), onHead(-64, 40, 1.15), onHead(-66, -8, 1.17), p(-0.112, 1.43, 0.072), p(-0.094, 1.385, 0.088)], 0.031, { steps: 8 });
  lock(kit, [onHead(-66, 70, 1.07), onHead(-80, 32, 1.15), onHead(-80, -14, 1.16), p(-0.116, 1.41, 0.036), p(-0.1, 1.375, 0.045)], 0.034, { color: 'hairDark', steps: 8 });
  // 後腦：內層深色、外層亮色，髮尾一致順風飄向右後
  for (let i = 0; i < 7; i++) { const az = 100 + i * 27; lock(kit, [onHead(az, 66, 1.06), onHead(az, 20, 1.14), onHead(az, -22, 1.17), onHead(az, -50, 1.08)], 0.046, { color: 'hairDark', thick: 0.3, steps: 5 }); }
  [0, 0.012, 0.02, 0.014, 0.024, 0.016, 0.026, 0.014, 0].forEach((flick, i) => {
    const az = 84 + i * 24;
    const a = (az * Math.PI) / 180;
    lock(kit, [onHead(az, 72, 1.1), onHead(az, 34, 1.2), onHead(az, -8, 1.24), onHead(az - 4, -34, 1.2), p(Math.sin(a) * 0.152 - 0.03 - flick, 1.422 - flick * 0.9, Math.cos(a) * 0.142 - 0.006)], 0.043, { thick: 0.32 });
  });
  for (const [az, el, tip] of [[165, 78, p(-0.052, 1.722, -0.07)], [28, 84, p(0.045, 1.742, 0.012)]]) lock(kit, [onHead(az, el, 1.05), onHead(az, el - 8, 1.2), tip], 0.0135, { thick: 0.5, profile: (t) => (0.7 + 0.5 * Math.sin(t * Math.PI)) * (1 - t ** 3) + 0.02 });
}

function ornament(kit) {
  // 右側髮飾：風渦與兩片薄羽
  const c = onHead(-72, 28, 1.27);
  const at = (x, y, z) => [c[0] + x, c[1] + y, c[2] + z];
  kit.strand(Array.from({ length: 9 }, (_, i) => { const t = i * 1.05; return at(-0.006, Math.sin(t) * (0.008 + t * 0.0036), Math.cos(t) * (0.008 + t * 0.0036)); }), 0.0055, 0.005, [-1, 0, 0], 'metal', 'head', { profile: (t) => 1.1 - t * 0.6, steps: 16, seg: 5 });
  kit.blob(at(-0.005, 0, 0), [0.007, 0.009, 0.009], 'glow', 'head', { seg: 8 });
  for (const k of [0, 1]) kit.strand([at(0, -0.01, -0.01), at(-0.034, -0.05 - k * 0.02, -0.04 + k * 0.03), at(-0.036, -0.115 - k * 0.025, -0.055 + k * 0.045)], 0.013, 0.0035, [-1, 0, 0.2], 'light', 'head', { steps: 6 });
}

function clothes(kit) {
  kit.loft([[0.795, 0.02], [0.82, 0.118, 0.092, 0.1], [0.88, 0.142, 0.094, 0.124], [0.93, 0.134, 0.09, 0.112], [0.99, 0.096, 0.074, 0.074], [1.05, 0.079, 0.064, 0.064], [1.11, 0.088, 0.074, 0.07], [1.18, 0.104, 0.098, 0.08], [1.225, 0.11, 0.11, 0.083], [1.28, 0.114, 0.088, 0.08], [1.325, 0.094, 0.062, 0.067], [1.355, 0.05, 0.045, 0.048]], 'inner', torso, { seg: 13 });
  kit.loft([[1.085, 0.102, 0.088, 0.086], [1.115, 0.097, 0.087, 0.08], [1.15, 0.103, 0.1, 0.083], [1.19, 0.115, 0.119, 0.09], [1.225, 0.122, 0.124, 0.092], [1.265, 0.127, 0.108, 0.092], [1.3, 0.124, 0.089, 0.087], [1.33, 0.104, 0.07, 0.076], [1.355, 0.068, 0.058, 0.06]], 'main', torso, { seg: 15 });
  band(kit, 1.074, 1.092, [0.101, 0.087, 0.085], 0.007, 'trim', torso, 15);
  const front = (x) => [[x[0], 1.352, 0.058], [x[1], 1.27, 0.106], [x[2], 1.215, 0.125], [x[3], 1.15, 0.1], [x[4], 1.087, 0.088]];
  kit.strand(front([0, 0.004, 0.02, 0.043, 0.06]), 0.019, 0.004, [0, 0, 1], 'accent', torso, { profile: even, steps: 10 });
  piping(kit, front([-0.03, -0.012, 0.012, 0.035, 0.05]), 'trim', torso, { width: 0.008, thick: 0.006, steps: 10 });
  piping(kit, front([0.034, 0.02, 0.03, 0.053, 0.068]), 'light', torso, { steps: 10 });
  kit.loft([[1.338, 0.06, 0.056, 0.058], [1.342, 0.07, 0.064, 0.066], [1.385, 0.062, 0.058, 0.06, 0, -0.002], [1.41, 0.066, 0.063, 0.064, 0, -0.002], [1.412, 0.056, 0.052, 0.054, 0, -0.002]], 'main', 'chest', { seg: 12 });
  band(kit, 1.402, 1.417, [0.0655, 0.0625, 0.0635, 0, -0.002], 0.0045, 'trim', 'chest', 12);
  kit.blob([0, 1.343, 0.072], [0.013, 0.017, 0.009], 'glow', 'chest');
  kit.strand([[0, 1.375, 0.062], [0, 1.343, 0.075], [0, 1.312, 0.088]], 0.019, 0.004, [0, 0, 1], 'metal', 'chest', { profile: (t) => Math.sin(t * Math.PI) + 0.15, steps: 4 });
  // 腰封與側結
  kit.loft([[0.975, 0.098, 0.074, 0.078], [0.977, 0.108, 0.084, 0.088], [1.02, 0.089, 0.073], [1.05, 0.087, 0.072, 0.071], [1.052, 0.078, 0.062]], 'trim', torso, { seg: 12 });
  band(kit, 1.006, 1.024, [0.09, 0.0735, 0.0735], 0.0065, 'light', 'spine', 12);
  kit.blob([-0.095, 1.012, 0.03], [0.02, 0.022, 0.024], 'light', 'hips');
  for (const [dx, dz, l] of [[-0.05, 0.03, 0.2], [-0.06, -0.01, 0.28]]) kit.strand([[-0.1, 1.01, 0.03], [-0.13, 0.95, 0.04 + dz * 0.5], [-0.115 + dx, 0.99 - l, 0.04 + dz]], 0.02, 0.004, [-1, 0, 0.4], 'light', 'hips', { profile: (t) => 0.6 + t * 0.8 - Math.max(0, t - 0.85) * 5, steps: 6 });
  kit.loft([[0.76, 0.02], [0.8, 0.122, 0.1, 0.108], [0.87, 0.147, 0.1, 0.13], [0.93, 0.137, 0.094, 0.115], [0.972, 0.098, 0.072, 0.076]], 'main', 'hips', { seg: 13 });
  petals(kit, { count: 9, start: 40, step: 32.5, length: (az) => 0.17 + 0.17 * Math.max(0, Math.cos(((az - 145) * Math.PI) / 180)) ** 1.2 });
}

/** 花瓣裙片：側前方分一半權重給大腿，抬腿時會讓開 */
function petals(kit, { count, start, step, length }) {
  for (let i = 0; i < count; i++) {
    const az = start + i * step;
    const a = (az * Math.PI) / 180;
    const [sx, cz, l] = [Math.sin(a), Math.cos(a), length(az)];
    const side = az > 60 && az < 180 ? 'L' : az >= 180 && az < 300 ? 'R' : null;
    const leg = az < 110 ? 'thighL' : az > 250 ? 'thighR' : null;
    const bind = (q) => {
      const k = Math.min(1, Math.max(0, (0.96 - q[1]) / 0.12));
      const cloth = side ? tail(side)(q) : [['hips', 1]];
      return leg ? [...cloth.slice(0, 3).map(([n, w]) => [n, w * (1 - 0.6 * k)]), [leg, 0.6 * k]] : cloth;
    };
    const points = [[sx * 0.098, 1, cz * 0.08], [sx * 0.155, 0.925, cz * 0.135], [sx * 0.19, 0.925 - l * 0.55, cz * 0.172], [sx * 0.2, 0.925 - l, cz * 0.185]];
    kit.strand(points, 0.066, 0.0045, [sx, 0.15, cz], i % 2 ? 'main' : 'accent', bind, { profile: (t) => 0.62 + 0.62 * t - Math.max(0, t - 0.55) ** 2 * 5.2, steps: 8 });
    kit.strand(points.slice(1).map(([x, y, z]) => [x + sx * 0.004, y - 0.004, z + cz * 0.004]), 0.008, 0.005, [sx, 0.15, cz], i % 2 ? 'light' : 'glow', bind, { profile: (t) => 1 - t * 0.7, steps: 4, seg: 4 });
  }
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const a = armFrame(side, s);
    const { ring: R, x, F } = a;
    armSkin(kit, a);
    // 肩襬、分離袖（手肘束緊、腕部外展）
    kit.loft([[1.252, 0.038, 0.042, 0.042, x(1.25) + 0.006 * s], [1.254, 0.045, 0.05, 0.05, x(1.25) + 0.006 * s], [1.285, 0.046, 0.051, 0.05, x(1.285) + 0.001 * s], [1.315, 0.044, 0.049, 0.048, x(1.315) - 0.006 * s], [1.337, 0.036, 0.042, 0.041, x(1.337) - 0.02 * s], [1.352, 0.018, 0.024, 0.024, x(1.35) - 0.034 * s]], 'main', a.upper, { seg: 12 });
    band(kit, 1.246, 1.258, [0.0455, 0.0505, 0.0505, x(1.253) + 0.0065 * s], 0.0025, 'trim', a.upper, 12);
    kit.loft([R(0.885, 0.03), R(0.887, 0.05, 0.054, -0.006), R(0.93, 0.043, 0.046, -0.004), R(0.98, 0.037, 0.038), R(1.034, 0.0345, 0.0355), R(1.036, 0.028)], 'accent', F, { seg: 12 });
    band(kit, 0.88, 0.899, [0.049, 0.053, 0.053, x(0.89), -0.006], 0.004, 'trim', F, 12);
    band(kit, 1.02, 1.038, [0.0345, 0.0355, 0.0355, x(1.03)], 0.003, 'light', F, 12);
    hand(kit, a);
    kit.blob([x(0.86) + 0.031 * s, 0.846, 0.003], [0.0045, 0.012, 0.012], 'glow', a.H, { seg: 8 });
    const l = legFrame(side, s);
    legSkin(kit, l, 'legs');
    kit.loft([l.ring(0.745, 0.064, 0.068), l.ring(0.747, 0.08, 0.084, 0.086), l.ring(0.8, 0.081, 0.087, 0.094), l.ring(0.87, 0.062, 0.07, 0.08)], 'main', blend(l.T, 'hips', 0.85, 0.05), { seg: 13 });
    band(kit, 0.738, 0.756, [0.079, 0.083, 0.085, l.x(0.747)], 0.0045, 'trim', l.T, 13);
    boot(kit, l, { cuff: 'light' });
    piping(kit, [[l.x(0.4), 0.398, 0.049], [l.x(0.3), 0.3, 0.033], [l.x(0.2), 0.2, 0.031], [l.x(0.12), 0.12, 0.031]], 'trim', l.ankle, { width: 0.0075, thick: 0.006, steps: 6 });
    for (const k of [0, 1]) kit.strand([[l.x(0.1) + 0.032 * s, 0.115 + k * 0.02, -0.01], [l.x(0.1) + 0.05 * s, 0.14 + k * 0.03, -0.05], [l.x(0.1) + 0.052 * s, 0.19 + k * 0.035, -0.085]], 0.014, 0.004, [s, 0, 0], 'light', l.S, { steps: 5 });
    band(kit, 0.088, 0.104, [0.0305, 0.035, 0.038, l.x(0.1)], 0.003, 'light', l.F, 12);
  }
}

function shawl(kit) {
  const o = { layer: 'sheer' };
  kit.loft([[1.306, 0.128, 0.1, 0.096], [1.308, 0.134, 0.105, 0.101], [1.322, 0.125, 0.094], [1.35, 0.088, 0.077], [1.352, 0.08, 0.07]], 'sheer', 'chest', { seg: 18, caps: false, vt: (t) => 0.55 + 0.4 * t, ...o });
  for (const [side, s] of SIDES) {
    const points = VEIL[side];
    const bind = chain([['chest', 1.45], ...points.slice(1, 5).map((q, i) => [`veil${side}${i + 1}`, q[1]])]);
    kit.strand(points, 0.082, 0.0025, [0.25 * s, 0.1, -1], 'sheer', bind, { profile: (t) => (0.3 + 0.85 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.7)) * (1 - Math.max(0, (t - 0.62) / 0.38) ** 1.7) + 0.01, steps: 24, seg: 8, across: true, ...o });
  }
}

/** 風牙匕首：向上彎的薄刃、刀背缺口、漩渦護手。刀柄沿 +Z，原點在握把中心 */
function dagger(kit) {
  const axis = (t) => [0.075 * t ** 2.1, 0.062 + 0.4 * t];
  kit.grid(Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const [y, z] = axis(t);
    const up = 0.021 * (1 - t ** 2.6) + (i === 3 || i === 4 ? 0.008 : 0) - (i === 5 ? 0.007 : 0);
    const low = 0.034 * (1 - t ** 1.8) + 0.0008;
    const w = 0.0062 * (1 - t ** 2) + 0.0006;
    return [[0, y + up, z], [w, y + up * 0.1, z], [0, y - low, z], [-w, y + up * 0.1, z]];
  }), 'metal', 'root', { flat: true });
  for (const sx of [1, -1]) kit.strand([0.04, 0.3, 0.55, 0.78].map((t) => [sx * 0.0058, axis(t)[0] - 0.002, axis(t)[1]]), 0.0065, 0.0022, [sx, 0, 0], 'glow', 'root', { profile: (t) => 1 - t * 0.85, steps: 6, seg: 5 });
  kit.strand([[0, 0, -0.062], [0, 0.001, 0], [0, 0, 0.055]], 0.0115, 0.0125, [1, 0, 0], 'main', 'root', { profile: (t) => 0.92 + 0.16 * Math.sin(t * Math.PI), steps: 4, seg: 8 });
  for (const z of [-0.036, -0.012, 0.012, 0.036]) kit.strand([[0, 0, z - 0.0035], [0, 0, z], [0, 0, z + 0.0035]], 0.0135, 0.0145, [1, 0, 0], 'accent', 'root', { profile: even, steps: 2, seg: 8 });
  kit.strand([[0, 0.012, 0.06], [0, 0.042, 0.066], [0, 0.052, 0.092], [0, 0.034, 0.1]], 0.008, 0.0085, [1, 0, 0], 'trim', 'root', { profile: (t) => 1.1 - t * 0.8, steps: 6, seg: 5 });
  kit.strand([[0, -0.01, 0.06], [0, -0.045, 0.056], [0, -0.066, 0.03], [0, -0.052, 0.012]], 0.0085, 0.0085, [1, 0, 0], 'trim', 'root', { profile: (t) => 1.1 - t * 0.8, steps: 6, seg: 5 });
  kit.blob([0, 0, 0.061], [0.012, 0.02, 0.014], 'glow', 'root', { seg: 8 });
  kit.blob([0, 0, -0.068], [0.012, 0.014, 0.012], 'glow', 'root', { seg: 8 });
}

export const LISE = Object.freeze({
  bones: [...veilBones, ['lock1', 'head', [0.114, 1.44, 0.083]], ['lock2', 'lock1', [0.102, 1.31, 0.11]]],
  flow: [
    { bones: ['veilL1', 'veilL2', 'veilL3', 'veilL4'], gain: 0.72, avoid: 'back' },
    { bones: ['veilR1', 'veilR2', 'veilR3', 'veilR4'], gain: 0.72, offset: 1.1, avoid: 'back' },
    { bones: ['lock1', 'lock2'], gain: 0.32, offset: 0.4, avoid: 'front' },
  ],
  weapons: { right: dagger, left: dagger },
  hair: (kit) => { hair(kit); ornament(kit); },
  body: (kit) => { neck(kit); clothes(kit); limbs(kit); shawl(kit); },
});
