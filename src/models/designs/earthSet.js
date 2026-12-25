import { axe, bowOf, dagger, greatsword, pistol, sword } from '../kit/arsenal.js';
import { onHead } from '../kit/hair.js';
import { circlet, earrings, goggles, hat, headband, horns, pin, several } from '../kit/headgear.js';
import { arms, base, cape, coat, corset, cowl, crest, cuirass, custom, floaters, gauntlets, greaves, harness, hem, legs, mantle, motif, neckline, pack, quiver, ribbons, rod, sash, shoulders, skirt, strap, tassets, waist, wings } from '../kit/parts.js';
import { outfit } from '../kit/outfit.js';
import { bar, hoop } from '../kit/wear.js';
import { beard, paint } from './shared.js';

const RAD = Math.PI / 180;
/** 商人的頭巾：層層纏繞，前方一顆寶石、後方垂布 */
const turban = (kit) => {
  for (let i = 0; i < 4; i++) kit.strand(Array.from({ length: 15 }, (_, k) => { const az = -180 + (k / 14) * 360 + i * 25; return onHead(az, 30 + i * 13 + Math.sin(az * RAD + i) * 9, 1.27 - i * 0.02); }), 0.034, 0.03, (c) => [c[0], (c[1] - 1.56) * 0.7, c[2]], i % 2 ? 'trim' : 'light', 'head', { profile: () => 1, steps: 14, seg: 6, caps: false });
  kit.blob([0, 1.715, -0.01], [0.085, 0.045, 0.085], 'trim', 'head', { seg: 12, rows: 5 });
  motif(kit, 'gem', onHead(0, 42, 1.42), 0.026, { bind: 'head' });
  kit.strand([[0.03, 1.62, -0.14], [0.05, 1.5, -0.19], [0.04, 1.36, -0.19]], 0.04, 0.005, [0, 0, -1], 'light', 'head', { profile: (t) => 0.7 + t * 0.6, steps: 5, seg: 5 });
};
/** 腰間一排爆破筒 */
const charges = custom((kit) => { for (const az of [-70, -48, -26, 26, 48, 70]) { const [x, z] = [Math.sin(az * RAD) * 0.142, Math.cos(az * RAD) * 0.118]; bar(kit, [[x, 0.9, z], [x, 0.94, z], [x, 0.985, z]], 0.014, 'trim', 'hips', { out: [0, 0, 1], seg: 7, steps: 2 }); kit.blob([x, 0.998, z], [0.009, 0.013, 0.009], 'glow', 'hips', { seg: 6, rows: 3 }); } });
/** 機械巨手：包住右前臂 */
const machineArm = custom((kit, b) => {
  const { x, F, H, ring: R } = b.arm('R');
  kit.loft([R(0.88, 0.05), R(0.884, 0.082, 0.088), R(0.98, 0.088, 0.094), R(1.06, 0.07, 0.074), R(1.064, 0.05)], 'main', F, { seg: 8, flat: true });
  for (const y of [0.9, 1.03]) kit.loft([R(y, 0.07), R(y + 0.002, 0.092, 0.098), R(y + 0.02, 0.092, 0.098), R(y + 0.022, 0.07)], 'metal', F, { seg: 8, flat: true });
  hoop(kit, [x(0.97) - 0.092, 0.97, 0], 0.036, 0.009, 'accent', F, { plane: 'x', seg: 14 });
  kit.blob([x(0.97) - 0.09, 0.97, 0], [0.012, 0.026, 0.026], 'glow', F, { seg: 8, rows: 4 });
  for (const z of [0.045, -0.045]) bar(kit, [[x(1.04) - 0.02, 1.05, z], [x(1.1) - 0.05, 1.12, z * 1.2], [x(1.18), 1.2, z]], 0.011, 'metal', F, { seg: 5 });
  kit.rock([x(0.86) - 0.042, 0.85, 0], [0.018, 0.034, 0.046], 'metal', H, { seg: 6 });
});

/** 土屬性造型：大塊面、切角、疊層 */
export const EARTH_DESIGNS = {
  /** 25 奎恩：厚重披肩與左臂一整塊的岩甲 */
  quinn: outfit({
    sex: 'male', shoulder: 0.034, bulk: 1.2, armBulk: 1.26, legBulk: 1.1, neckSize: 0.046, scale: 1.05,
    hair: { fringe: 'up', sides: [null, null], back: 'crop', spread: 0.118, rise: 1.49, shape: 'flowing', extra: circlet({ color: 'metal', wide: 0.009 }) },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'metal', lames: 1 }), crest('peak', { size: 0.045, lift: 0.03, color: 'trim' }), waist({ color: 'boots', h: 0.04, kind: 'peak' }), tassets({ az: [34, 326], length: 0.3, profile: 'square', stripe: 'trim' }), hem([[90, 130, 180, 230, 270], 0.52, { width: 0.09, color: 'accent', profile: 'square', lining: 'inner', spread: 0.12 }]), arms({ kind: 'fit', color: 'inner', trim: null, size: 1.16 }), gauntlets({ kind: 'plate' }), legs({ top: 0.38, cuff: null, foot: 1.14 }), greaves({ color: 'main', knee: 'round' }), mantle({ color: 'accent', trim: 'trim', length: 0.27, back: 0.16, n: 11, spread: 0.06, open: 0.6 }), shoulders('rock', { sides: 'L', size: 1.9, color: 'main', trim: 'metal' })],
    weapon: sword({ shape: 'broad', width: 0.042, guard: 'cross', size: 0.85 }),
  }),
  /** 26 艾瑟：背後晶翼的貴公子 */
  aisa: outfit({
    sex: 'male', bulk: 0.95, scale: 1.04,
    hair: { fringe: 'right', sides: [1.36, 1.36], back: 'wolf', end: 1.12, spread: 0.18, extra: several(pin('gem', { az: 64, el: 28, size: 0.034 }), earrings('gem', { size: 0.018 })) },
    parts: [base('accent'), coat({ line: 'double', back: true }), neckline(0.08, 'main', 'metal', { flare: 0.024, r: 1.08 }), waist({ color: 'trim', kind: 'gem' }), skirt({ n: 9, front: 0.4, back: 0.62, width: 0.07, spread: 0.09, gap: 0.24, lining: 'accent', stripe: 'trim', profile: 'point' }), arms({ kind: 'fit' }), gauntlets({ kind: 'cuff', color: 'main', trim: 'metal' }), legs({ kind: 'legs', top: 0.46, cuff: 'metal' }), wings({ kind: 'crystal', size: 1.02, color: 'light', alt: 'metal', n: 5 }), quiver({ at: 'hip', arrows: 'glow' })],
    weapon: bowOf({ shape: 'angular', deco: 'crystal', decoColor: 'glow' }), hand: 'left',
  }),
  /** 28 凱：沙漠裝束，燈籠褲與大片金腰帶 */
  kai: outfit({
    sex: 'male', shoulder: 0.004, bulk: 0.98, armBulk: 1.06,
    hair: { fringe: 'choppy', sides: [1.42, 1.42], back: 'crop', spread: 0.18, rise: 1.45, extra: headband({ color: 'accent', tails: 0.34, el: 34 }) },
    parts: [base('skin'), coat({ bottom: 1.12, line: 'vee', color: 'main' }), cowl({ color: 'accent', layers: 2, r: 0.108 }), sash({ color: 'trim', side: 1, length: 0.46, width: 0.045 }), hem([[0, 180], [0.5, 0.56], { width: 0.075, color: 'accent', stripe: 'trim', profile: 'square' }]), arms({ kind: 'bare', palm: 'boots' }), gauntlets({ kind: 'wrap', color: 'light', trim: 'accent' }), legs({ flare: 0.046, top: 0.22, cuff: 'trim', heel: false }), strap({ side: -1 }), shoulders('crystal', { sides: 'R', size: 0.95, color: 'boots' })],
    weapon: dagger({ shape: 'saber', width: 0.032, bend: 0.13, guard: 'cross', size: 0.5, color: 'trim' }), offhand: dagger({ shape: 'saber', width: 0.032, bend: 0.13, guard: 'cross', size: 0.5, color: 'trim' }),
  }),
  /** 29 奧利：頭巾、敞開的長袍、滿身小袋 */
  oli: outfit({
    sex: 'male', shoulder: 0.002, bulk: 1.0, scale: 1.02,
    hair: { fringe: 'lone', sides: [1.4, 1.4], back: 'crop', shape: 'flowing', spread: 0.145, rise: 1.42, extra: several(turban, beard('goatee'), earrings('gem', { size: 0.016 })) },
    parts: [base('main'), coat({ line: 'cross', color: 'main' }), sash({ color: 'accent', side: -1, length: 0.3, width: 0.036 }), waist({ color: 'metal', y: 0.976, h: 0.014, grow: 1.08, kind: 'sun', size: 0.032 }), skirt({ n: 10, front: 0.62, back: 0.7, width: 0.075, spread: 0.15, gap: 0.2, lining: 'accent', stripe: 'trim', profile: 'square' }), arms({ kind: 'wide', length: 0.93, palm: 'skin' }), legs({ flare: 0.02, top: 0.24, cuff: 'trim', heel: false }), strap({ color: 'boots', pouches: 3 }), floaters('gem', [[0.4, 1.12, 0.02, 0.03], [0.36, 0.92, -0.12, 0.036]]),
      // 行商的背架：三捲織毯
      ...[[1.36, 0.34, 'accent', 0.052], [1.24, 0.29, 'trim', 0.058], [1.47, 0.25, 'light', 0.04]].map(([y, w, color, r]) => rod({ from: [-w, y, -0.2], to: [w, y + 0.02, -0.2], r, color, caps: 'metal', bind: 'chest' }))],
    weapon: pistol({ body: 'flint', color: 'boots', trim: 'metal', grip: 'boots' }),
  }),
  /** 30 塔洛：兩座小山似的岩肩，背上馱著石頭 */
  taro: outfit({
    sex: 'male', shoulder: 0.07, bulk: 1.5, armBulk: 1.66, legBulk: 1.24, neckSize: 0.058, scale: 1.1,
    hair: { fringe: 'short', sides: [null, null], back: 'crop', spread: 0.115, rise: 1.51, extra: beard('long') },
    parts: [base('inner'), harness({ color: 'boots' }), crest('peak', { size: 0.07, lift: 0.014, y: 1.2, color: 'trim' }), waist({ color: 'boots', h: 0.06, kind: 'peak', size: 0.05 }), tassets({ az: [0, 40, 80, 120, 180, 240, 280, 320], length: 0.3, width: 0.085, thick: 0.02, stripe: 'glow', profile: 'point' }), arms({ kind: 'bare', size: 1.45, palm: 'boots' }), gauntlets({ kind: 'plate', color: 'main', trim: 'trim' }), legs({ top: 0.34, cuff: 'boots', heel: false, foot: 1.2 }), greaves({ color: 'main', trim: 'glow', knee: 'round' }), shoulders('rock', { size: 2.0, color: 'main', trim: 'accent' }),
      custom((kit) => { for (const [x, y, z, r] of [[0, 1.34, -0.2, 0.11], [-0.11, 1.2, -0.17, 0.085], [0.12, 1.22, -0.18, 0.08], [0.02, 1.08, -0.16, 0.08]]) kit.rock([x, y, z], [r, r * 0.95, r * 0.8], y > 1.3 ? 'accent' : 'main', 'chest', { seg: 7, turn: x * 9 }); })],
    weapon: axe({ head: 'hammer', size: 1.45, color: 'accent', trim: 'metal' }),
  }),
  /** 61 艾蓮：聖騎士的長罩袍與垂在胸前的粗辮 */
  elen: outfit({
    sex: 'female', shoulder: 0.014, bulk: 1.04, scale: 1.03,
    hair: { fringe: 'part', sides: [1.4, 1.4], back: 'braid', front: true, side: -1, end: 1.0, width: 0.056, tie: 'trim', extra: circlet({ kind: 'cross', wide: 0.008 }) },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'metal', flat: false }), crest('gem', { size: 0.036, lift: 0.028 }), neckline(0.04, 'metal', null), waist({ color: 'metal', kind: 'cross' }), hem([[-14, 14], 0.66, { width: 0.06, color: 'main', stripe: 'trim', profile: 'square', lining: 'trim' }], [[62, 298], 0.3, { width: 0.075, color: 'metal', thick: 0.012, flat: true, profile: 'point' }], [[112, 146, 180, 214, 248], 0.66, { width: 0.075, color: 'main', lining: 'trim', profile: 'square', spread: 0.08 }]), arms({ kind: 'fit', color: 'inner', trim: null }), gauntlets({ kind: 'plate' }), legs({ kind: 'legs', top: 0.44, cuff: 'metal' }), greaves({ knee: 'plate' }), shoulders('dome', { size: 1.12, color: 'metal', trim: 'trim' }), cape({ length: 0.42, width: 0.16, color: 'trim', lining: 'main', shape: 'round', flare: 1.5 }),
      // 背後的誓約之旗
      rod({ from: [-0.1, 0.96, -0.2], to: [-0.16, 2.02, -0.25], r: 0.013, color: 'metal', caps: 'trim', bind: 'chest' }), custom((kit) => { for (const [i, l] of [[0, 0.36], [1, 0.42], [2, 0.38]]) kit.strand([[-0.2 - i * 0.085, 1.97, -0.245], [-0.205 - i * 0.087, 1.97 - l * 0.5, -0.27 - (i % 2) * 0.012], [-0.2 - i * 0.092, 1.97 - l, -0.255]], 0.047, 0.005, [0, 0, -1], (t) => (t > 0.86 ? 'trim' : 'main'), 'chest', { profile: (t) => 1 - Math.max(0, t - 0.86) * 4, steps: 5, seg: 5 }); motif(kit, 'cross', [-0.285, 1.8, -0.285], 0.055, { color: 'trim', bind: 'chest', face: 'back' }); })],
    weapon: sword({ shape: 'leaf', width: 0.034, guard: 'cross', size: 1.05 }),
  }),
  /** 62 薇琪：花瓣裙、寬簷草帽與一對小辮 */
  vicky: outfit({
    sex: 'female', bulk: 0.96, scale: 0.98,
    hair: { fringe: 'blunt', sides: [1.41, 1.41], back: 'twin', at: [0.105, 1.45, -0.07], end: 1.08, width: 0.036, braid: true, flare: 0.03, tie: 'accent', extra: several(hat('wide', { color: 'accent', band: 'trim' }), pin('rose', { az: 58, el: 52, r: 1.42, size: 0.05, color: 'light' })) },
    parts: [base('main'), coat({ line: 'center' }), corset({ color: 'legs', lace: 'light' }), skirt({ n: 9, front: 0.42, back: 0.5, width: 0.075, spread: 0.2, color: 'main', alt: 'accent', profile: 'leaf', stripe: 'trim' }), arms({ kind: 'puff' }), legs({ kind: 'skin', top: 0.32, cuff: 'light', sock: null }), shoulders('petal', { size: 0.85, color: 'light', trim: 'accent' }), quiver({ arrows: 'glow', color: 'legs' }), floaters('gem', [[0.24, 0.94, 0.12, 0.022], [0.3, 0.72, -0.02, 0.028]], { bind: 'hips' })],
    weapon: bowOf({ shape: 'winged', color: 'legs', deco: 'crystal', decoColor: 'glow' }), hand: 'left',
  }),
  /** 63 塔莉：頭上一對石角，斗篷像山稜 */
  tali: outfit({
    sex: 'female', shoulder: 0.018, bulk: 1.1, armBulk: 1.14, legBulk: 1.07, scale: 1.02,
    hair: { fringe: 'choppy', sides: [1.3, 1.3], back: 'mane', spread: 0.25, end: 1.2, extra: several(horns({ length: 0.13, back: 0.15, out: 1.2, az: 60, el: 40, thick: 0.03, color: 'metal' }), pin('leaf', { az: 60, el: 26, size: 0.045, color: 'accent' })) },
    parts: [base('inner'), mantle({ color: 'main', trim: 'accent', length: 0.36, back: 0.08, n: 9, spread: 0.13, shape: 'point', open: 1.1 }), crest('peak', { size: 0.04, y: 1.13, lift: 0.01 }), waist({ color: 'boots', h: 0.05, kind: 'leaf', size: 0.034 }), skirt({ n: 8, front: 0.3, back: 0.38, width: 0.08, spread: 0.08, color: 'accent', alt: 'main', profile: 'point' }), arms({ kind: 'bare', size: 1.1, palm: 'boots' }), gauntlets({ kind: 'wrap', color: 'boots', trim: 'trim' }), legs({ kind: 'legs', top: 0.4, cuff: 'light', heel: false, foot: 1.12, thigh: 'trim' }), greaves({ sides: 'L', color: 'metal', knee: 'round' })],
    weapon: greatsword({ shape: 'crystal', width: 0.092, guard: 'none', color: 'accent', grip: 'boots', glow: 'glow' }),
  }),
  /** 64 莉可：護目鏡、爆破筒腰帶、背後引線鼓 */
  rico: outfit({
    sex: 'female', bulk: 0.95, legBulk: 0.98, scale: 0.97,
    hair: { fringe: 'left', sides: [1.33, 1.43], back: 'bob', end: 1.42, out: 0.005, slope: 0.05, shape: 'spike', extra: goggles({ color: 'boots', lens: 'glow' }) },
    parts: [base('inner'), coat({ bottom: 1.13, line: 'slant', add: 0.008 }), neckline(0.045, 'trim', null, { r: 1.16 }), harness({ color: 'boots' }), waist({ color: 'boots', h: 0.03 }), charges, arms({ kind: 'short', palm: 'boots' }), gauntlets({ kind: 'cuff', color: 'boots', trim: 'trim' }), legs({ kind: 'skin', shorts: 'main', top: 0.34, sock: null, cuff: 'trim', heel: false, foot: 1.14, thigh: 'boots' }), pack('drum', { size: 1.3, color: 'boots', trim: 'trim', y: 1.16 }), ribbons({ sides: 'L', from: 1.1, x: 0.09, length: 1.0, width: 0.017, spread: 0.36, color: 'trim', tip: 'glow' }), shoulders('tech', { sides: 'R', size: 1.2, color: 'boots', trim: 'trim' })],
    weapon: dagger({ shape: 'needle', width: 0.03, bend: 0, guard: 'shard', size: 0.5, color: 'glow' }), offhand: dagger({ shape: 'needle', width: 0.03, bend: 0, guard: 'shard', size: 0.5, color: 'glow' }),
  }),
  /** 65 艾妲：背上齒輪、右臂一具機械巨手 */
  ada: outfit({
    sex: 'female', scale: 1.0,
    hair: { fringe: 'right', sides: [1.4, 1.4], back: 'pony', at: [1.67, -0.12], end: 1.14, width: 0.052, shape: 'wavy', arch: 0.07, tie: 'trim', extra: pin('gear', { az: 66, el: 32, size: 0.042, color: 'trim' }) },
    parts: [base('inner'), coat({ line: 'tech', bottom: 1.03 }), neckline(0.055, 'main', 'trim'), waist({ color: 'boots', kind: 'gear', size: 0.036, buckle: 'trim' }), skirt({ n: 8, front: 0.26, back: 0.42, width: 0.078, spread: 0.1, gap: 0.16, profile: 'square', stripe: 'trim' }), arms({ kind: 'loose' }), machineArm, legs({ kind: 'legs', top: 0.4, cuff: 'trim', stripe: 'trim' }), strap({ color: 'accent', side: -1, pouches: 1 }), pack('gear', { size: 1.15, color: 'trim', trim: 'metal', y: 1.24 })],
    weapon: pistol({ body: 'twin', color: 'metal', trim: 'trim' }),
  }),
  /** 66 瑪格：袖子綁在腰上的工頭，單邊岩肩 */
  marg: outfit({
    sex: 'female', shoulder: 0.026, bulk: 1.16, armBulk: 1.3, legBulk: 1.1, scale: 1.05,
    hair: { fringe: 'crest', sides: [1.44, 1.44], back: 'slick', end: 1.42, flick: 0.02, extra: several(headband({ color: 'trim', tails: 0.16 }), paint([[-0.09, 1.505, 0.092], [-0.055, 1.5, 0.117], [-0.03, 1.507, 0.127]], 'boots', 0.007)) },
    parts: [base('inner'), coat({ bottom: 1.1, line: 'vee', color: 'main', trim: 'metal' }), sash({ color: 'accent', side: 1, length: 0.5, width: 0.05 }), hem([[108, 144, 180, 216, 252], [0.4, 0.46, 0.48, 0.46, 0.4], { width: 0.075, color: 'accent', profile: 'square', stripe: 'metal' }]), arms({ kind: 'bare', size: 1.2, palm: 'boots', tips: 'boots' }), gauntlets({ kind: 'plate', color: 'main', trim: 'metal' }), legs({ flare: 0.016, top: 0.32, cuff: 'metal', heel: false, foot: 1.18 }), greaves({ color: 'main', trim: 'metal', shin: false, knee: 'plate' }), shoulders('rock', { sides: 'R', size: 1.5, color: 'main', trim: 'metal' }), strap({ side: 1, pouches: 2 })],
    weapon: axe({ head: 'bearded', size: 1.3, color: 'main', trim: 'metal' }),
  }),
};
