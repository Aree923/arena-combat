import { SIDES, armFrame, armSkin, band, boot, hand, legFrame, neck, torso, trouser } from '../kit/anatomy.js';
import { chain } from '../kit/MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from '../kit/hair.js';
import { bar, bareShoulder, belt, briefs, hairRing, hoop, jacket, panel, plate, suit } from '../kit/wear.js';

/** 60 火山・芮卡：左臂整隻熔岩晶體巨拳、肩後竄出的晶簇、粗長單辮、額上護目鏡。單腳往前踩、扛著斧頭 */
const SHOULDER = 0.016;
const BRAID = [[0, 1.43, -0.14], [0.01, 1.26, -0.185], [0.015, 1.08, -0.2], [0.01, 0.9, -0.2]];

function hair(kit) {
  scalp(kit, { front: 48, low: -38 });
  // 亂翹的中短瀏海
  [[38, 12, 0.026, 0.02], [20, 20, 0.024, 0.045], [2, 14, 0.024, 0.015], [-18, 22, 0.024, 0.04], [-36, 12, 0.026, 0.012]].forEach(([tip, el, w, h], k) => fringe(kit, k % 2 ? 6 : -10, tip, el, w, { height: h, sweep: k % 2 ? -8 : 9 }));
  for (const s of [1, -1]) {
    lock(kit, [onHead(48 * s, 68, 1.07), onHead(66 * s, 28, 1.17), onHead(66 * s, -16, 1.16), [0.118 * s, 1.4, 0.082]], 0.029, { profile: bang, steps: 8 });
    lock(kit, [onHead(72 * s, 60, 1.07), onHead(86 * s, 14, 1.17), onHead(84 * s, -24, 1.15), [0.146 * s, 1.44, 0.01]], 0.028, { profile: bang, steps: 8, color: 'hairDark' });
  }
  // 後腦收向後頸，編成一條粗辮
  hairRing(kit, { from: 88, count: 9, step: 23, els: [74, 36, -8], r: [1.1, 1.2, 1.18], width: 0.045, end: () => [0, 1.445, -0.125], steps: 8 });
  const bind = chain([['head', 1.52], ...BRAID.map((q, i) => [`braid${i + 1}`, q[1]])]);
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const y = 1.45 - t * 0.6;
    const g = 1.05 - t * 0.38;
    const s = i % 2 ? 1 : -1;
    const z = -0.142 - 0.055 * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5);
    kit.strand([[0.035 * s * g, y + 0.034, z - 0.004], [0.02 * s * g, y + 0.004, z - 0.026 * g], [-0.018 * s * g, y - 0.034, z - 0.012]], 0.034 * g, 0.027 * g, [0, 0.2, -1], i % 2 ? 'hairDark' : 'hair', bind, { profile: (u) => 0.5 + 0.62 * Math.sin(u * Math.PI), steps: 4, seg: 6, vt: () => 0.55 });
  }
  kit.loft([[0.822, 0.02, 0.02, 0.02, 0.01, -0.198], [0.824, 0.027, 0.027, 0.027, 0.01, -0.198], [0.85, 0.027, 0.027, 0.027, 0.01, -0.198], [0.852, 0.018, 0.018, 0.018, 0.01, -0.198]], 'metal', 'braid4', { seg: 9 });
  for (const dx of [-0.014, 0.004, 0.02]) lock(kit, [[0.01, 0.83, -0.198], [0.01 + dx, 0.78, -0.2], [0.01 + dx * 1.7, 0.715 - Math.abs(dx), -0.192]], 0.019, { bind: 'braid4', thick: 0.6, steps: 4, out: [0, 0, -1] });
  // 推到額上的護目鏡
  const ring = (el, r) => Array.from({ length: 18 }, (_, j) => onHead(j * 20, el + Math.max(0, Math.cos((j * Math.PI) / 9)) * 16, r));
  kit.grid([ring(18, 1.1), ring(19, 1.225), ring(28, 1.23), ring(29, 1.1)], 'boots', 'head');
  for (const s of [1, -1]) {
    const c = onHead(19 * s, 42, 1.27);
    kit.blob(c, [0.036, 0.029, 0.022], 'metal', 'head', { seg: 10, rows: 5 });
    kit.blob([c[0], c[1] + 0.005, c[2] + 0.013], [0.025, 0.019, 0.014], 'glow', 'head', { seg: 10, rows: 4 });
  }
}

/** 一根六角熔晶；dir 為尖端方向 */
function crystal(kit, c, dir, r, l, bind, color = 'glow') {
  const at = (t) => c.map((v, i) => v + dir[i] * l * t);
  kit.strand([at(0), at(0.3), at(0.72), at(1)], r, r * 0.86, Math.abs(dir[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], (t) => (t > 0.7 ? 'light' : color), bind, { profile: (t) => (t < 0.7 ? 0.8 + t * 0.3 : 1.01 - (t - 0.7) * 3.3), steps: 6, seg: 6, flat: true });
}

function clothes(kit) {
  suit(kit, 'female', 'skin');
  briefs(kit, 'female', 'legs');
  // 皮背心與黑金胸甲
  jacket(kit, 'female', 'inner', { bottom: 1.05, top: 1.32 });
  kit.loft([[1.105, 0.088, 0.076, 0.07], [1.108, 0.105, 0.094, 0.085], [1.17, 0.118, 0.115, 0.093], [1.22, 0.129, 0.133, 0.098], [1.262, 0.128, 0.117, 0.096], [1.265, 0.112, 0.098, 0.082]], 'main', torso, { seg: 11, flat: true });
  for (const y of [1.106, 1.252]) band(kit, y, y + 0.015, [y < 1.2 ? 0.105 : 0.13, y < 1.2 ? 0.094 : 0.122, y < 1.2 ? 0.085 : 0.097], 0.005, 'metal', torso, 11);
  kit.rock([0, 1.185, 0.128], [0.026, 0.03, 0.013], 'glow', torso, { seg: 6 });
  for (const s of [1, -1]) bar(kit, [[0.078 * s, 1.262, 0.098], [0.092 * s, 1.335, 0.04], [0.084 * s, 1.335, -0.045], [0.07 * s, 1.262, -0.09]], 0.018, 'boots', 'chest', { z: 0.007, out: [0.2 * s, 1, 0], steps: 9, seg: 5 });
  // 頸巾
  for (let i = 0; i < 7; i++) { const a = ((-60 + i * 20) * Math.PI) / 180; kit.strand([[Math.sin(a) * 0.055, 1.385, Math.cos(a) * 0.055], [Math.sin(a) * 0.085, 1.35, Math.cos(a) * 0.085], [Math.sin(a) * 0.075, 1.295 + Math.abs(a) * 0.03, Math.cos(a) * 0.115]], 0.022, 0.006, [Math.sin(a), 0.5, Math.cos(a)], 'accent', 'chest', { steps: 4, seg: 5 }); }
  band(kit, 1.36, 1.39, [0.045, 0.043, 0.048], 0.007, 'accent', 'neck', 12);
  // 工具腰帶
  belt(kit, 'female', 'boots', { y: 0.948, h: 0.04 });
  hoop(kit, [0.012, 0.968, 0.11], 0.024, 0.006, 'metal', 'hips', { seg: 8 });
  for (const [az, c] of [[62, 'boots'], [98, 'accent'], [298, 'boots']]) { const a = (az * Math.PI) / 180; kit.rock([Math.sin(a) * 0.15, 0.944, Math.cos(a) * 0.122], [0.026, 0.034, 0.024], c, 'hips', { seg: 6, turn: a }); }
  // 右腰掛一把小鎬
  bar(kit, [[-0.15, 0.97, -0.02], [-0.158, 0.86, -0.02], [-0.163, 0.75, -0.02]], 0.009, 'boots', 'hips');
  kit.strand([[-0.152, 0.945, 0.05], [-0.152, 0.968, -0.015], [-0.152, 0.945, -0.085]], 0.014, 0.01, [1, 0, 0], 'metal', 'hips', { profile: (t) => 0.4 + Math.sin(t * Math.PI) * 0.8, steps: 6, seg: 5, flat: true });
  // 後方皮圍裙
  for (const [az, l] of [[128, 0.3], [164, 0.38], [200, 0.38], [236, 0.3]]) panel(kit, az, { y: 0.965, rx: 0.13, rz: 0.108, length: l, width: 0.064, spread: 0.06, thick: 0.009, color: az === 164 || az === 236 ? 'main' : 'inner', stripe: 'metal', profile: (t) => 0.85 + 0.3 * t });
  // 左肩後的晶簇
  for (const [x, y, z, d, r, l] of [[0.09, 1.31, -0.085, [0.35, 0.82, -0.45], 0.032, 0.26], [0.13, 1.3, -0.07, [0.62, 0.62, -0.48], 0.027, 0.2], [0.045, 1.28, -0.09, [0.05, 0.75, -0.66], 0.025, 0.18], [0.115, 1.25, -0.085, [0.5, 0.25, -0.83], 0.024, 0.15]]) crystal(kit, [x, y, z], d, r, l, 'chest');
}

function limbs(kit) {
  for (const [side, s] of SIDES) {
    const giant = s > 0;
    const a = armFrame(side, s, { shoulder: SHOULDER, bulk: 1.12 });
    const { ring: R, x, A, F, H } = a;
    armSkin(kit, a);
    if (giant) {
      // 晶體巨拳：岩殼、金箍與竄出的熔晶
      kit.loft([R(1.24, 0.034), R(1.243, 0.047), R(1.3, 0.052, 0.054), R(1.35, 0.036, 0.042), R(1.362, 0.014)], 'main', a.upper, { seg: 9, flat: true });
      band(kit, 1.235, 1.252, [0.053, 0.053, 0.053, x(1.24)], 0.004, 'metal', A, 9);
      kit.loft([R(0.9, 0.046), R(0.903, 0.069, 0.072), R(0.96, 0.076, 0.078), R(1.03, 0.066, 0.068), R(1.075, 0.053), R(1.078, 0.034)], 'main', F, { seg: 8, flat: true });
      for (const y of [0.905, 1.045]) band(kit, y, y + 0.02, [y < 1 ? 0.08 : 0.067, y < 1 ? 0.082 : 0.069, y < 1 ? 0.082 : 0.069, x(y)], 0.005, 'metal', F, 8);
      for (const [y, b, r, l] of [[1.0, 0.1, 0.026, 0.15], [0.95, -0.7, 0.022, 0.11], [0.95, 0.85, 0.022, 0.11], [1.04, -0.3, 0.02, 0.12]]) crystal(kit, [x(y) + Math.cos(b) * 0.06, y, Math.sin(b) * 0.06], [Math.cos(b) * 0.72, 0.62, Math.sin(b) * 0.72].map((v) => v / 1.0), r, l, F);
      kit.strand([[x(1.02) - 0.0, 1.02, 0.076], [x(0.98) + 0.012, 0.98, 0.085], [x(0.93) - 0.01, 0.93, 0.082]], 0.009, 0.006, [0, 0, 1], 'glow', F, { steps: 4, seg: 4 });
      hand(kit, a, { palm: 'main', tips: 'main', size: 1.38 });
      for (const [dy, dz] of [[0, 0.03], [0, -0.012], [-0.02, 0.01]]) crystal(kit, [x(0.86) + 0.034, 0.845 + dy, dz], [0.8, 0.1, dz * 8], 0.017, 0.055, H);
    } else {
      bareShoulder(kit, a, { r: 0.041 });
      band(kit, 1.17, 1.2, [0.0365, 0.0375, 0.0375, x(1.185)], 0.005, 'accent', A, 11);
      kit.loft([R(0.9, 0.027), R(0.902, 0.038), R(1.0, 0.037), R(1.002, 0.027)], 'boots', F, { seg: 11 });
      for (const y of [0.915, 0.975]) band(kit, y, y + 0.012, [0.042, 0.042, 0.042, x(y)], 0.0035, 'metal', F, 11);
      hand(kit, a, { palm: 'boots', tips: 'skin', size: 1.06 });
    }
    const l = legFrame(side, s, { bulk: 1.04 });
    trouser(kit, l, 'legs', { flare: 0.01, bottom: 0.33 });
    boot(kit, l, { top: 0.36, cuff: 'accent', heel: false, thick: 0.012, foot: 1.14 });
    // 厚護膝與綁帶
    plate(kit, [[l.x(0.42), 0.415, 0.068], [l.x(0.48), 0.48, 0.084], [l.x(0.55), 0.55, 0.08]], 0.046, [0, 0, 1], 'main', l.S, { thick: 0.018, steps: 4, profile: (t) => 0.72 + 0.4 * Math.sin(t * Math.PI) });
    kit.rock([l.x(0.48), 0.482, 0.102], [0.016, 0.018, 0.008], giant ? 'glow' : 'metal', l.S, { seg: 6 });
    for (const y of [0.44, 0.52]) band(kit, y, y + 0.014, [0.064, 0.068, 0.066, l.x(y)], 0.003, 'boots', l.S, 12);
    if (!giant) band(kit, 0.66, 0.684, [0.077, 0.081, 0.081, l.x(0.67)], 0.005, 'boots', l.T, 12);
    for (const y of [0.16, 0.25]) band(kit, y, y + 0.02, [0.041 + (y - 0.16) * 0.15, 0.042 + (y - 0.16) * 0.1, 0.05 + (y - 0.16) * 0.2, l.x(y), -0.004], 0.005, 'metal', l.S, 11);
  }
}

/** 碎晶斧鎬：前方寬斧刃、後方長鎬尖，接合處嵌著熔晶 */
function axe(kit) {
  bar(kit, [[0, 0, -0.29], [0, 0, 0.4], [0, 0, 1.07]], 0.017, 'boots', 'root');
  for (let i = 0; i < 5; i++) bar(kit, [[0, 0, -0.09 + i * 0.042], [0, 0, -0.075 + i * 0.042], [0, 0, -0.06 + i * 0.042]], 0.02, i % 2 ? 'accent' : 'inner', 'root', { steps: 2 });
  for (const z of [-0.28, 0.72, 0.82, 1.05]) bar(kit, [[0, 0, z - 0.018], [0, 0, z], [0, 0, z + 0.018]], 0.0245, 'metal', 'root', { steps: 2 });
  kit.rock([0, 0, 0.94], [0.036, 0.055, 0.075], 'main', 'root', { seg: 6 });
  // 斧刃（-Y）
  const rows = [[0.03, 0.06, 0.022], [0.12, 0.085, 0.019], [0.2, 0.155, 0.011], [0.255, 0.2, 0.0015]];
  kit.grid(rows.map(([y, h, d]) => [[0, -y, 0.95 + h * 0.75], [d, -y, 0.95 + h * 0.3], [d, -y, 0.95 - h * 0.6], [0, -y * 0.96, 0.95 - h * 1.15], [-d, -y, 0.95 - h * 0.6], [-d, -y, 0.95 + h * 0.3]]), (t) => (t > 0.67 ? 'light' : 'metal'), 'root', { flat: true });
  // 鎬尖（+Y），微微下彎
  kit.strand([[0, 0.03, 0.97], [0, 0.12, 0.975], [0, 0.22, 0.94], [0, 0.3, 0.87]], 0.03, 0.022, [1, 0, 0], 'metal', 'root', { profile: (t) => 1.1 - t * 1.07, steps: 7, seg: 6, flat: true });
  for (const [y, z, d, r, l] of [[-0.02, 1.02, [0, -0.25, 0.95], 0.024, 0.17], [0.03, 1.0, [0.3, 0.45, 0.83], 0.018, 0.12], [0.02, 1.0, [-0.35, 0.3, 0.86], 0.017, 0.11]]) crystal(kit, [0, y, z], d, r, l, 'root');
}

export const RIKA = Object.freeze({
  shoulder: SHOULDER, scale: 1.03,
  bones: BRAID.map((q, i) => [`braid${i + 1}`, i ? `braid${i}` : 'head', q]),
  flow: [{ bones: ['braid1', 'braid2', 'braid3', 'braid4'], gain: 0.5, offset: 0.9, avoid: 'back' }],
  weapons: { right: axe }, hair,
  body: (kit) => { neck(kit, 0.036); clothes(kit); limbs(kit); },
});
