import { chain, even } from './MeshKit.js';
import { bang, fringe, lock, onHead, scalp } from './hair.js';
import { bar, hairRing } from './wear.js';

const RAD = Math.PI / 180;
const blunt = (t) => 0.92 + 0.12 * Math.sin(t * Math.PI) - Math.max(0, t - 0.97) * 12;
const flowing = (t) => (0.5 + 0.75 * Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.74)) * (1 - t ** 4) + 0.02;
const wavy = (t) => (0.72 + 0.34 * Math.sin(t * Math.PI * 4.4)) * (1 - t ** 5) * (0.75 + 0.5 * Math.sin(t * Math.PI)) + 0.02;
const spike = (t) => (0.95 + 0.25 * Math.sin(t * Math.PI)) * (1 - t ** 1.7) + 0.012;
const PROFILES = { flowing, wavy, blunt, spike };
const down = (az, r, y) => [Math.sin(az * RAD) * r, y, Math.cos(az * RAD) * r - 0.006];

/** 瀏海：[髮根方位, [髮尖方位, 停止仰角, 寬, 高度]…] */
const FRINGES = {
  part: [[0, [[17, 20, 0.024, 0.02], [33, 10, 0.026, 0.01], [-17, 20, 0.024, 0.02], [-33, 10, 0.026, 0.01]]]],
  left: [[28, [[14, 21, 0.022, 0], [0, 15, 0.025, 0.034], [-14, 19, 0.022, 0.012], [-28, 12, 0.025, 0.04], [-42, 8, 0.024, 0.016]]], [32, [[44, 10, 0.025, 0.02]]]],
  right: [[-28, [[-14, 21, 0.022, 0], [0, 15, 0.025, 0.034], [14, 19, 0.022, 0.012], [28, 12, 0.025, 0.04], [42, 8, 0.024, 0.016]]], [-32, [[-44, 10, 0.025, 0.02]]]],
  choppy: [[4, [[34, 12, 0.02, 0.01], [21, 20, 0.021, 0.036], [8, 13, 0.021, 0.008], [-6, 22, 0.022, 0.04], [-19, 14, 0.021, 0.012], [-33, 9, 0.022, 0.03]]]],
  veil: [[30, [[6, 18, 0.024, 0.01], [-10, 4, 0.029, 0.03], [-24, -10, 0.03, 0.02], [-38, -20, 0.028, 0.034]]], [34, [[46, 6, 0.026, 0.02]]]],
  veilL: [[-30, [[-6, 18, 0.024, 0.01], [10, 4, 0.029, 0.03], [24, -10, 0.03, 0.02], [38, -20, 0.028, 0.034]]], [-34, [[-46, 6, 0.026, 0.02]]]],
  short: [[8, [[30, 26, 0.022, 0.02], [14, 30, 0.021, 0.04], [-2, 27, 0.022, 0.02], [-18, 31, 0.022, 0.044], [-32, 25, 0.022, 0.02]]]],
  lone: [[-10, [[8, 10, 0.02, 0.02], [-20, 22, 0.018, 0.01]]]],
};
function fringes(kit, name) {
  if (name === 'blunt') {
    [34, 20.5, 7, -7, -20.5, -34].forEach((az, k) => lock(kit, [onHead(az * 0.5, 80, 1.07), onHead(az * 0.85, 56, 1.18), onHead(az, 34, 1.19), onHead(az, 16, 1.13)], 0.022, { profile: blunt, steps: 6, color: k % 2 ? 'hairDark' : 'hair' }));
  } else if (name === 'up') {
    [-40, -20, 0, 20, 40].forEach((az, k) => lock(kit, [onHead(az, 44, 1.05), onHead(az * 0.95, 60, 1.2), onHead(az * 0.85, 84, 1.2), onHead(180 - az, 56, 1.17)], 0.034, { profile: flowing, steps: 7, color: k % 2 ? 'hairDark' : 'hair' }));
  } else if (name === 'crest') {
    [-26, -9, 9, 26].forEach((az, k) => lock(kit, [onHead(az, 44, 1.05), onHead(az * 0.9, 56, 1.24), onHead(az * 0.6, 76, 1.42 - (k % 3) * 0.05)], 0.032, { profile: spike, steps: 5, thick: 0.5, color: k % 2 ? 'hairDark' : 'hair' }));
  } else for (const [root, list] of FRINGES[name] ?? []) list.forEach(([tip, el, w, height], k) => fringe(kit, root, tip, el, w, { height, sweep: root > tip ? 5 : -5, color: k % 4 === 3 ? 'hairDark' : 'hair' }));
}

/** 鬢髮。end 為髮尾高度；低於 1.36 的長鬢會垂在胸前 */
function sidelock(kit, s, end, shape = 'flowing') {
  if (!end) return;
  const profile = PROFILES[shape];
  if (end > 1.36) {
    lock(kit, [onHead(48 * s, 72, 1.07), onHead(60 * s, 36, 1.16), onHead(62 * s, -8, 1.16), [0.108 * s, 1.42, 0.074], [0.1 * s, end, 0.078]], 0.029, { profile, steps: 8 });
  } else {
    const side = s > 0 ? 'L' : 'R';
    lock(kit, [onHead(48 * s, 72, 1.07), onHead(62 * s, 34, 1.16), onHead(64 * s, -10, 1.17), [0.116 * s, 1.4, 0.088], [0.1 * s, Math.max(end, 1.27), 0.118], [0.112 * s, end, 0.118]], 0.03, { profile, steps: 11, bind: chain([['head', 1.55], [`front${side}1`, 1.4], [`front${side}2`, 1.24]]) });
  }
  lock(kit, [onHead(62 * s, 70, 1.07), onHead(78 * s, 32, 1.16), onHead(80 * s, -12, 1.16), [0.12 * s, 1.415, 0.03]], 0.031, { profile, steps: 7, color: 'hairDark' });
}

/** 後腦底層：任何髮型都先鋪滿，避免露出頭皮 */
const under = (kit, low = -30) => hairRing(kit, { from: 84, count: 8, step: 27.5, els: [70, 16, low], r: [1.07, 1.15, 1.12], width: 0.046, flip: 1, steps: 5 });

/** 頭頂：由前額越過頭頂往後收到 to，補滿綁髮時的空隙 */
const crown = (kit, to) => [-32, -11, 11, 32].forEach((az, i) => lock(kit, [onHead(az, 54, 1.06), onHead(az, 78, 1.18), onHead(180 - az, 62, 1.19), onHead(180 - az, 28, 1.17), to], 0.042, { steps: 7, color: i % 2 ? 'hairDark' : 'hair', profile: even }));

const BACKS = {
  /** 短髮：spread 為外翹程度，rise 為髮尾高度 */
  crop: (kit, { spread = 0.17, rise = 1.45, shape = 'spike', n = 9, lift = 0, nape = Math.min(1.42, rise - 0.03) }) => {
    const profile = PROFILES[shape];
    hairRing(kit, { from: 76, count: n, step: 208 / (n - 1), els: [78, 38, -2], r: [1.1, 1.2 + lift, 1.19 + lift], width: 0.046, profile, steps: 7, end: (az, i) => down(az, spread + (i % 2) * 0.014, rise - (i % 2) * 0.016) });
    hairRing(kit, { from: 90, count: 7, step: 30, els: [6, -20, -38], r: [1.13, 1.14, 1.04], width: 0.036, flip: 1, profile, steps: 5, end: (az) => down(az, 0.105, nape) });
  },
  /** 刺蝟頭：一根根往後上方豎起 */
  spikes: (kit, { size = 1.85, tilt = 0, n = 15 }) => {
    under(kit);
    for (let i = 0; i < n; i++) {
      const row = i % 3;
      const az = 95 + ((i * 137.5) % 170);
      const el = [66, 36, 8][row] + tilt;
      lock(kit, [onHead(az, el, 1.02), onHead(az, el + 5, 1.28), onHead(az, el + 3 + tilt * 0.6, size - row * 0.08)], 0.041, { profile: spike, thick: 0.55, steps: 5, color: i % 2 ? 'hairDark' : 'hair' });
    }
    for (const s of [1, -1]) lock(kit, [onHead(60 * s, 50, 1.06), onHead(74 * s, 46, 1.27), onHead(88 * s, 44, size - 0.12)], 0.04, { profile: spike, thick: 0.5, steps: 5 });
  },
  /** 往後梳齊 */
  slick: (kit, { end = 1.4, flick = 0 }) => {
    under(kit);
    for (let i = 0; i < 9; i++) { const az = 62 + i * 29.5; lock(kit, [onHead(az, 52, 1.06), onHead(az, 40, 1.17), onHead(180 + (az - 180) * 0.7, 6, 1.18), down(180 + (az - 180) * 0.45, 0.13 + flick, end)], 0.04, { profile: flowing, steps: 7, color: i % 2 ? 'hairDark' : 'hair' }); }
  },
  /** 鮑伯頭：out > 0 外翹、< 0 內扣 */
  bob: (kit, { end = 1.38, out = -0.01, shape = 'flowing', slope = 0 }) => {
    const profile = PROFILES[shape];
    under(kit, -44);
    hairRing(kit, { from: 72, count: 10, step: 24, els: [78, 36, -10], r: [1.1, 1.22, 1.23], width: 0.043, profile, steps: 8, end: (az, i) => down(az, 0.142 + out, end + slope * Math.cos(az * RAD) + (i % 2) * 0.01) });
  },
  /** 直長髮或波浪長髮：以三節骨鏈擺動 */
  long: (kit, { end = 0.92, shape = 'flowing', spread = 0.1, fan = 1.08, z = 0 }) => {
    const profile = PROFILES[shape];
    hairRing(kit, { from: 80, count: 9, step: 25, els: [80, 42, 4], r: [1.09, 1.2, 1.21], width: 0.043, profile: even, steps: 5 });
    const bind = chain([['head', 1.52], ['mane1', 1.42], ['mane2', 1.22], ['mane3', 1.02]]);
    for (const [n, dz, w, flip, dy] of [[5, 0.012, 0.045, 1, -0.03], [6, -0.012, 0.037, 0, 0]]) for (let i = 0; i < n; i++) {
      const x = -spread + (i / (n - 1)) * spread * 2;
      const back = -0.152 + Math.abs(x) * 0.34 + dz - z;
      const tip = end + dy + (shape === 'blunt' ? 0 : ((i * 7) % 5) * 0.012);
      lock(kit, [[x * 0.72, 1.64, -0.085], [x, 1.52, back], [x * 1.05, 1.32, back - 0.016], [x * fan, 1.32 + (tip - 1.32) * 0.55, back - 0.024], [x * fan * 1.05, tip, back - 0.02]], w, { color: (i + flip) % 2 ? 'hairDark' : 'hair', bind, thick: 0.28, steps: 10, out: [x * 1.4, 0, -1], profile });
    }
  },
  /** 馬尾：at 為綁起的 [y, z]，x 為左右偏移 */
  pony: (kit, { at = [1.665, -0.13], end = 0.95, x = 0, width = 0.05, shape = 'flowing', n = 5, tie = 'metal', arch = 0.05, sway = 0 }) => {
    const [y, z] = at;
    for (let i = 0; i < 10; i++) { const az = 68 + i * 25; lock(kit, [onHead(az, -30, 1.07), onHead(az, 4, 1.16), onHead(az, y > 1.6 ? 44 : 14, 1.17), [x, y, z + 0.015]], 0.041, { steps: 6, color: i % 2 ? 'hairDark' : 'hair' }); }
    for (const s of [1, -1]) lock(kit, [onHead(28 * s, 58, 1.07), onHead(56 * s, 58, 1.18), onHead(104 * s, y > 1.6 ? 56 : 30, 1.17), [x, y, z + 0.015]], 0.042, { steps: 6 });
    if (y < 1.64) crown(kit, [x, y, z + 0.015]);
    bar(kit, [[x, y - 0.005, z + 0.02], [x, y, z - 0.005], [x, y + 0.004, z - 0.028]], 0.029, tie, 'head', { out: [0, 1, 0], steps: 2 });
    const bind = chain([['head', y + 0.05], ['mane1', y - 0.06], ['mane2', y - 0.24], ['mane3', y - 0.46]]);
    for (let i = 0; i < n; i++) {
      const a = i ? ((i - 1) / (n - 1)) * Math.PI * 2 : 0;
      const [dx, dz] = i ? [Math.sin(a) * width * 0.75, Math.cos(a) * width * 0.4] : [0, 0];
      const tip = end + (i % 3) * 0.05;
      lock(kit, [[x, y, z - 0.012], [x + dx * 0.8, y + arch * 0.5, z - 0.07 + dz], [x + dx * 1.3 + sway * 0.4, y - (y - tip) * 0.35, z - 0.115 + dz], [x + dx * 1.4 + sway * 0.8, y - (y - tip) * 0.7, z - 0.125 + dz], [x + dx * 0.8 + sway, tip, z - 0.1 + dz]], width * (i ? 0.78 : 1), { color: i % 2 ? 'hairDark' : 'hair', bind, thick: 0.46, steps: 11, out: [dx * 3, 0.3, -1], profile: PROFILES[shape] });
    }
  },
  /** 雙馬尾：at 為 [x, y, z]；braid 改為編髮 */
  twin: (kit, { at = [0.125, 1.63, -0.05], end = 1.05, width = 0.042, shape = 'flowing', flare = 0.08, braid = false, tie = 'metal' }) => {
    const [px, y, z] = at;
    for (let i = 0; i < 12; i++) {
      const az = 60 + i * 22;
      const s = az < 180 ? 1 : -1;
      lock(kit, [onHead(az, az > 150 && az < 210 ? 74 : -30, 1.07), onHead(az, 18, 1.17), onHead(180 - s * 74, y > 1.55 ? 26 : -16, 1.17), [px * s * 0.95, y, z]], 0.04, { steps: 6, color: i % 2 ? 'hairDark' : 'hair' });
    }
    crown(kit, [0, Math.min(y, 1.5), -0.12]);
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R';
      const bind = chain([['head', y + 0.05], [`tress${side}1`, y - 0.08], [`tress${side}2`, y - 0.28]]);
      kit.blob([px * s * 1.04, y, z], [0.022, 0.026, 0.026], tie, 'head', { seg: 8, rows: 4 });
      const path = (t) => [(px * 1.08 + flare * Math.sin(t * 2.3)) * s, y + 0.03 * Math.sin(t * Math.PI) - (y - end) * t, z - 0.05 * Math.sin(t * Math.PI * 0.8)];
      if (braid) braidAlong(kit, path, 9, width, bind);
      else for (let i = 0; i < 3; i++) lock(kit, [0, 0.2, 0.45, 0.72, 1].map((t) => { const q = path(t); return [q[0] + (i - 1) * 0.016 * Math.sin(t * 3) * s, q[1] + (i === 1 ? 0 : 0.05 * t), q[2] + (i - 1) * 0.018]; }), width * (i === 1 ? 1 : 0.72), { color: i === 1 ? 'hair' : 'hairDark', bind, thick: 0.5, steps: 9, out: [s, 0.2, -0.4], profile: PROFILES[shape] });
    }
  },
  /** 單條辮子；front 為搭在胸前 */
  braid: (kit, { end = 0.95, width = 0.046, side = 0, front = false, tie = 'metal' }) => {
    hairRing(kit, { from: 72, count: 10, step: 24, els: [78, 38, -4], r: [1.09, 1.19, 1.18], width: 0.042, steps: 7, end: () => [side * 0.07, 1.42, front ? -0.06 : -0.13] });
    const name = front ? (side > 0 ? 'frontL' : 'frontR') : 'mane';
    const bind = front ? chain([['chest', 1.44], [`${name}1`, 1.4], [`${name}2`, 1.24]]) : chain([['head', 1.5], ['mane1', 1.42], ['mane2', 1.22], ['mane3', 1.02]]);
    const path = front ? (t) => [side * (0.09 + 0.035 * Math.sin(t * 3)), 1.42 - (1.42 - end) * t, -0.05 + 0.175 * Math.min(1, t * 2.4)] : (t) => [side * 0.07, 1.42 - (1.42 - end) * t, -0.135 - 0.05 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.6)];
    braidAlong(kit, path, 11, width, bind);
    const q = path(0.96);
    kit.blob(q, [width * 0.72, 0.016, width * 0.72], tie, bind, { seg: 7, rows: 3 });
    lock(kit, [q, [q[0], q[1] - 0.04, q[2]], [q[0], q[1] - 0.095, q[2] + 0.01]], width * 0.75, { bind, thick: 0.6, steps: 4 });
  },
  /** 髮髻：[x, y, z, 半徑]… */
  bun: (kit, { buns = [[0, 1.66, -0.13, 0.062]], pins = true, end = null }) => {
    hairRing(kit, { from: 66, count: 11, step: 22.8, els: [-32, 4, 40], r: [1.07, 1.16, 1.15], width: 0.04, steps: 6, end: () => [0, buns[0][1] - 0.02, buns[0][2] + 0.04] });
    for (const [x, y, z, r] of buns) {
      kit.blob([x, y, z], [r, r * 0.92, r], 'hair', 'head', { seg: 10, rows: 6 });
      for (let k = 0; k < 3; k++) { const a = k * 1.05; lock(kit, [[x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, z + r * 0.3], [x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, z - r * 1.02], [x - Math.cos(a) * r, y - Math.sin(a) * r * 0.9, z + r * 0.2]], r * 0.34, { color: 'hairDark', steps: 6, profile: even, out: [0, 0, -1] }); }
      if (pins) for (const s of [1, -1]) bar(kit, [[x - 0.09 * s, y + 0.05, z - 0.02], [x, y, z], [x + 0.1 * s, y - 0.05 + (s > 0 ? 0.09 : 0), z - 0.01]], 0.0055, 'metal', 'head', { seg: 5 });
    }
    if (end) for (const x of [-0.05, 0, 0.05]) lock(kit, [[x, 1.5, -0.13], [x * 1.1, 1.4, -0.15], [x * 1.2, end, -0.15]], 0.026, { bind: chain([['head', 1.52], ['mane1', 1.42], ['mane2', 1.22]]), steps: 7 });
  },
  /** 狼尾：上短下長 */
  wolf: (kit, { end = 1.2, spread = 0.17 }) => {
    BACKS.crop(kit, { spread, rise: 1.47, n: 9 });
    const bind = chain([['head', 1.5], ['mane1', 1.42], ['mane2', 1.22]]);
    [-0.075, -0.038, 0, 0.038, 0.075].forEach((x, i) => lock(kit, [[x, 1.5, -0.125], [x * 1.15, 1.39, -0.148], [x * 1.3, (1.39 + end) / 2, -0.168], [x * 1.7, end + (i % 2) * 0.035, -0.185]], 0.031, { bind, steps: 7, profile: spike, color: i % 2 ? 'hairDark' : 'hair' }));
  },
  /** 獅鬃：蓬到肩膀的亂髮 */
  mane: (kit, { spread = 0.235, end = 1.3 }) => {
    under(kit);
    hairRing(kit, { from: 70, count: 10, step: 24.4, els: [70, 34, 4], r: [1.1, 1.27, 1.36], width: 0.055, thick: 0.42, profile: spike, steps: 7, end: (az, i) => down(az, spread + (i % 3) * 0.02, end + 0.1 + (i % 2) * 0.03) });
    hairRing(kit, { from: 82, count: 9, step: 24.5, els: [28, -4, -28], r: [1.14, 1.24, 1.24], width: 0.05, flip: 1, thick: 0.4, profile: spike, steps: 6, end: (az, i) => down(az, spread * 0.88, end + (i % 2) * 0.03) });
  },
};
function braidAlong(kit, path, n, width, bind) {
  for (let i = 0; i < n; i++) {
    const [t0, t1] = [i / n, (i + 1.35) / n];
    const [a, b] = [path(t0), path(Math.min(1, t1))];
    const s = i % 2 ? 1 : -1;
    const w = width * (1.08 - (i / n) * 0.4);
    kit.strand([[a[0] - w * 0.4 * s, a[1], a[2]], [(a[0] + b[0]) / 2 + w * 0.35 * s, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 - 0.004], [b[0] - w * 0.1 * s, b[1], b[2]]], w * 0.62, w * 0.55, [0, 0, -1], i % 2 ? 'hairDark' : 'hair', bind, { profile: (t) => Math.sin(Math.min(1, t * 0.9 + 0.12) * Math.PI) + 0.1, steps: 4, seg: 6, across: true });
  }
}

const MANE = [['mane1', 'head', [0, 1.42, -0.145]], ['mane2', 'mane1', [0, 1.22, -0.175]], ['mane3', 'mane2', [0, 1.02, -0.18]]];
/** 依髮型決定需要的骨骼與飄動 */
function rigOf(back, o, sides) {
  const [bones, flow] = [[], []];
  const add = (list, gain, offset, avoid) => { bones.push(...list); flow.push({ bones: list.map(([n]) => n), gain, offset, avoid }); };
  if (['long', 'braid'].includes(back) && !o.front) add(MANE, 0.55, 0.5, 'back');
  if (back === 'pony') { const [y, z] = o.at ?? [1.665, -0.13]; const x = o.x ?? 0; const s = o.sway ?? 0; add([['mane1', 'head', [x, y - 0.06, z - 0.08]], ['mane2', 'mane1', [x + s * 0.4, y - 0.24, z - 0.12]], ['mane3', 'mane2', [x + s * 0.8, y - 0.46, z - 0.12]]], 0.65, 0.4, 'back'); }
  if (back === 'wolf' || (back === 'bun' && o.end)) add(MANE.slice(0, 2), 0.4, 0.6, 'back');
  if (back === 'twin') { const [px, y, z] = o.at ?? [0.125, 1.63, -0.05]; for (const [side, s] of [['L', 1], ['R', -1]]) add([[`tress${side}1`, 'head', [px * 1.2 * s, y - 0.08, z - 0.02]], [`tress${side}2`, `tress${side}1`, [(px * 1.1 + 0.07) * s, y - 0.28, z - 0.05]]], 0.5, s > 0 ? 0.2 : 1.1, 'back'); }
  const fronts = new Set();
  sides.forEach((end, i) => end && end <= 1.36 && fronts.add(i ? 'R' : 'L'));
  if (back === 'braid' && o.front) fronts.add((o.side ?? 0) > 0 ? 'L' : 'R');
  for (const side of fronts) { const s = side === 'L' ? 1 : -1; add([[`front${side}1`, 'head', [0.112 * s, 1.4, 0.09]], [`front${side}2`, `front${side}1`, [0.104 * s, 1.24, 0.12]]], 0.3, s, 'front'); }
  return { bones, flow };
}

/**
 * 髮型組合。
 * @param {{fringe?:string|string[], sides?:[number|null, number|null], sideShape?:string, back?:string, scalp?:object, extra?:(kit:object)=>void}} o
 *   其餘欄位交給 back 指定的髮型
 */
export function hairdo({ fringe: front = 'left', sides = [1.41, 1.41], sideShape = 'flowing', back = 'crop', head = {}, extra, ...o }) {
  return {
    ...rigOf(back, o, sides),
    build(kit) {
      scalp(kit, { front: front === 'up' || front === 'crest' ? 42 : 48, low: -34, ...head });
      BACKS[back](kit, o);
      for (const name of [front].flat()) fringes(kit, name);
      sidelock(kit, 1, sides[0], sideShape);
      sidelock(kit, -1, sides[1], sideShape);
      extra?.(kit);
    },
  };
}
