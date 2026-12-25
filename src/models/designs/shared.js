import { HEAD, lock } from '../kit/hair.js';
import { bar } from '../kit/wear.js';

/** 鬍鬚。style：stubble 短鬚 | full 絡腮鬍 | long 長鬚 | goatee 山羊鬍 | braid 編鬚 */
export const beard = (style = 'full') => (kit) => {
  const jaw = (az, y, r) => { const a = (az * Math.PI) / 180; return [Math.sin(a) * r, y, HEAD[2] + Math.cos(a) * r * 0.98]; };
  const long = { stubble: 0.012, full: 0.045, long: 0.17, goatee: 0.07, braid: 0.13 }[style];
  const span = style === 'goatee' || style === 'braid' ? 16 : 62;
  const narrow = span < 20;
  const n = narrow ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const az = -span + (i / (n - 1)) * span * 2;
    const k = Math.cos((az * Math.PI) / 180);
    // 細長的鬍鬚往中央收尖，外側較短，尾端才不會切成一條直線
    const reach = narrow ? long * (1 - Math.abs(i - 2) * 0.26) : long * k;
    const tip = narrow ? 0.1 : 0.42;
    const top = 1.468 + (1 - k) * 0.05;
    lock(kit, [jaw(az, top, 0.094 + (1 - k) * 0.012), jaw(az, top - 0.036, 0.103), jaw(az * 0.72, 1.418 - reach * 0.5, 0.1 + long * 0.12), jaw(az * tip, 1.408 - reach, 0.096 + long * 0.1)], narrow ? 0.0135 : 0.019, { color: i % 2 ? 'hairDark' : 'hair', steps: 4, thick: 0.55 });
  }
  if (style === 'braid') for (const y of [1.36, 1.31]) bar(kit, [[0, y - 0.008, 0.112], [0, y, 0.113], [0, y + 0.008, 0.112]], 0.016, 'metal', 'head', { steps: 2, seg: 6 });
  if (style !== 'goatee' && style !== 'stubble') for (const s of [1, -1]) lock(kit, [[0.004 * s, 1.492, 0.125], [0.022 * s, 1.487, 0.124], [0.042 * s, 1.47, 0.115]], 0.0085, { steps: 3, thick: 0.6 });
};
/** 單邊眼罩 */
export const eyepatch = (s = -1, color = 'inner') => (kit) => {
  kit.strand([[0.02 * s, 1.558, 0.128], [0.045 * s, 1.553, 0.124], [0.07 * s, 1.55, 0.111]], 0.026, 0.004, [0.35 * s, 0, 1], color, 'head', { profile: (t) => 0.75 + Math.sin(t * Math.PI) * 0.4, steps: 4, seg: 5 });
  kit.strand([[-0.06 * s, 1.63, 0.107], [0.02 * s, 1.59, 0.13], [0.09 * s, 1.545, 0.1], [0.125 * s, 1.52, 0.02]], 0.005, 0.003, [0, 0.2, 1], color, 'head', { profile: () => 1, steps: 8, seg: 4 });
};
/** 橫過臉的疤或油彩 */
export const paint = (points, color = 'trim', w = 0.006) => (kit) => kit.strand(points, w, 0.0025, [0, 0, 1], color, 'head', { profile: (t) => 0.4 + Math.sin(t * Math.PI), steps: 5, seg: 4 });
