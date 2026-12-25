import { taper } from './MeshKit.js';

export const HEAD = Object.freeze([0, 1.555, 0.012]);
const RAD = Math.PI / 180;

/** 頭部表面的點。az 0＝正前、90＝左側；el 90＝頭頂；r 為相對頭型的倍率 */
export function onHead(az, el, r) {
  const [a, e] = [az * RAD, el * RAD];
  const y = Math.sin(e);
  return [HEAD[0] + Math.sin(a) * Math.cos(e) * 0.122 * r, HEAD[1] + y * (y > 0 ? 0.133 : 0.146) * r, HEAD[2] + Math.cos(a) * Math.cos(e) * 0.124 * r];
}
const outward = (c) => [c[0], (c[1] - 1.56) * 0.5, c[2]];

/** 瀏海輪廓：髮尖收得較晚 */
export const bang = (t) => (0.55 + 0.8 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.62)) * (1 - t ** 2.6) + 0.012;

/** 頭皮層：避免髮束之間露出頭部。front 為前額髮際線的仰角 */
export function scalp(kit, { front = 46, low = -28, r = 1.05, color = 'hairDark' } = {}) {
  const rings = [];
  for (let i = 0; i < 9; i++) {
    const e = 88 - i * 14.5;
    rings.push(Array.from({ length: 18 }, (_, j) => { const az = j * 20; return onHead(az, Math.max(e, low + Math.max(0, Math.cos(az * RAD)) * (front - low)), r); }));
  }
  kit.grid(rings, color, 'head', { vt: () => 0.1 });
}

/** 一束頭髮。控制點可用 onHead 或 [x, y, z] 絕對座標混用 */
export function lock(kit, points, width, { color = 'hair', thick = 0.36, bind = 'head', profile = taper, steps = 8, seg = 6, out = outward } = {}) {
  kit.strand(points, width, width * thick, out, color, bind, { profile, steps, seg, across: true });
}

/** 由髮根掃到髮尖的瀏海。仰角單調遞減，髮尖停在 el，不會壓住眼睛 */
export function fringe(kit, root, tip, el, width, { height = 0, sweep = 0, steps = 7, color = 'hair' } = {}) {
  const e = (k) => el + (78 - el) * k;
  lock(kit, [onHead(root, 80, 1.07 + height * 0.3), onHead(root + (tip - root) * 0.3, e(0.66), 1.12 + height), onHead(root + (tip - root) * 0.66, e(0.36), 1.14 + height), onHead(tip - sweep * 0.1, e(0.13), 1.135 + height), onHead(tip - sweep, el, 1.1 + height * 0.7)], width, { profile: bang, steps, seg: 6, color });
}
