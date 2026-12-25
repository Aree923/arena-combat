import { chain, even } from './MeshKit.js';
import { onHead } from './hair.js';
import { motif } from './motif.js';
import { bar, feather, hoop } from './wear.js';

const mix = (a, b, t) => a + (b - a) * t;
const outward = (c) => [c[0], (c[1] - 1.555) * 0.6, c[2]];

/** 頭飾。回傳 (kit) => void，供髮型的 extra 使用 */
export const pin = (kind, { az = -66, el = 30, r = 1.25, size = 0.034, color = 'metal', core = 'glow' } = {}) => (kit) => motif(kit, kind, onHead(az, el, r), size, { color, core, bind: 'head', face: Math.abs(az) < 40 ? 'front' : Math.abs(az) > 140 ? 'back' : az > 0 ? 'left' : 'right' });
/** 額飾或頭冠；spikes 為豎起的尖飾 */
export const circlet = ({ color = 'metal', core = 'glow', el = 32, spikes = 0, height = 0.05, kind = null, full = false, wide = 0.006 } = {}) => (kit) => {
  const span = full ? 180 : 96;
  kit.strand(Array.from({ length: 15 }, (_, i) => { const az = -span + (i / 14) * span * 2; return onHead(az, el + (1 - Math.cos((az * Math.PI) / 180)) * -4, 1.235); }), wide, wide, outward, color, 'head', { profile: even, steps: 14, seg: 5 });
  for (let i = 0; i < spikes; i++) { const az = (i - (spikes - 1) / 2) * 24; const h = height * (1 - Math.abs(i - (spikes - 1) / 2) * 0.24); const c = onHead(az, el, 1.24); kit.strand([c, [c[0] * 1.04, c[1] + h * 0.6, c[2] * 1.02], [c[0] * 1.1, c[1] + h, c[2] * 0.98]], 0.012, 0.008, [c[0], 0, c[2]], i % 2 ? core : color, 'head', { profile: (t) => 1.05 - t, steps: 3, seg: 4, flat: true }); }
  if (kind) motif(kit, kind, onHead(0, el, 1.27), 0.024, { color, core, bind: 'head' });
};
/** 頭巾帶，後方打結垂下 */
export const headband = ({ color = 'trim', tails = 0.22, el = 30 } = {}) => (kit) => {
  kit.strand(Array.from({ length: 19 }, (_, i) => onHead(-180 + i * 20, el - Math.abs(-180 + i * 20) * 0.1, 1.24)), 0.017, 0.005, outward, color, 'head', { profile: even, steps: 18, seg: 5, caps: false });
  if (tails) for (const s of [1, -1]) kit.strand([[0.008 * s, 1.6, -0.148], [0.03 * s, 1.55 - tails * 0.3, -0.19], [0.05 * s, 1.58 - tails, -0.185]], 0.018, 0.004, [0, 0, -1], color, 'head', { profile: (t) => 0.7 + 0.5 * t, steps: 5, seg: 5 });
};
/** 護目鏡：戴在額上 */
export const goggles = ({ color = 'boots', rim = 'metal', lens = 'glow', el = 42 } = {}) => (kit) => {
  headband({ color, tails: 0, el: el - 8 })(kit);
  for (const s of [1, -1]) { const c = onHead(21 * s, el, 1.3); hoop(kit, c, 0.028, 0.0075, rim, 'head', { seg: 14 }); kit.blob([c[0], c[1], c[2] - 0.002], [0.025, 0.025, 0.01], lens, 'head', { seg: 9, rows: 4 }); }
};
/** 耳罩式通訊器；antenna 為天線長 */
export const headset = ({ color = 'main', core = 'glow', antenna = 0, band = true, sides = [1, -1], size = 1 } = {}) => (kit) => {
  if (band) kit.strand(Array.from({ length: 9 }, (_, i) => onHead(i < 4 ? -90 : i > 4 ? 90 : 0, 90 - Math.abs(i - 4) * 21, 1.27)), 0.013, 0.007, outward, color, 'head', { profile: even, steps: 8, seg: 5 });
  for (const s of sides) { const c = onHead(88 * s, 0, 1.22); kit.rock(c, [0.017, 0.036 * size, 0.034 * size], color, 'head', { seg: 8, turn: 0 }); kit.blob([c[0] + 0.015 * s, c[1], c[2]], [0.006, 0.02 * size, 0.02 * size], core, 'head', { seg: 8, rows: 3 }); if (antenna) kit.strand([[c[0], c[1] + 0.02, c[2] - 0.01], [c[0] + 0.012 * s, c[1] + antenna * 0.55, c[2] - antenna * 0.3], [c[0] + 0.02 * s, c[1] + antenna, c[2] - antenna * 0.62]], 0.017, 0.008, [s, 0, 0.2], color, 'head', { profile: (t) => 1.1 - t * 0.85, steps: 4, seg: 5, flat: true }); }
};
/** 角：curl 往前彎或往後彎 */
export const horns = ({ color = 'metal', length = 0.16, az = 46, el = 46, back = 0.6, thick = 0.02, out = 0.5 } = {}) => (kit) => {
  for (const s of [1, -1]) { const c = onHead(az * s, el, 1.16); kit.strand([c, [c[0] + length * out * 0.6 * s, c[1] + length * 0.35, c[2] - length * back * 0.3], [c[0] + length * out * s, c[1] + length * 0.75, c[2] - length * back * 0.75], [c[0] + length * out * 0.9 * s, c[1] + length * 1.12, c[2] - length * back]], thick, thick, [s, 0, 0], color, 'head', { profile: (t) => 1.1 - t * 1.05, steps: 6, seg: 6, flat: true }); }
};
/** 耳側的翼、鰭或羽：n 片往後張開 */
export const earwings = ({ kind = 'feather', n = 3, length = 0.14, color = 'light', alt = 'accent', sides = [1, -1], rise = 0.7, az = 84 } = {}) => (kit) => {
  for (const s of sides) for (let i = 0; i < n; i++) {
    const c = onHead(az * s, 12 - i * 9, 1.2);
    const l = length * (1 - i * 0.17);
    const to = [c[0] + l * 0.45 * s, c[1] + l * (rise - i * 0.42), c[2] - l * 0.82];
    const mid = [mix(c[0], to[0], 0.5) + 0.012 * s, mix(c[1], to[1], 0.45) + 0.01, mix(c[2], to[2], 0.5)];
    if (kind === 'feather') feather(kit, [c, mid, to], 0.022, [s, 0, 0.3], i % 2 ? alt : color, 'head', { steps: 5 });
    else kit.strand([c, mid, to], 0.022, 0.007, [s, 0, 0.3], i % 2 ? alt : color, 'head', { profile: (t) => 1.1 - t * 1.02, steps: 4, seg: 5, flat: true });
  }
};
/** 帽子。kind：fedora 紳士帽 | beret 貝雷帽 | cap 軍帽 | tricorn 船長帽 | wide 寬簷帽 */
export const hat = (kind, { color = 'main', band: ribbon = 'trim', emblem = null, tilt = 0 } = {}) => (kit) => {
  const top = 1.655;
  const disc = (rows, col, seg = 20) => kit.grid(rows.map(([r, y, k = 1, dz = 0]) => Array.from({ length: seg }, (_, j) => { const a = (j / seg) * Math.PI * 2; return [Math.sin(a) * r, y + Math.sin(a) * tilt, Math.cos(a) * r * k - 0.004 + dz]; })), col, 'head');
  if (kind === 'fedora') { disc([[0.132, top - 0.005, 1.08], [0.235, top - 0.018, 1.06], [0.238, top - 0.01, 1.06], [0.14, top + 0.012, 1.08]], color); disc([[0.142, top, 1.08], [0.136, top + 0.045, 1.08], [0.122, top + 0.095, 1.06], [0.07, top + 0.088, 1], [0.01, top + 0.07, 1]], color); disc([[0.137, top + 0.004, 1.08], [0.146, top + 0.006, 1.08], [0.142, top + 0.034, 1.08], [0.13, top + 0.036, 1.08]], ribbon); }
  if (kind === 'wide') { disc([[0.13, top, 1.06], [0.3, top - 0.05, 1.04], [0.303, top - 0.04, 1.04], [0.14, top + 0.014, 1.06]], color, 24); disc([[0.142, top, 1.06], [0.13, top + 0.06, 1.05], [0.1, top + 0.1, 1], [0.01, top + 0.112, 1]], color); disc([[0.137, top + 0.004, 1.06], [0.146, top + 0.006, 1.06], [0.14, top + 0.03, 1.06], [0.128, top + 0.032, 1.06]], ribbon); }
  if (kind === 'beret') { disc([[0.125, top - 0.01, 1.05], [0.142, top - 0.004, 1.05], [0.19, top + 0.022, 1.04, -0.012], [0.18, top + 0.055, 1.02, -0.016], [0.1, top + 0.078, 1, -0.02], [0.01, top + 0.082, 1, -0.022]], color); disc([[0.132, top - 0.018, 1.05], [0.145, top - 0.014, 1.05], [0.145, top + 0.006, 1.05], [0.132, top + 0.008, 1.05]], ribbon); }
  if (kind === 'cap') { disc([[0.13, top - 0.012, 1.06], [0.144, top - 0.006, 1.06], [0.146, top + 0.03, 1.06], [0.182, top + 0.066, 1.02], [0.17, top + 0.088, 1.02], [0.01, top + 0.094, 1]], color); disc([[0.134, top - 0.01, 1.06], [0.149, top - 0.008, 1.06], [0.149, top + 0.022, 1.06], [0.134, top + 0.024, 1.06]], ribbon); kit.strand([[-0.11, top - 0.012, 0.1], [0, top - 0.03, 0.2], [0.11, top - 0.012, 0.1]], 0.036, 0.006, [0, 1, 0.25], 'boots', 'head', { profile: (t) => 0.4 + Math.sin(t * Math.PI) * 0.7, steps: 8, seg: 5 }); }
  if (kind === 'tricorn') { const wing = (a) => 0.2 + 0.05 * Math.cos(a * 3); const ring = (k, y, lift) => Array.from({ length: 24 }, (_, j) => { const a = (j / 24) * Math.PI * 2; const r = mix(0.138, wing(a), k); return [Math.sin(a) * r, y + lift * (1 - Math.cos(a * 3)) * 0.5, Math.cos(a) * r - 0.004]; }); kit.grid([ring(0, top - 0.004, 0), ring(0.6, top - 0.012, 0.05), ring(1, top, 0.1), ring(1, top + 0.012, 0.1), ring(0, top + 0.012, 0)], color, 'head'); disc([[0.142, top, 1.06], [0.13, top + 0.06, 1.05], [0.09, top + 0.09, 1], [0.01, top + 0.096, 1]], color); kit.grid([ring(0.97, top - 0.002, 0.101), ring(1.05, top + 0.004, 0.104), ring(0.97, top + 0.016, 0.104)], ribbon, 'head', { caps: false }); }
  if (emblem) motif(kit, emblem, [0, top + (kind === 'cap' ? 0.03 : 0.022), kind === 'beret' ? 0.15 : 0.158], 0.026, { bind: 'head' });
};
/** 兜帽（戴上）；peak 為後方尖角 */
export const hood = ({ color = 'main', trim = 'trim', peak = 0.8 } = {}) => (kit) => {
  const rim = (az) => { const c = Math.cos((az * Math.PI) / 180); return c > 0.2 ? -34 + ((c - 0.2) / 0.8) ** 0.75 * 88 : -36; };
  const ring = (k, r, dz = 0) => Array.from({ length: 20 }, (_, j) => { const az = (j / 20) * 360; const el = 86 + (rim(az) - 86) * k; const q = onHead(az, el, r + 0.1 * Math.max(0, -Math.cos((az * Math.PI) / 180)) * k); return [q[0], q[1] + dz * 0.2, q[2] - dz]; });
  kit.grid([ring(0, 1.27, 0.09 * peak), ring(0.14, 1.3, 0.05 * peak), ring(0.34, 1.29, 0.02), ring(0.56, 1.27), ring(0.78, 1.25), ring(1, 1.23), ring(1.015, 1.15)], color, 'head');
  kit.strand(Array.from({ length: 13 }, (_, i) => { const az = -78 + i * 13; return onHead(az, rim(az), 1.235); }), 0.012, 0.012, outward, trim, 'head', { profile: (t) => 0.7 + Math.sin(t * Math.PI) * 0.4, steps: 12, seg: 5 });
  if (peak > 0.3) kit.strand([[0, 1.7, -0.03], [0, 1.715, -0.13], [0, 1.68, -0.19 * peak - 0.03], [0, 1.6, -0.24 * peak - 0.04]], 0.086, 0.074, [0, 1, 0], color, 'head', { profile: (t) => 1.08 - t * 1.05, steps: 7, seg: 8 });
};
/** 垂在耳邊的耳墜 */
export const earrings = (kind = 'drop', { size = 0.02, color = 'metal', length = 0.05 } = {}) => (kit) => {
  for (const s of [1, -1]) { const c = onHead(86 * s, -20, 1.14); bar(kit, [c, [c[0], c[1] - length * 0.5, c[2]], [c[0], c[1] - length, c[2]]], 0.0028, color, 'head', { seg: 4, steps: 2 }); motif(kit, kind, [c[0], c[1] - length - size, c[2]], size, { color, bind: 'head', face: 'front' }); }
};
export const several = (...parts) => (kit) => parts.forEach((p) => p(kit));
export { bar, chain };
