import { axe, bowOf, dagger, greatsword, pistol, sword } from '../kit/arsenal.js';
import { circlet, earwings, hat, headset, pin, several } from '../kit/headgear.js';
import { arms, base, bow, cape, coat, corset, crest, cuirass, custom, floaters, gauntlets, greaves, harness, hem, legs, mantle, motif, neckline, pack, quiver, ribbons, rod, sash, shoulders, skirt, strap, tassets, waist, wings } from '../kit/parts.js';
import { outfit } from '../kit/outfit.js';
import { onHead } from '../kit/hair.js';
import { bar, hoop } from '../kit/wear.js';
import { beard, eyepatch, paint } from './shared.js';

/** 頭帶上的紅色長翎 */
const plume = (kit) => {
  circlet({ color: 'metal', core: 'trim', full: true, wide: 0.01 })(kit);
  for (const [x, l, w] of [[0, 1, 0.05], [0.03, 0.82, 0.036], [-0.03, 0.86, 0.036]]) kit.strand([[x * 0.4, 1.68, -0.02], [x, 1.86, -0.08], [x * 1.8, 1.9, -0.24 * l - 0.04], [x * 2.6, 1.72, -0.4 * l], [x * 3, 1.72 - 0.34 * l, -0.42 * l]], w, 0.016, [0, 1, -0.3], 'trim', 'head', { profile: (t) => 0.4 + Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.75) - Math.max(0, t - 0.85) * 5, steps: 10, seg: 6 });
};

/** 半框目鏡：連到耳側的準星裝置 */
const visor = (kit) => {
  hoop(kit, [-0.046, 1.553, 0.142], 0.03, 0.006, 'metal', 'head', { seg: 14 });
  kit.blob([-0.046, 1.553, 0.14], [0.026, 0.026, 0.005], 'accent', 'head', { seg: 10, rows: 3 });
  kit.strand([[-0.078, 1.556, 0.134], [-0.115, 1.56, 0.08], [-0.132, 1.562, 0.02]], 0.011, 0.006, [-1, 0, 0.4], 'trim', 'head', { profile: () => 1, steps: 5, seg: 5 });
  kit.rock(onHead(-88, 2, 1.2), [0.02, 0.038, 0.034], 'trim', 'head', { seg: 6, turn: 0 });
  bar(kit, [onHead(-88, 14, 1.22), [-0.165, 1.66, -0.02], [-0.17, 1.76, -0.04]], 0.005, 'metal', 'head', { seg: 5 });
};
/** 月弧：腰後的大型弧刃 */
const crescent = (r, y, z, a0, a1, bind = 'hips', color = 'metal', w = 0.036) => custom((kit) => kit.strand(Array.from({ length: 11 }, (_, i) => { const a = a0 + (i / 10) * (a1 - a0); return [Math.sin(a) * r, y + Math.cos(a) * r, z]; }), w, 0.011, [0, 0, -1], color, bind, { profile: (t) => Math.sin(t * Math.PI) ** 0.8 + 0.03, steps: 15, seg: 5, flat: true }));

/** 物理屬性造型：金屬、皮帶、俐落直線 */
export const PHYSICAL_DESIGNS = {
  /** 31 亞瑟：剪裁筆挺的制服，單肩小披風 */
  arthur: outfit({
    sex: 'male', shoulder: 0.008, bulk: 1.0, scale: 1.03,
    hair: { fringe: 'part', sides: [1.43, 1.43], back: 'crop', shape: 'flowing', spread: 0.125, rise: 1.475 },
    parts: [base(), coat({ line: 'double', trim: 'trim' }), neckline(0.06, 'main', 'trim'), strap({ side: -1, color: 'boots' }), waist({ color: 'boots', kind: 'cross', size: 0.028 }), skirt({ n: 8, front: 0.2, back: 0.26, width: 0.078, spread: 0.05, stripe: 'trim', profile: 'square' }), arms({ kind: 'fit' }), gauntlets({ kind: 'cuff', color: 'main', trim: 'metal' }), legs({ top: 0.42, cuff: 'metal', stripe: 'trim' }), shoulders('dome', { sides: 'R', size: 0.82, color: 'metal', trim: 'trim' }), cape({ name: 'half', x: 0.14, length: 0.82, width: 0.11, color: 'accent', lining: 'trim', shape: 'square', flare: 2.1, z: 0.045, clasp: 'metal' }), rod({ from: [0.13, 1.0, 0.06], to: [0.19, 0.5, -0.24], r: 0.017, color: 'inner' })],
    weapon: sword({ shape: 'straight', width: 0.03, guard: 'cross', size: 0.8, glow: null }),
  }),
  /** 32 艾里斯：收攏的隼翼像斗篷披在背後 */
  iris: outfit({
    sex: 'male', bulk: 0.96, scale: 1.05,
    hair: { fringe: 'up', sides: [1.4, 1.4], back: 'slick', end: 1.36, flick: 0.01, extra: eyepatch(-1, 'inner') },
    parts: [base('inner'), coat({ line: 'slant', trim: 'trim' }), neckline(0.1, 'main', 'accent', { r: 1.14, flare: 0.03 }), waist({ color: 'boots', h: 0.03 }), skirt({ n: 9, front: 0.42, back: 0.5, width: 0.072, spread: 0.06, gap: 0.2, profile: 'point', lining: 'accent' }), arms({ kind: 'fit', palm: 'inner', tips: 'skin' }), gauntlets({ kind: 'plate', sides: 'L', color: 'boots', trim: 'metal' }), legs({ top: 0.4, cuff: null }), wings({ kind: 'feather', size: 1.05, fold: true, n: 6, color: 'accent', alt: 'boots', y: 1.27 }), quiver({ at: 'hip', arrows: 'accent' })],
    weapon: bowOf({ shape: 'long', color: 'boots', deco: 'blade', decoColor: 'metal', glow: null }), hand: 'left',
  }),
  /** 33 霍爾：銀甲纏紅布的沙場老將 */
  hal: outfit({
    sex: 'male', shoulder: 0.046, bulk: 1.26, armBulk: 1.32, legBulk: 1.13, neckSize: 0.048, scale: 1.07,
    hair: { fringe: 'crest', sides: [null, null], back: 'slick', end: 1.42, extra: several(beard('full'), plume) },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'metal', ridge: 'metal', lames: 2, lameColor: 'main', grow: 0.016 }), sash({ color: 'trim', side: 1, length: 0.62, width: 0.055 }), hem([[0, 180], [0.44, 0.5], { width: 0.09, color: 'trim', profile: 'point' }]), tassets({ az: [44, 84, 276, 316], length: 0.26, color: 'main', stripe: 'metal' }), arms({ kind: 'fit', color: 'inner', trim: null, size: 1.22, palm: 'boots', tips: 'boots' }), gauntlets({ kind: 'plate', color: 'main', trim: 'metal' }), legs({ top: 0.36, cuff: null, foot: 1.18 }), greaves({ color: 'main', trim: null, thigh: true, knee: 'plate' }), shoulders('stack', { size: 1.55, color: 'main', trim: 'metal' }), cape({ name: 'half', x: -0.13, length: 1.06, width: 0.13, color: 'trim', lining: 'boots', shape: 'ragged', flare: 1.8, clasp: 'metal' })],
    weapon: greatsword({ shape: 'broad', width: 0.1, guard: 'disc', size: 1.6, glow: null, tip: 0.8, trim: 'metal' }),
  }),
  /** 34 西洛：腰後一彎大月刃，單邊長飄帶 */
  silo: outfit({
    sex: 'male', shoulder: -0.002, bulk: 0.93, armBulk: 0.95, legBulk: 0.96,
    hair: { fringe: 'veilL', sides: [1.36, 1.41], back: 'wolf', end: 1.24, spread: 0.155, extra: pin('moon', { az: 68, el: 30, size: 0.036 }) },
    parts: [base('inner'), coat({ bottom: 1.1, line: 'cross', trim: 'trim' }), neckline(0.05, 'main', 'trim', { flare: 0.016 }), waist({ color: 'trim', h: 0.022, kind: 'moon', size: 0.03 }), waist({ color: 'boots', y: 0.915, h: 0.03, grow: 1.04, buckle: null }), arms({ kind: 'short', palm: 'inner', tips: 'inner' }), gauntlets({ kind: 'wrap', color: 'boots', trim: 'trim' }), legs({ kind: 'legs', top: 0.34, cuff: 'metal', thigh: 'metal', strapped: true }), crescent(0.33, 1.04, -0.18, 1.2, 5.0), ribbons({ sides: 'R', color: 'trim', from: 1.28, length: 1.1, width: 0.05, spread: 0.36, tip: 'accent' })],
    weapon: dagger({ shape: 'saber', width: 0.03, bend: 0.17, guard: 'none', glow: null }), offhand: dagger({ shape: 'saber', width: 0.03, bend: 0.17, guard: 'none', glow: null }),
  }),
  /** 35 諾爾：目鏡、方正的戰術外套與背箱 */
  nor: outfit({
    sex: 'male', shoulder: 0.006, bulk: 1.02, scale: 1.02,
    hair: { fringe: 'short', sides: [1.45, 1.45], back: 'crop', spread: 0.118, rise: 1.5, shape: 'flowing', extra: visor },
    parts: [base('inner'), coat({ line: 'tech', trim: 'trim', add: 0.008 }), neckline(0.075, 'trim', 'accent', { r: 1.14 }), harness({ color: 'trim' }), waist({ color: 'boots', kind: 'scope', buckle: 'accent' }), hem([[48, 84, 276, 312], 0.24, { width: 0.07, profile: 'square', stripe: 'trim', thick: 0.01, flat: true }]), arms({ kind: 'fit' }), gauntlets({ kind: 'tech', color: 'trim' }), legs({ top: 0.34, cuff: 'trim', heel: false, foot: 1.08, thigh: 'boots' }), greaves({ color: 'trim', trim: 'accent', shin: false }), shoulders('tech', { size: 1.1, color: 'main', trim: 'trim', core: 'accent' }), pack('box', { size: 1.0, color: 'trim', trim: 'metal', core: 'accent', y: 1.22 }),
      // 斜背在後的長管狙擊槍
      rod({ from: [0.2, 0.74, -0.26], to: [-0.2, 1.42, -0.27], r: 0.026, color: 'trim', caps: 'metal', bind: 'chest' }), rod({ from: [-0.19, 1.4, -0.27], to: [-0.46, 1.86, -0.28], r: 0.014, color: 'metal', caps: 'trim', bind: 'chest' }),
      // 右肩上的懸臂瞄準鏡
      rod({ from: [-0.12, 1.3, -0.2], to: [-0.27, 1.62, -0.1], r: 0.014, color: 'metal', caps: 'trim', bind: 'chest' }), custom((kit) => { kit.rock([-0.285, 1.655, -0.03], [0.042, 0.042, 0.1], 'trim', 'chest', { seg: 8, turn: 0 }); kit.blob([-0.285, 1.655, 0.07], [0.03, 0.03, 0.012], 'accent', 'chest', { seg: 9, rows: 4 }); })],
    weapon: pistol({ body: 'long', color: 'trim', trim: 'metal', glow: 'accent' }),
  }),
  /** 36 格倫：整張獸皮披在背上，頂著一道銀灰硬鬃 */
  glen: outfit({
    sex: 'male', shoulder: 0.058, bulk: 1.36, armBulk: 1.52, legBulk: 1.17, neckSize: 0.054, scale: 1.08,
    hair: { fringe: 'crest', sides: [null, null], back: 'spikes', size: 1.7, tilt: 26, n: 8, extra: several(beard('long'), paint([[-0.1, 1.53, 0.084], [-0.05, 1.525, 0.119], [0, 1.53, 0.131], [0.05, 1.525, 0.119], [0.1, 1.53, 0.084]], 'trim', 0.009)) },
    parts: [base('skin'), harness({ color: 'boots' }), crest('chevron', { size: 0.045, lift: 0.014, y: 1.2 }), waist({ color: 'boots', h: 0.062, kind: 'chevron', size: 0.046 }), waist({ color: 'trim', y: 1.02, h: 0.036, buckle: null }), hem([[0], 0.5, { width: 0.09, color: 'trim', profile: 'point', stripe: 'metal' }], [[46, 88, 132, 228, 272, 314], 0.36, { width: 0.085, color: 'main', profile: 'point', thick: 0.012, flat: true, stripe: 'trim' }]), arms({ kind: 'bare', size: 1.36, palm: 'boots' }), gauntlets({ kind: 'claw', color: 'main', trim: 'trim' }), legs({ flare: 0.012, top: 0.36, cuff: 'light', heel: false, foot: 1.26 }), shoulders('fur', { size: 1.7, color: 'metal', trim: 'boots' }), cape({ length: 0.8, width: 0.19, color: 'metal', lining: 'boots', shape: 'ragged', flare: 1.25, clasp: 'trim' }),
      // 背上交叉的兩支投矛
      ...[1, -1].flatMap((s) => [rod({ from: [-0.26 * s, 0.86, -0.25], to: [0.34 * s, 1.86, -0.27], r: 0.014, color: 'boots', caps: 'trim', bind: 'chest' }), custom((kit) => kit.strand([[0.335 * s, 1.85, -0.27], [0.37 * s, 1.91, -0.27], [0.42 * s, 2.0, -0.27]], 0.034, 0.012, [0, 0, -1], 'metal', 'chest', { profile: (t) => 1.15 - t * 1.1, steps: 3, seg: 4, flat: true }))])],
    weapon: axe({ head: 'double', size: 1.3, color: 'main', trim: 'trim', core: null }),
  }),
  /** 67 艾莉絲：黑白長制服與軍帽，銀帶從肩垂到膝 */
  alice: outfit({
    sex: 'female', bulk: 0.98, scale: 1.04,
    hair: { fringe: 'left', sides: [1.3, 1.3], back: 'long', shape: 'blunt', end: 0.76, spread: 0.095, z: 0.004, extra: hat('cap', { color: 'trim', band: 'metal', emblem: 'cross' }) },
    parts: [base('main'), coat({ line: 'slant', trim: 'trim' }), neckline(0.06, 'trim', 'metal'), corset({ color: 'trim', lace: 'metal' }), waist({ color: 'metal', h: 0.02, kind: 'cross' }), skirt({ n: 10, front: 0.56, back: 0.6, width: 0.07, spread: 0.08, color: 'main', alt: 'trim', gap: 0.04, profile: 'square' }), arms({ kind: 'fit', trim: 'metal' }), gauntlets({ kind: 'cuff', color: 'trim', trim: 'metal' }), legs({ kind: 'legs', top: 0.44, cuff: 'metal' }), shoulders('knot', { sides: 'R', size: 1.2, color: 'metal', trim: 'accent' }), ribbons({ sides: 'L', color: 'metal', from: 1.3, x: 0.1, length: 0.82, width: 0.028, spread: 0.1, tip: 'accent' })],
    weapon: sword({ shape: 'saber', width: 0.024, bend: 0.03, guard: 'basket', glow: null }),
  }),
  /** 68 薇妮：馴鷹手套、耳羽、破舊短斗篷 */
  winnie: outfit({
    sex: 'female', bulk: 0.97, legBulk: 0.99, scale: 1.0,
    hair: { fringe: 'choppy', sides: [1.38, 1.38], back: 'braid', end: 0.8, width: 0.04, side: 0.3, tie: 'accent', extra: earwings({ n: 3, length: 0.17, color: 'accent', alt: 'trim', rise: 0.35, sides: [1] }) },
    parts: [base('inner'), coat({ bottom: 1.04, line: 'vee', trim: 'trim' }), mantle({ color: 'main', trim: 'accent', length: 0.24, back: 0.2, n: 12, shape: 'point', spread: 0.04 }), waist({ color: 'boots', h: 0.032 }), hem([[50, 90, 130, 230, 270, 310], 0.24, { width: 0.056, profile: 'leaf', lining: 'accent' }]), arms({ kind: 'bare', palm: 'boots' }), gauntlets({ kind: 'claw', sides: 'L', color: 'boots', trim: 'metal' }), gauntlets({ kind: 'wrap', sides: 'R', color: 'boots', trim: 'trim' }), legs({ kind: 'legs', shorts: 'main', top: 0.42, cuff: 'boots', strapped: true }), quiver({ arrows: 'accent', color: 'boots' })],
    weapon: bowOf({ shape: 'recurve', color: 'accent', deco: 'blade', decoColor: 'metal', glow: null }), hand: 'left',
  }),
  /** 69 凱莉：方塊肩甲浮在肩上，背後半輪朝陽 */
  carrie: outfit({
    sex: 'female', shoulder: 0.024, bulk: 1.09, armBulk: 1.12, legBulk: 1.05, scale: 1.05,
    hair: { fringe: 'part', sides: [1.4, 1.4], back: 'pony', at: [1.69, -0.1], end: 0.84, width: 0.045, shape: 'wavy', arch: 0.09, tie: 'trim', extra: circlet({ kind: 'sun', wide: 0.009, color: 'trim' }) },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'trim', ridge: 'trim' }), waist({ color: 'trim', kind: 'sun', size: 0.034 }), skirt({ n: 9, front: 0.28, back: 0.46, width: 0.076, spread: 0.09, color: 'trim', lining: 'inner', profile: 'point', stripe: 'metal' }), tassets({ az: [70, 290], length: 0.2, color: 'main', stripe: 'trim', profile: 'square' }), arms({ kind: 'fit', color: 'inner', trim: null }), gauntlets({ kind: 'plate', color: 'main' }), legs({ kind: 'legs', top: 0.45, cuff: 'trim' }), greaves({ color: 'main', knee: 'plate' }), shoulders('block', { size: 1.25, color: 'main', trim: 'trim' }), floaters('cube', [[0.34, 1.52, -0.02, 0.04], [0.42, 1.4, -0.06, 0.03]], { color: 'main', core: 'trim' }),
      custom((kit) => { for (let i = 0; i < 9; i++) { const a = -1.45 + (i / 8) * 2.9; const r = i % 2 ? 0.36 : 0.44; kit.strand([[Math.sin(a) * 0.19, 1.24 + Math.cos(a) * 0.19, -0.19], [Math.sin(a) * r * 0.75, 1.24 + Math.cos(a) * r * 0.75, -0.2], [Math.sin(a) * r, 1.24 + Math.cos(a) * r, -0.2]], 0.026, 0.007, [0, 0, -1], i % 2 ? 'metal' : 'trim', 'chest', { profile: (t) => 1.1 - t * 1.06, steps: 3, seg: 4, flat: true }); } }), crescent(0.18, 1.24, -0.19, -1.7, 1.7, 'chest', 'metal', 0.02)],
    weapon: greatsword({ shape: 'fork', width: 0.078, guard: 'cross', size: 1.5, glow: 'trim', tip: 0.82 }),
  }),
  /** 70 米蕾：短和服、寬袖、腰後大結與低束長髮 */
  mirei: outfit({
    sex: 'female', bulk: 0.95, legBulk: 0.97, scale: 0.99,
    hair: { fringe: 'blunt', sides: [1.34, 1.34], back: 'pony', at: [1.44, -0.15], end: 0.7, width: 0.052, arch: 0, n: 5, tie: 'accent', extra: several(pin('moon', { az: -68, el: 34, size: 0.044 }), (kit) => bar(kit, [onHead(-120, 40, 1.35), onHead(-90, 46, 1.3), onHead(-55, 40, 1.42)], 0.005, 'metal', 'head', { seg: 5 })) },
    parts: [base('main'), coat({ line: 'cross', trim: 'trim' }), waist({ color: 'trim', y: 0.97, h: 0.085, buckle: null }), waist({ color: 'accent', y: 1.0, h: 0.016, grow: 1.04, buckle: null }), skirt({ n: 9, front: 0.2, back: 0.24, width: 0.075, spread: 0.06, lining: 'trim', profile: 'square', y: 0.98 }), arms({ kind: 'wide', length: 0.86 }), legs({ kind: 'skin', top: 0.3, cuff: 'trim', sock: 0.64, heel: false }), bow({ color: 'trim', size: 1.35, y: 1.03, tails: 0.56, tip: 'accent' })],
    weapon: dagger({ shape: 'saber', width: 0.021, bend: 0.06, guard: 'disc', size: 0.6, glow: null }), offhand: dagger({ shape: 'saber', width: 0.021, bend: 0.06, guard: 'disc', size: 0.6, glow: null }),
  }),
  /** 71 艾可：過大的外套、兔耳似的天線耳機 */
  aiko: outfit({
    sex: 'female', bulk: 0.94, legBulk: 0.96, scale: 0.95,
    hair: { fringe: 'right', sides: [1.4, 1.4], back: 'bob', shape: 'spike', end: 1.41, out: 0.045, extra: several(headset({ color: 'trim', core: 'accent', antenna: 0.24, size: 1.25 }), pin('star', { az: 40, el: 44, size: 0.034, color: 'accent' })) },
    parts: [base('trim'), coat({ line: 'tech', bottom: 1.0, add: 0.016, trim: 'accent' }), neckline(0.07, 'main', 'accent', { r: 1.26, flare: 0.02 }), arms({ kind: 'puff', trim: null, length: 0.9, palm: 'inner' }), arms({ kind: 'loose', trim: 'accent', length: 0.88, noHand: true }), waist({ color: 'boots', h: 0.03, kind: 'star', buckle: 'accent' }), skirt({ n: 8, front: 0.15, back: 0.18, width: 0.074, spread: 0.07, color: 'trim', stripe: 'accent' }), legs({ kind: 'legs', top: 0.26, cuff: 'accent', heel: false, foot: 1.2, sock: null }), custom((kit) => { for (const [x, y, r] of [[0.34, 1.34, 0.06], [-0.36, 1.12, 0.05], [0.3, 0.98, 0.042], [-0.3, 1.5, 0.045]]) motif(kit, 'star', [x, y, -0.12], r, { color: 'accent', core: 'light' }); }), harness({ color: 'accent' })],
    weapon: pistol({ body: 'boxy', color: 'main', trim: 'accent' }),
  }),
};
