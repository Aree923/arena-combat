/**
 * 技能符號庫：以 64×64 的向量圖形組成，沒有外部圖檔。
 * 符號只說明「這一招做什麼」，元素的樣子由 shard（火舌、風刃、閃電、水滴、晶石、刃光）帶入，
 * 所以同一個符號在不同元素下輪廓也不同。class：m 主體（亮）、e 元素色、d 挖空（底色）；加 s 為線條。
 */
const TAU = Math.PI * 2;
const n1 = (v) => Math.round(v * 10) / 10;
const pt = (a, r, x = 32, y = 32) => [x + Math.sin(a) * r, y - Math.cos(a) * r];
const poly = (points) => `M${points.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}Z`;
const F = (d, c = 'm') => `<path class="${c}" d="${d}"/>`;
const L = (d, c = 'm', w = 4) => `<path class="${c} s" stroke-width="${w}" d="${d}"/>`;
const O = (x, y, r, c = 'm') => `<circle class="${c}" cx="${n1(x)}" cy="${n1(y)}" r="${r}"/>`;
const R = (x, y, r, c = 'm', w = 3.5) => `<circle class="${c} s" stroke-width="${w}" cx="${x}" cy="${y}" r="${r}"/>`;
const E = (x, y, rx, ry, c = 'e', w = 3.5) => `<ellipse class="${c} s" stroke-width="${w}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const G = (inner, x, y, s = 1, a = 0, sx = 1) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(a)}) scale(${n1(s * sx * 10) / 10} ${n1(s * 10) / 10})">${inner}</g>`;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, n)).join('');
const around = (n, r, fn, from = 0) => range(n, (i) => { const a = from + (i / n) * TAU; const [x, y] = pt(a, r); return fn(x, y, (a * 180) / Math.PI, i); });

/** 六種元素的碎片，中心在原點、尖端朝上，高約 24 */
export const SHARDS = Object.freeze({
  fire: 'M0-13C3-7 9-3 8 4C7 10 3 13 0 13C-5 13-9 9-8 3C-7-1-3 0-3-4C-3-7-1-9 0-13Z',
  wind: 'M-9 9C-10-4-1-13 11-12C3-8 0-1 2 10C-2 5-5 5-9 9Z',
  thunder: 'M4-13L-8 2L-1 2L-4 13L8-3L1-3Z',
  water: 'M0-13C4-6 8-2 8 4.5A8 8 0 0 1-8 4.5C-8-2-4-6 0-13Z',
  earth: 'M0-13L7-5L5 11L-5 11L-7-4Z',
  physical: 'M0-15L4.5 0L0 15L-4.5 0Z',
  ice: 'M0-14L5.5-5L4 9L0 14L-4 9L-5.5-5Z', // 水屬性中以冰戰鬥的角色
});
const shard = (e, x, y, s = 1, a = 0, c = 'e') => G(F(SHARDS[e], c), x, y, s, a);
const burst = (x, y, r, c = 'e', n = 8) => F(poly(Array.from({ length: n * 2 }, (_, i) => pt((i / (n * 2)) * TAU, i % 2 ? r * 0.48 : r, x, y))), c);

/** 站立與衝刺的人形，中心在原點，高約 34 */
const BODY = '<circle cx="0" cy="-13" r="4.6"/><path d="M-6-7L6-7L8 4L4 4L4.6 17L.8 17L0 8L-.8 17L-4.6 17L-4 4L-8 4Z"/>';
const person = (x, y, s = 1, c = 'm', tilt = 0) => `<g class="${c}" transform="translate(${n1(x)} ${n1(y)}) skewX(${-tilt}) scale(${s})">${BODY}</g>`;
const ghost = (x, y, s = 1, tilt = 0) => person(x, y, s, 'e', tilt);

const BLADE = 'M0-22L4.6-14L3.4 8L-3.4 8L-4.6-14Z';
const sword = (x, y, s = 1, a = 0, c = 'm') => G(`${F(BLADE, c)}${F('M-9 8L9 8L9 11.5L-9 11.5Z', c)}${F('M-2 11.5L2 11.5L2 20L-2 20Z', c)}`, x, y, s, a);
const arrow = (x, y, s = 1, a = 0, c = 'm') => G(`${F('M0-22L6.5-11L2-12.5L2 14L-2 14L-2-12.5L-6.5-11Z', c)}${F('M-2 9L-7 15L-7 21L-2 16L2 16L7 21L7 15L2 9Z', c)}`, x, y, s, a);
const axe = (x, y, s = 1, a = 0, c = 'm') => G(`${F('M-1.8-20L1.8-20L1.8 22L-1.8 22Z', c)}${F('M2-18C10-20 16-14 17-6C17-2 15 2 13 4C11-2 7-4 2-4Z', c)}${F('M-2-16C-7-17-10-13-10.5-9.5C-8-7-5-7-2-7Z', c)}`, x, y, s, a);
/** 月牙刃：弧口朝右上 */
const slash = (x, y, s = 1, a = 0, c = 'm') => G(F('M-22 12C-4 14 14 4 21-15C22 10 2 26-22 12Z', c), x, y, s, a);
const moon = (x, y, s = 1, a = 0, c = 'm') => G(F('M6-20A21 21 0 1 0 6 20A17 17 0 1 1 6-20Z', c), x, y, s, a);
const chevron = (x, y, s = 1, a = 0, c = 'm') => G(F('M-13 8L0-6L13 8L13 1L0-13L-13 1Z', c), x, y, s, a);
const cloud = (y = 18, c = 'm') => F(`M14 ${y + 8}A8 8 0 0 1 16 ${y - 7}A11 11 0 0 1 37 ${y - 10}A9.5 9.5 0 0 1 50 ${y - 3}A6 6 0 0 1 49 ${y + 8}Z`, c);
const ground = (y = 53, c = 'm', w = 3.5) => L(`M10 ${y}L54 ${y}`, c, w);
const swirl = (x, y, r, c = 'e', w = 4, turns = 1.4, from = 0) => L(`M${Array.from({ length: 22 }, (_, i) => pt(from + (i / 21) * turns * TAU, r * (0.14 + 0.86 * (i / 21)), x, y).map(n1).join(' ')).join('L')}`, c, w);
const funnel = (x, y, s = 1, c = 'm') => G(['M-17-19L17-19', 'M-12.5-10L13-10', 'M-10-1L8-1', 'M-4.5 8L5.5 8', 'M-3.5 17L1 17'].map((d) => L(d, c, 5.4)).join(''), x, y, s);
const spin = (r, c = 'e', w = 4) => L(`M${pt(0.5, r).map(n1).join(' ')}A${r} ${r} 0 1 1 ${pt(-0.35, r).map(n1).join(' ')}`, c, w) + G(F('M-7 5L0-7L7 5Z', c), ...pt(-0.2, r), 1, 82);
const reticle = (x, y, r, c = 'm', w = 3.2) => R(x, y, r, c, w) + [0, 90, 180, 270].map((a) => G(L(`M0 ${-r - 4}L0 ${-r + 5}`, c, w), x, y, 1, a)).join('');
const plus = (x, y, s = 1, c = 'e') => G(F('M-3-9L3-9L3-3L9-3L9 3L3 3L3 9L-3 9L-3 3L-9 3L-9-3L-3-3Z', c), x, y, s);
const crack = (d, c = 'e', w = 4) => L(d, c, w);

/** 每個符號：(元素, 數量) => SVG。數量來自該招實際的段數、枚數或柱數 */
export const PICTOGRAMS = {
  // —— 增益與狀態 ——
  imbue: (e) => shard(e, 22, 30, 1, -14) + shard(e, 43, 30, 1, 14) + shard(e, 32, 17, 0.9) + sword(32, 36, 1.05),
  nextHits: (e, n = 5) => sword(24, 34, 1, 30) + range(n, (i) => { const [x, y] = pt(-0.1 + i * 0.46, 23, 30, 34); return shard(e, x, y, 0.55, i * 26); }),
  focus: (e, n = 1) => E(32, 32, 24, 13, 'm', 4) + O(32, 32, 7.5) + range(n, (i) => shard(e, 32 + (i - (n - 1) / 2) * 15, 11, 0.62)) + chevron(32, 56, 0.62, 0, 'e'),
  counter: (e) => person(25, 34, 1) + L('M58 14L43 27', 'm', 3.4) + F('M41 20L38 31L49 28Z') + shard(e, 47, 45, 1.05, 60),
  guardRing: (e, n = 5) => person(32, 33, 0.92) + around(n, 24, (x, y, a) => shard(e, x, y, 0.62, a)),
  shout: (e) => person(17, 36, 1.02) + ['M31 24A13 13 0 0 1 31 44', 'M38 17A21 21 0 0 1 38 51', 'M46 11A29 29 0 0 1 46 57'].map((d, i) => L(d, i === 1 ? 'e' : 'm', 4)).join(''),
  mirrors: (e, n = 3) => range(n, (i) => { const x = 32 + (i - (n - 1) / 2) * 17; return `<ellipse class="${i === 1 ? 'm' : 'e'} s" stroke-width="3.4" cx="${x}" cy="28" rx="6.4" ry="13"/>${L(`M${x} 41L${x} 50`, i === 1 ? 'm' : 'e', 3.4)}`; }) + L('M29 32L35 24', 'm', 2.6),
  shadowForm: (e) => ghost(20, 33, 1, 12) + person(36, 33, 1.08, 'm', 12) + shard(e, 53, 21, 0.8, 24) + shard(e, 50, 47, 0.7, 24),

  // —— 突進與位移 ——
  thrust: (e, n = 1) => range(n, (i) => L(`M${7 + i * 3} ${44 + i * 5 - (n - 1) * 2}L${20 + i * 3} ${38 + i * 5 - (n - 1) * 2}`, 'e', 3.6)) + sword(39, 27, 1.12, 55) + shard(e, 17, 25, 0.75, 55),
  dashTrail: (e, n = 3) => person(45, 30, 1.05, 'm', 16) + range(n, (i) => shard(e, 10 + i * 11, 48 - i * 1.5, 0.62 + i * 0.1)) + L('M8 22L26 22M12 31L28 31', 'm', 3.4),
  ram: (e) => person(40, 32, 1.08, 'm', 18) + G(F('M-9 14L4 0L-9-14L1-14L14 0L1 14Z', 'e'), 53, 30, 0.8) + L('M6 25L22 25M9 34L23 34M6 43L20 43', 'e', 3.6),
  ramTrail: (e) => sword(40, 28, 1.08, 62) + L('M8 53C20 46 32 58 56 50', 'e', 5) + shard(e, 17, 41, 0.62) + shard(e, 31, 45, 0.5),
  blink: (e) => ghost(15, 35, 0.95) + person(49, 31, 1.02) + L('M23 21C28 13 36 13 40 18', 'e', 3.6) + F('M37 21L45 22L43 13Z', 'e'),
  blinkBomb: (e) => ghost(18, 34, 1) + burst(18, 35, 11, 'e') + person(47, 31, 1.02, 'm', 8),
  shuttle: (e, n = 4) => L(range(n, (i) => `${i ? 'L' : 'M'}${i % 2 ? 53 : 11} ${13 + i * (38 / (n - 1))}`), 'm', 4.4) + shard(e, 53, 52, 0.7, 90) + O(11, 13, 4.6, 'e'),
  flurry: (e, n = 5) => range(n, (i) => slash(32, 32, 0.92 - (i % 2) * 0.12, -50 + i * (150 / n), i % 2 ? 'e' : 'm')),
  steps: (e, n = 3) => range(n, (i) => G(F('M-7 7L6 0L-7-7L-2-7L11 0L-2 7Z', i === n - 1 ? 'm' : 'e'), 15 + i * (34 / Math.max(1, n - 1)), 44 - i * 8, 1 + i * 0.22, -14)) + sword(48, 20, 0.62, 45),
  passThrough: (e) => person(32, 33, 1.02) + L('M5 41C22 30 42 30 58 20', 'e', 4.6) + F('M61 18L50 16L54 26Z', 'e'),
  returnSlash: (e) => slash(28, 23, 0.9, -12) + slash(37, 42, 0.9, 168, 'e'),
  leap: (e) => L('M9 45C14 12 40 8 47 30', 'm', 4) + F('M39 28L56 28L48 41Z') + E(47, 50, 15, 5, 'e', 4) + shard(e, 24, 36, 0.7),
  leapBlade: (e) => sword(37, 26, 1.15, 180) + burst(37, 50, 13, 'e') + L('M10 44C10 24 16 14 26 10', 'm', 3.8),
  slideShots: (e, n = 3) => person(17, 36, 0.98, 'm', -14) + range(n, (i) => G(F('M-8-3L4-3L10 0L4 3L-8 3Z', i % 2 ? 'm' : 'e'), 46, 32 + (i - (n - 1) / 2) * 8.4, 0.95, (i - (n - 1) / 2) * 11)),
  backShots: (e, n = 3) => person(16, 38, 0.95, 'm', -14) + range(n, (i) => arrow(43, 29 + (i - (n - 1) / 2) * 12, 0.72, 90 + (i - (n - 1) / 2) * 14, i % 2 ? 'e' : 'm')) + L('M4 54L14 54', 'e', 3.4),
  backCrescents: (e, n = 2) => person(15, 36, 0.98, 'm', -14) + range(n, (i) => moon(38 + i * 12, 32, 0.62 - i * 0.04, 180, i ? 'm' : 'e')),
  kick: (e) => L('M12 14L28 30L50 34', 'm', 7) + O(14, 12, 5.4) + burst(52, 40, 11, 'e') + L('M10 32L20 42', 'e', 3.6),
  roll: (e, n = 3) => spin(15, 'm', 4.6) + range(n, (i) => G(F('M-6-2.6L4-2.6L9 0L4 2.6L-6 2.6Z', 'e'), 53, 32 + (i - (n - 1) / 2) * 12, 0.95)),
  slideMines: (e, n = 3) => L('M8 26C22 14 42 14 54 24', 'm', 4.2) + F('M57 29L46 25L55 17Z') + range(n, (i) => shard(e, 14 + i * (36 / (n - 1)), 45, 0.78)),
  veil: (e) => person(17, 34, 0.98, 'm', -12) + range(3, (i) => L(`M${33 + i * 9} 14C${28 + i * 9} 26 ${39 + i * 9} 38 ${33 + i * 9} 52`, i === 1 ? 'm' : 'e', 4)),

  // —— 斬擊 ——
  cleave: (e, n = 1) => range(n, (i) => slash(33 - i * 6, 33 + i * 5, 1.14 - i * 0.2, -8, i ? 'e' : 'm')) + shard(e, 17, 20, 0.9, -30),
  smash: (e) => axe(27, 26, 1.02, 38) + burst(46, 47, 12, 'e') + L('M8 53L30 53', 'm', 3.6),
  heavySword: (e) => sword(27, 27, 1.18, 128) + burst(47, 44, 12.5, 'e') + L('M10 12C20 8 32 10 38 16', 'm', 3.4),
  heavies: (e, n = 3) => range(n, (i) => sword(14 + i * (36 / (n - 1)), 27 - i * 1.5, 0.62 + i * 0.2, 180, i === n - 1 ? 'm' : 'e')) + ground(54),
  slams: (e, n = 3) => range(n, (i) => burst(14 + i * (36 / (n - 1)), 42 - i * 3, 7 + i * 2.8, i === n - 1 ? 'm' : 'e', 6)) + ground(54),
  sweep: (e) => slash(33, 24, 1.22, 18) + ['M10 45L46 45', 'M16 53L54 53'].map((d) => L(d, 'e', 4)).join(''),
  whirl: (e, n = 3) => around(n, 13, (x, y, a) => slash(x, y, 0.66, a + 20)) + R(32, 32, 26, 'e', 3.4) + O(32, 32, 4, 'e'),
  whirlAxe: (e) => axe(32, 33, 0.86, 24) + spin(25, 'e', 4),
  fanSlash: (e, n = 3) => range(n, (i) => L(`M${32 - 9 - i * 8} ${47 - i * 12}A${14 + i * 11} ${14 + i * 11} 0 0 1 ${32 + 9 + i * 8} ${47 - i * 12}`, i % 2 ? 'e' : 'm', 5)) + F('M32 57L27 49L37 49Z'),
  strokes: (e, n = 3) => range(n, (i) => G(F('M-24 3C-8-6 10-6 24-2C10 0-4 4-14 8Z', i === 1 ? 'e' : 'm'), 32, 17 + i * 15, 1, -24)),
  uppercut: (e) => slash(28, 32, 1.02, -56) + ['M46 48L46 18', 'M54 42L54 26'].map((d) => L(d, 'e', 4)).join('') + F('M39 21L46 9L53 21Z', 'e'),
  claws: (e, n = 3) => range(n, (i) => G(F('M9-25C4-8-4 10-13 25C-7 12-4-6 9-25Z', i === 1 ? 'e' : 'm'), 32 + (i - (n - 1) / 2) * 15, 32, 1.05)),
  crossCuts: (e) => R(32, 32, 24, 'e', 3.4) + slash(32, 33, 0.92, 0) + slash(32, 31, 0.92, 90),
  final: (e) => axe(32, 25, 1.16, 0) + F('M32 60L23 47L41 47Z', 'e') + L('M11 44L20 34M53 44L44 34', 'e', 4),

  // —— 弓、槍與飛行物 ——
  burstArrow: (e) => arrow(24, 39, 0.98, 45) + burst(45, 18, 14, 'e'),
  chainArrow: (e, n = 3) => arrow(21, 42, 0.86, 45) + range(n, (i) => O(38 + i * 8.5, 26 - (i % 2) * 11, 4.2, i % 2 ? 'm' : 'e')) + L('M38 26L46.5 15L55 26', 'e', 2.8),
  pierceArrow: (e) => E(38, 26, 6, 15, 'e', 3.6) + arrow(31, 33, 1.12, 45),
  powerArrow: (e, n = 2) => arrow(32, 27, 1.1, 0) + range(n, (i) => L(`M${20 - i * 7} ${44 + i * 6}L32 ${35 + i * 6}L${44 + i * 7} ${44 + i * 6}`, 'e', 3.8)),
  twinArrows: (e) => arrow(24, 37, 0.98, 45) + arrow(39, 26, 0.98, 45, 'e'),
  splitArrows: (e, n = 5) => range(n, (i) => arrow(32 + (i - (n - 1) / 2) * 9.6, 30 + Math.abs(i - (n - 1) / 2) * 4, 0.6, (i - (n - 1) / 2) * 21, i % 2 ? 'e' : 'm')) + shard(e, 32, 53, 0.55),
  arrowRain: (e, n = 3) => range(n, (i) => arrow(14 + i * (36 / (n - 1)), 24 + (i % 2) * 7, 0.84, 180, i % 2 ? 'e' : 'm')) + ground(54, 'e'),
  arrowDome: (e, n = 6) => around(n, 19, (x, y, a, i) => arrow(x, y, 0.5, a + 180, i % 2 ? 'e' : 'm')) + O(32, 32, 4.4, 'e'),
  bullet: (e) => G(`${F('M-19-7L6-7C13-7 19-3 22 0C19 3 13 7 6 7L-19 7Z')}${F('M-15-7L-11-7L-11 7L-15 7Z', 'd')}`, 34, 30, 1, -28) + L('M7 40L16 36M10 51L25 44', 'e', 3.8),
  fanShots: (e, n = 5) => range(n, (i) => { const a = (i - (n - 1) / 2) * (1.7 / (n - 1)); const [x, y] = pt(a, 36, 32, 55); return shard(e, x, y, 0.66, (a * 180) / Math.PI, i % 2 ? 'm' : 'e'); }) + F('M25 57L32 45L39 57Z'),
  homing: (e, n = 3) => range(n, (i) => { const y = 14 + i * (36 / Math.max(1, n - 1)); return L(`M10 ${y}C22 ${y} 28 32 40 32`, 'm', 3) + shard(e, 12, y, 0.5, 90); }) + reticle(48, 32, 9.5),
  orbBurst: (e) => around(8, 24, (x, y, a) => G(F('M-3 5L0-6L3 5Z', 'e'), x, y, 1, a)) + O(32, 32, 13.5) + shard(e, 32, 32, 0.62, 0, 'd'),
  slowOrb: (e) => O(37, 31, 14) + shard(e, 37, 31, 0.68, 0, 'd') + ['M7 22L18 22', 'M5 32L16 32', 'M7 42L18 42'].map((d) => L(d, 'e', 3.8)).join(''),
  trapOrb: (e) => R(32, 31, 22, 'e', 4) + person(32, 33, 0.82) + L('M18 22C20 16 25 13 29 12.5', 'm', 3),
  chainBolt: (e, n = 3) => O(11, 46, 5) + L(range(n + 1, (i) => `${i ? 'L' : 'M'}${11 + i * (42 / n)} ${i % 2 ? 18 : 46}`), 'e', 4.4) + range(n, (i) => O(11 + (i + 1) * (42 / n), i % 2 ? 46 : 18, 5)),
  twinArcs: (e) => L('M8 47C20 8 40 8 54 31', 'm', 4.2) + L('M8 17C20 56 40 56 54 33', 'e', 4.2) + burst(54, 32, 7, 'm', 6),
  crescents: (e, n = 2) => range(n, (i) => moon(24 + i * 17, 24 + i * 16, 0.8, i ? 20 : 200, i ? 'e' : 'm')),
  boomerang: (e) => slash(30, 27, 0.92, 28) + L('M50 25C58 41 42 56 21 52', 'e', 4) + F('M25 45L12 50L23 59Z', 'e'),
  boomerangAxe: (e) => axe(27, 27, 0.86, -30) + L('M48 20C60 38 46 56 25 54', 'e', 4) + F('M29 47L15 52L27 61Z', 'e'),
  discReturn: (e) => O(24, 24, 12) + O(24, 24, 4.6, 'd') + L('M44 18C59 34 45 57 22 51', 'e', 4) + F('M27 44L13 48L23 58Z', 'e'),
  tossGems: (e, n = 3) => range(n, (i) => shard(e, 14 + i * (36 / (n - 1)), 38 - (i === 1 ? 6 : 0), 0.82) + L(`M${14 + i * (36 / (n - 1))} ${i === 1 ? 15 : 21}L${14 + i * (36 / (n - 1))} ${i === 1 ? 10 : 16}`, 'm', 4)) + ground(56),
  boulder: () => F('M19 15L36 10L51 20L54 37L42 52L23 51L11 38Z') + L('M36 11L32 28L52 36M32 28L14 38M32 28L27 50', 'd', 3) + L('M4 21L11 24M3 33L8 34', 'e', 3.6),
  darts: (e, n = 2) => range(n, (i) => G(F('M0-22L6-4L2 18L-2 18L-6-4Z'), 22 + i * 17, 28 + i * 6, 0.92, 38)) + shard(e, 51, 16, 0.8) + shard(e, 15, 50, 0.6),
  waves: (e, n = 2) => range(n, (i) => { const y = 21 + i * (30 / Math.max(1, n - 1 || 1)); return L(`M7 ${y}C14 ${y - 13} 22 ${y - 13} 28 ${y}S42 ${y + 11} 57 ${y - 7}`, i % 2 ? 'e' : 'm', 5.4); }) + (n === 1 ? shard(e, 32, 46, 0.8) : ''),
  bigWave: () => F('M7 52C6 24 24 8 44 12C54 14 57 24 50 29C47 23 40 22 37 27C32 35 41 45 57 46L57 52Z') + L('M14 58L50 58', 'e', 4) + O(53, 36, 2.8, 'e'),
  shockwave: (e, n = 3) => range(n, (i) => L(`M${15 + i * 13} ${22 - i * 5}C${23 + i * 14} ${28} ${23 + i * 14} ${36} ${15 + i * 13} ${42 + i * 5}`, i % 2 ? 'm' : 'e', 5.2)) + F('M4 32L13 25L13 39Z'),

  // —— 落點與範圍 ——
  pillars: (e, n = 3) => range(n, (i) => shard(e, 13 + i * (38 / Math.max(1, n - 1)), 42 - i * (13 / n), 0.72 + i * (0.72 / n), 0, i === n - 1 ? 'm' : 'e')) + ground(57),
  cage: (e, n = 5) => person(32, 31, 0.76) + range(n, (i) => { const t = (i / (n - 1)) * 2 - 1; return shard(e, 32 + t * 22, 34 + (1 - t * t) * 13, 0.9, 0, i % 2 ? 'm' : 'e'); }),
  ringPillars: (e, n = 6) => around(n, 21, (x, y, a, i) => shard(e, x, y, 0.72, a, i % 2 ? 'm' : 'e')) + burst(32, 32, 7.5, 'm', 6),
  fissure: (e, n = 1) => range(n, (i) => crack(`M8 ${n === 1 ? 46 : 27 + i * 20}L20 ${(n === 1 ? 38 : 21 + i * 20)}L27 ${(n === 1 ? 46 : 28 + i * 20)}L40 ${(n === 1 ? 35 : 18 + i * 20)}L55 ${(n === 1 ? 42 : 25 + i * 20)}`, i ? 'e' : 'm', 5)) + (n === 1 ? shard(e, 21, 20, 0.7) + shard(e, 43, 18, 0.86) : ''),
  chaseFissure: (e) => crack('M7 50C16 50 18 38 28 40S40 30 44 25', 'm', 5) + person(50, 20, 0.62) + shard(e, 17, 30, 0.72) + shard(e, 32, 24, 0.6),
  pincer: (e) => L('M32 57C6 46 8 22 25 12', 'm', 4.8) + L('M32 57C58 46 56 22 39 12', 'e', 4.8) + shard(e, 32, 30, 0.86),
  eightWays: (e, n = 8) => around(n, 24, (x, y, a, i) => crack(`M${n1(32 + (x - 32) * 0.3)} ${n1(32 + (y - 32) * 0.3)}L${n1(32 + (x - 32) * 0.62 + 2.4)} ${n1(32 + (y - 32) * 0.62 - 2.4)}L${n1(x)} ${n1(y)}`, i % 2 ? 'e' : 'm', 4)) + O(32, 32, 5),
  quake: (e, n = 2) => range(n, (i) => E(32, 41, 13 + i * (13 / Math.max(1, n - 1)), 5 + i * (6 / Math.max(1, n - 1)), i % 2 ? 'e' : 'm', 3.8)) + G(F('M-9-14L9-14L9-2L14-2L0 13L-14-2L-9-2Z'), 32, 20, 0.92),
  collapse: (e, n = 3) => range(n, (i) => E(32, 45, 10 + i * (16 / (n - 1)), 4 + i * (6 / (n - 1)), i % 2 ? 'm' : 'e', 3.4)) + shard(e, 32, 25, 1.18, 0, 'm') + shard(e, 15, 27, 0.74) + shard(e, 49, 27, 0.74),
  expand: (e, n = 3) => range(n, (i) => R(32, 32, 7 + i * (20 / Math.max(1, n - 1)), i % 2 ? 'e' : 'm', 4)) + shard(e, 32, 32, 0.4, 0, 'e'),
  shrink: (e) => R(32, 32, 27, 'e', 3) + around(4, 19, (x, y, a) => G(F('M-7-5L7-5L0 6Z'), x, y, 1, a), Math.PI / 4) + burst(32, 32, 7, 'e', 6),
  repel: (e) => person(32, 32, 0.72) + around(4, 22, (x, y, a) => G(F('M-8 5L0-7L8 5Z', 'e'), x, y, 1, a), Math.PI / 4) + plus(52, 12, 0.72, 'm'),
  frostField: (e, n = 5) => E(32, 42, 25, 10, 'm', 3.8) + range(n, (i) => shard(e, 14 + i * (36 / (n - 1)), 31 - (i % 2) * 7, 0.72, 0, i % 2 ? 'm' : 'e')),
  pool: (e) => E(32, 43, 25, 10, 'm', 4) + E(32, 43, 13, 4.6, 'e', 3.4) + G(F('M-8-3L8-3L0 9Z', 'e'), 32, 24, 1) + L('M32 8L32 19', 'e', 5),
  iceSheet: (e) => E(32, 42, 26, 11, 'm', 3.8) + L('M12 42L26 38L36 47L52 40M26 38L30 32M36 47L33 52', 'e', 3) + shard(e, 32, 19, 0.92, 180),
  spikesRow: (e, n = 4) => range(n, (i) => G(F('M-6 11L1-14L6 11Z', i % 2 ? 'e' : 'm'), 11 + i * (42 / (n - 1)), 44 - i * 5, 0.8 + i * 0.16, 12)) + L('M6 58L58 58', 'm', 3),
  rowAdvance: (e, n = 4) => range(n, (i) => G(F('M-5 13L-4-12L4-12L5 13Z', i % 2 ? 'e' : 'm'), 11 + i * (31 / (n - 1)), 38, 1.02)) + F('M50 22L60 36L50 50Z', 'e'),
  risers: (e, n = 5) => range(n, (i) => { const t = i - (n - 1) / 2; return shard(e, 32 + t * 11, 38 - (i % 2) * 11, 0.86, t * 6, i % 2 ? 'm' : 'e'); }) + ground(56),
  storm: (e, n = 3) => cloud(19) + range(n, (i) => shard(e, 17 + i * (30 / Math.max(1, n - 1)), 44 + (i % 2) * 4, 0.72)),
  downpour: (e, n = 4) => cloud(17) + range(n, (i) => L(`M${16 + i * (34 / (n - 1))} 33L${11 + i * (34 / (n - 1))} ${50 - (i % 2) * 6}`, i % 2 ? 'm' : 'e', 4)),
  rainHeal: (e) => range(4, (i) => shard(e, 11 + i * 14, 16 + (i % 2) * 9, 0.6)) + plus(32, 45, 1.3, 'm'),
  meteors: (e, n = 3) => range(n, (i) => { const x = 18 + i * (30 / Math.max(1, n - 1)); const y = 24 + (i % 2) * 14; return O(x, y + 7, 6.4) + L(`M${x + 5} ${y - 1}L${x + 13} ${y - 13}`, 'e', 5); }) + ground(56),
  sunfall: (e, n = 3) => O(32, 20, 10.5) + around(8, 17, (x, y, a) => G(F('M-2.6 3L0-4L2.6 3Z'), x, y - 12, 1, a)) + range(n, (i) => shard(e, 16 + i * (32 / (n - 1)), 50, 0.6, 180)),
  sunPull: (e) => O(32, 32, 11.5) + around(8, 22, (x, y, a, i) => G(F('M-5-5L5-5L0 7Z', i % 2 ? 'm' : 'e'), x, y, 1, a)),
  beams: (e, n = 4) => range(n, (i) => F(`M${11 + i * (42 / (n - 1)) - 2.6 - i} 9L${11 + i * (42 / (n - 1)) + 2.6 + i} 9L${11 + i * (42 / (n - 1)) + 2.6 + i} ${46 + i * 2}L${11 + i * (42 / (n - 1)) - 2.6 - i} ${46 + i * 2}Z`, i % 2 ? 'e' : 'm')) + ground(57, 'e'),
  hangingSwords: (e, n = 3) => range(n, (i) => { const t = i - (n - 1) / 2; return sword(32 + t * (n > 4 ? 10.4 : 17), 30 + Math.abs(t) * (n > 4 ? -4.4 : -6), n > 4 ? 0.74 : 0.92, 180, i % 2 ? 'e' : 'm'); }) + ground(56, 'e'),
  greatSword: (e) => G(`${F(BLADE)}${F('M-11 8L11 8L11 12L-11 12Z')}${F('M-2.4 12L2.4 12L2.4 20L-2.4 20Z')}`, 32, 28, 1.3, 180) + L('M12 56L22 49M52 56L42 49', 'e', 4.4) + shard(e, 12, 27, 0.7) + shard(e, 52, 27, 0.7),
  bigDrop: (e) => shard(e, 32, 27, 1.7, 180, 'm') + burst(32, 53, 9.5, 'e', 7) + L('M12 14L12 30M52 14L52 30', 'e', 4),
  column: () => F('M20 6L44 6L42 44L22 44Z') + L('M27 12L28 38M36 12L36 38', 'd', 3) + E(32, 50, 22, 7, 'e', 4.2),
  volcano: (e, n = 3) => F('M7 56L23 30L41 30L57 56Z') + F('M23 30L27 37L32 32L37 38L41 30Z', 'd') + range(n, (i) => shard(e, 32 + (i - (n - 1) / 2) * 12.5, 17 - (i === (n - 1) / 2 ? 4 : 0), 0.72, (i - (n - 1) / 2) * 16)),
  seeds: (e) => G([0, 72, 144, 216, 288].map((a) => G(F('M0-4C6-8 6-17 0-20C-6-17-6-8 0-4Z'), 0, 0, 1, a)).join(''), 32, 28, 0.94) + O(32, 28, 4.4, 'e') + L('M32 47L32 58M32 54L42 49', 'e', 3.8),
  garden: (e, n = 3) => range(n, (i) => G([0, 72, 144, 216, 288].map((a) => G(F('M0-3C5-6 5-13 0-15C-5-13-5-6 0-3Z', i % 2 ? 'm' : 'e'), 0, 0, 1, a)).join(''), 15 + i * (34 / (n - 1)), i % 2 ? 21 : 38, 0.84)) + ground(57),
  spikeBurst: (e) => arrow(22, 43, 0.86, 45) + around(5, 11, (x, y, a) => G(F('M-3.6 6L0-9L3.6 6Z', 'e'), x + 11, y - 12, 1.08, a)),
  crossfire: (e, n = 4) => around(n, 21, (x, y, a, i) => G(F('M-6-8L6-8L0 9Z', i % 2 ? 'e' : 'm'), x, y, 1, a)) + person(32, 34, 0.6),
  arena: (e, n = 6) => E(32, 38, 26, 13, 'm', 3.4) + range(n, (i) => { const a = (i / n) * TAU + 0.3; return shard(e, 32 + Math.sin(a) * 25, 34 - Math.cos(a) * 12, 0.62, 0, i % 2 ? 'm' : 'e'); }) + shard(e, 32, 17, 0.7, 180),
  shrine: (e, n = 5) => person(32, 31, 0.7) + E(32, 36, 25, 11, 'e', 3.4) + range(n, (i) => { const a = (i / n) * TAU; return shard(e, 32 + Math.sin(a) * 24, 33 - Math.cos(a) * 14, 0.6, 0, 'm'); }),

  // —— 召喚、吸引與區域 ——
  field: (e, n = 1) => E(32, 45, 26, 9, 'm', 3.8) + shard(e, 32, 27, 1.24) + range(n, (i) => shard(e, 13 + i * 38, 35, 0.72, 0, 'm')),
  clones: (e, n = 2) => range(n, (i) => ghost(32 + (i % 2 ? 1 : -1) * (14 + (i >> 1) * 7), 34, 0.94, 0)) + person(32, 31, 1.06),
  shadowsRing: (e, n = 9) => around(n, 23.5, (x, y, a, i) => G(F('M0-10L3.6 1L0 10L-3.6 1Z', i % 2 ? 'e' : 'm'), x, y, 0.88, a)) + person(32, 34, 0.72),
  syncStrike: (e, n = 3) => range(n, (i) => ghost(14 + i * 9, 36, 0.86, 14)) + sword(46, 27, 0.92, 48),
  shadowBlade: (e) => slash(27, 38, 0.92, 0, 'e') + slash(36, 27, 0.98, 0),
  emerge: (e, n = 3) => range(n, (i) => (i === 1 ? person : ghost)(14 + i * 18, 31 - (i === 1 ? 4 : 0), 0.9)) + ['M7 48C14 43 20 53 28 48S44 43 57 48', 'M12 57C20 52 28 61 36 56S48 53 53 56'].map((d) => L(d, 'e', 3.6)).join(''),
  bird: (e, n = 1) => G(F('M0-4L10-18L30-16L17-4L6 6L10 20L0 13L-10 20L-6 6L-17-4L-30-16L-10-18Z'), 32, 27, 0.92) + range(n, (i) => shard(e, 32 + (i - (n - 1) / 2) * 14, 53, 0.55, 180)),
  phoenix: (e) => G(F('M0-10L8-22L29-24L19-11L28-8L14 0L6 4L9 22L0 13L-9 22L-6 4L-14 0L-28-8L-19-11L-29-24L-8-22Z'), 32, 29, 0.96) + shard(e, 12, 50, 0.7) + shard(e, 52, 50, 0.7),
  wings: (e, n = 3) => [1, -1].map((side) => range(n, (i) => G(F('M0 0C8-9 20-13 27-13C22-4 12 3 0 4Z', i % 2 ? 'e' : 'm'), 32 + side * 3, 26 + i * 9, 1 - i * 0.16, side * (i * 20), side))).join('') + L('M32 14L32 52', 'm', 3.4),
  liftWings: (e) => person(32, 34, 0.86) + [1, -1].map((side) => G(F('M0 0C6-12 17-17 26-17C22-6 12 2 0 5Z', 'e'), 32 + side * 6, 28, 0.94, 0, side)).join('') + chevron(32, 8, 0.52),
  orbiters: (e, n = 3) => person(32, 32, 0.68) + R(32, 32, 23, 'm', 2.8) + around(n, 23, (x, y, a) => shard(e, x, y, 0.74, a)),
  orbitBells: (e, n = 4) => R(32, 32, 20, 'e', 2.8) + around(n, 21, (x, y, a) => G(F('M-7 5C-5 2-5-3-4-6C-3-9 3-9 4-6C5-3 5 2 7 5ZM-2 7L2 7L0 10Z'), x, y, 0.92, a)) + O(32, 32, 4.4),
  orbitCrescents: (e) => person(32, 33, 0.72) + moon(12, 32, 0.52, 0, 'e') + moon(52, 32, 0.52, 180, 'e') + E(32, 40, 26, 8, 'm', 2.8),
  sandRing: (e, n = 9) => person(32, 32, 0.7) + around(n, 22, (x, y, a, i) => O(x, y, i % 3 === 0 ? 5 : 3, i % 3 === 0 ? 'm' : 'e')),
  flowRing: () => person(32, 31, 0.76) + ['M8 38C14 52 44 56 56 40', 'M56 26C50 12 20 8 8 24'].map((d, i) => L(d, i ? 'm' : 'e', 4.6)).join('') + F('M61 44L54 32L47 43Z', 'e') + F('M3 20L10 32L17 21Z'),
  vortex: (e, n = 1) => swirl(32, 32, 26, 'm', 4.8, 1.5) + swirl(32, 32, 26, 'e', 4, 1.2, Math.PI) + (n > 1 ? burst(32, 32, 7, 'e', 6) : ''),
  farVortex: (e) => swirl(38, 26, 19, 'm', 4.4, 1.5) + L('M8 54L21 43', 'e', 4.4) + shard(e, 13, 24, 0.66) + O(38, 26, 3.4, 'e'),
  deepVortex: (e) => [26, 19, 12].map((r, i) => E(32, 19 + i * 13, r, r * 0.3, i % 2 ? 'e' : 'm', 4.4)).join('') + G(F('M-7-4L7-4L0 7Z', 'e'), 32, 57, 0.8),
  tornado: (e, n = 1) => (n === 1 ? funnel(32, 32, 1.24) + shard(e, 12, 44, 0.7, -30) + shard(e, 53, 45, 0.7, 30) : range(n, (i) => funnel(12 + i * (40 / (n - 1)), 34 - (i === n - 1 ? 3 : 0), i === n - 1 ? 0.84 : 0.58, i % 2 ? 'e' : 'm'))),
  tetherTornado: () => funnel(43, 31, 1.02) + L('M7 48C14 34 20 50 30 40', 'e', 4) + O(8, 48, 4.4, 'e'),
  eyeStorm: (e) => person(32, 33, 0.72) + ['M10 24A24 22 0 0 1 48 14', 'M54 40A24 22 0 0 1 16 50'].map((d) => L(d, 'm', 4.8)).join('') + F('M44 6L56 17L42 21Z') + F('M20 58L8 47L22 43Z') + shard(e, 10, 38, 0.55, -20) + shard(e, 54, 26, 0.55, 160),
  trapPull: (e) => E(32, 42, 25, 10, 'm', 3.8) + ['M12 22L24 32', 'M52 22L40 32', 'M32 10L32 26'].map((d) => L(d, 'e', 4.2)).join('') + F('M27 25L37 25L32 34Z', 'e') + O(32, 42, 4),
  hookChain: (e) => range(3, (i) => G(`<rect class="${i % 2 ? 'e' : 'm'} s" stroke-width="3.4" x="-7" y="-4.6" width="14" height="9.2" rx="4.6"/>`, 14 + i * 10, 49 - i * 10, 1, -45)) + L('M42 22L49 14C57 8 61 19 53 24', 'm', 4.6) + shard(e, 20, 20, 0.66),
  whip: (e) => L('M8 50C14 28 26 58 34 36S42 10 54 20C60 27 50 34 44 29', 'm', 5) + shard(e, 23, 21, 0.78),
  dragDown: () => person(16, 30, 0.88) + L('M56 13C38 10 28 24 34 34S52 46 32 54', 'e', 4.8) + F('M36 47L22 55L36 62Z', 'e') + L('M42 22L56 22', 'm', 3.6),
  updraft: (e, n = 3) => range(n, (i) => L(`M${14 + i * 18} 55C${7 + i * 18} 45 ${21 + i * 18} 36 ${14 + i * 18} 22`, i % 2 ? 'm' : 'e', 4) + F(`M${7 + i * 18} 25L${14 + i * 18} 11L${21 + i * 18} 25Z`, i % 2 ? 'm' : 'e')),
  floatShots: (e, n = 3) => person(32, 20, 0.84) + range(n, (i) => shard(e, 14 + i * (36 / (n - 1)), 49 - (i % 2) * 4, 0.66, 180)) + L('M14 24L20 24M44 24L50 24', 'm', 3.4),
  feathersTimed: (e) => [[14, 24, -20], [33, 35, 8], [51, 22, 28]].map(([x, y, a], i) => G(F('M0-14C7-7 6 5 0 13C-6 5-7-7 0-14Z', i === 1 ? 'm' : 'e') + L('M0-8L0 17', i === 1 ? 'e' : 'm', 2.2), x, y, 1, a)).join('') + L('M12 56L52 56', 'm', 3.2),
  ringBlades: (e, n = 6) => R(32, 32, 26, 'm', 3.4) + around(n, 17, (x, y, a) => shard(e, x, y, 0.56, a + 180)),
  sealRing: () => R(32, 32, 25, 'e', 3.8) + slash(32, 33, 0.86, 0) + L('M32 3L32 11M32 53L32 61M3 32L11 32M53 32L61 32', 'm', 3.8),
  wheel: () => R(35, 32, 19, 'm', 5) + around(6, 9.5, (x, y, a) => G(F('M-1.7 7L-1.7-8L1.7-8L1.7 7Z', 'e'), x + 3, y, 1, a)) + O(35, 32, 4) + L('M4 24L12 24M3 34L10 34M6 44L14 44', 'e', 3.4),
  roar: () => F('M6 23C18 16 27 25 27 32C27 39 18 48 6 41L14 32Z') + ['M47 18C36 24 36 40 47 46', 'M58 12C44 22 44 42 58 52'].map((d) => L(d, 'e', 4.4)).join('') + F('M29 32L40 26L40 38Z', 'e'),
  pylon: (e) => F('M27 24L37 24L42 56L22 56Z') + O(32, 16, 7.2) + L('M20 10L12 17L18 22L9 30', 'e', 3.8) + L('M44 10L52 17L46 22L55 30', 'e', 3.8),
  matrix: (e, n = 9) => range(n, (i) => { const x = 14 + (i % 3) * 18; const y = 14 + Math.floor(i / 3) * 18; return i % 2 ? O(x, y, 4) : shard(e, x, y, 0.56); }) + L('M14 14L32 32L50 14M14 50L32 32L50 50', 'm', 2),
  starMatrix: (e) => L(`${poly([0, 2, 4, 1, 3].map((i) => pt((i / 5) * TAU, 25)))}`, 'm', 3.4) + around(5, 25, (x, y) => O(x, y, 4.2, 'e')) + shard(e, 32, 33, 0.66),
  turretStar: (e) => F(poly(Array.from({ length: 10 }, (_, i) => pt((i / 10) * TAU, i % 2 ? 6.4 : 15)))) + around(5, 25, (x, y, a) => G(F('M-4-5L4-5L0 7Z', 'e'), x, y, 1, a)),
  mark: (e, n = 5) => reticle(32, 27, 14) + range(n, (i) => O(32 + (i - (n - 1) / 2) * 10, 56, 3.6, 'e')) + shard(e, 32, 27, 0.5),
  multiLock: (e, n = 8) => reticle(32, 32, 10) + around(n, 25, (x, y, a, i) => R(n1(x), n1(y), 3.8, i % 2 ? 'm' : 'e', 2.8)),
  autoShots: (e, n = 3) => range(n, (i) => arrow(16 + i * 13, 44 - i * 5, 0.62, 48, i % 2 ? 'e' : 'm')) + E(43, 15, 13, 7, 'm', 3.2) + O(43, 15, 3.6, 'e'),
  detonate: (e, n = 4) => around(n, 21, (x, y, a) => shard(e, x, y, 0.66, a)) + burst(32, 32, 14, 'm', 8),
  boundary: (e, n = 4) => F('M32 5L54 18L54 45L32 59L10 45L10 18Z', 'x') + L('M32 5L54 18L54 45L32 59L10 45L10 18Z', 'm', 3.6) + shard(e, 32, 32, 1.32),
  fist: (e) => F('M17 24C17 19 22 18 24 21C25 16 31 16 32 20C34 15 40 16 40 21C43 17 48 20 48 25L47 38C46 44 43 46 42 47L42 57L23 57L23 47C18 43 17 36 17 24Z') + L('M25 22L25 32M33 21L33 32M41 23L41 32', 'd', 2.4) + shard(e, 9, 50, 0.6) + shard(e, 55, 50, 0.6),
  lakeShots: (e, n = 3) => E(32, 44, 26, 9, 'm', 3.6) + range(n, (i) => arrow(14 + i * (36 / (n - 1)), 25 - (i % 2) * 4, 0.68, 0, i % 2 ? 'm' : 'e')),
  tideMoon: () => moon(37, 22, 0.8, 200) + ['M8 44C16 36 22 50 30 44S46 38 56 45', 'M8 55C16 47 22 61 30 55S46 49 56 56'].map((d, i) => L(d, i ? 'm' : 'e', 4.2)).join(''),
  moonrise: (e) => R(32, 27, 20, 'e', 3.4) + O(32, 27, 14.5) + O(27, 23, 3, 'd') + O(37, 30, 4, 'd') + slash(32, 47, 0.76, -12, 'e'),
  dawn: () => F('M14 41A18 18 0 0 1 50 41Z') + around(7, 27, (x, y, a) => (y < 40 ? G(F('M-2.8 5L0-6L2.8 5Z', 'e'), x, y + 7, 1, a) : ''), -Math.PI / 2) + L('M6 48L58 48M14 56L50 56', 'm', 3.8),
  banners: (e, n = 3) => range(n, (i) => { const x = 11 + i * 18; const y = i === 1 ? 6 : 13; return L(`M${x} ${y}L${x} 54`, 'm', 3.4) + F(`M${x + 2} ${y}L${x + 15} ${y + 5}L${x + 2} ${y + 14}Z`, i === 1 ? 'm' : 'e'); }) + ground(57, 'e'),
};

/** 普通攻擊的武器符號 */
export const WEAPONS = Object.freeze({
  sword: () => sword(33, 30, 1.24, 45),
  greatsword: () => G(`${F('M0-24L8-15L7 9L-7 9L-8-15Z')}${F('M-12 9L12 9L12 13L-12 13Z')}${F('M-2.6 13L2.6 13L2.6 23L-2.6 23Z')}${L('M0-15L0 5', 'd', 2.4)}`, 32, 31, 1.12, 45),
  daggers: () => G(`${F('M0-20L4.6-10L3 5L-3 5L-4.6-10Z')}${F('M-7 5L7 5L7 8L-7 8Z')}${F('M-2 8L2 8L2 16L-2 16Z')}`, 25, 32, 1.06, -32) + G(`${F('M0-20L4.6-10L3 5L-3 5L-4.6-10Z')}${F('M-7 5L7 5L7 8L-7 8Z')}${F('M-2 8L2 8L2 16L-2 16Z')}`, 39, 32, 1.06, 32),
  axe: () => axe(32, 32, 1.22, 40),
  bow: () => L('M44 9C18 14 14 42 34 55', 'm', 5) + L('M44 9L34 55', 'm', 2.2) + arrow(33, 31, 0.92, 72),
  pistol: () => F('M9 20L52 20L52 31L34 31L32 37L26 37L23 53L11 53L15 32L9 31Z') + L('M15 25L46 25', 'd', 2.4) + L('M56 21L60 18M57 26L62 26M56 31L60 34', 'e', 2.8),
});

/** 閃避：依元素而異的殘影 */
export const DODGE = (e) => ghost(17, 34, 0.92, 16) + person(40, 32, 1.08, 'm', 16) + shard(e, 55, 48, 0.55, 90) + shard(e, 8, 20, 0.45, 90);
