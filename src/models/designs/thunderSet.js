import { axe, dagger, bowOf, greatsword, pistol, sword } from '../kit/arsenal.js';
import { circlet, earrings, earwings, goggles, hat, headband, horns, pin, several } from '../kit/headgear.js';
import { arms, base, cape, coat, corset, crest, cuirass, custom, gauntlets, greaves, halo, harness, hem, legs, mantle, motif, neckline, pack, quiver, ribbons, rod, scarf, shoulders, skirt, strap, tassets, waist } from '../kit/parts.js';
import { outfit } from '../kit/outfit.js';
import { beard } from './shared.js';

/** 雷屬性造型：鋸齒、斷線、尖角 */
export const THUNDER_DESIGNS = {
  /** 07 凜夜：高領、單側長披風、腰間的刀鞘 */
  rinya: outfit({
    sex: 'male', shoulder: 0, bulk: 0.96, scale: 1.02,
    hair: { fringe: 'veil', sides: [1.38, 1.38], back: 'pony', at: [1.6, -0.15], end: 1.12, width: 0.034, arch: 0.02, n: 4, tie: 'metal' },
    parts: [base(), coat({ line: 'slant', back: true }), neckline(0.095, 'main', 'trim', { r: 1.08, flare: 0.012 }), waist({ kind: 'bolt', size: 0.03 }), hem([[128, 158, 202, 232], [0.5, 0.58, 0.58, 0.5], { profile: 'point', lining: 'accent', width: 0.062, spread: 0.08 }], [[42, 318], 0.2, { width: 0.05 }]), arms({ kind: 'fit', palm: 'inner', tips: 'inner' }), gauntlets({ kind: 'band' }), legs({ top: 0.42, cuff: 'metal' }),
      cape({ name: 'half', x: 0.12, length: 0.72, width: 0.09, color: 'main', lining: 'accent', shape: 'ragged', flare: 1.5 }), shoulders('spike', { sides: 'L', size: 0.8, color: 'main' }), rod({ from: [0.13, 1.0, 0.08], to: [0.2, 0.62, -0.3], r: 0.017, color: 'inner' })],
    weapon: sword({ shape: 'needle', width: 0.034, guard: 'disc', color: 'light' }),
  }),
  /** 09 布萊恩：雷雲般厚的甲，兩肩是往外岔開的電極 */
  brian: outfit({
    sex: 'male', shoulder: 0.056, bulk: 1.34, armBulk: 1.4, legBulk: 1.17, neckSize: 0.05, scale: 1.08,
    hair: { fringe: 'crest', sides: [null, null], back: 'crop', spread: 0.118, rise: 1.505, extra: beard('stubble') },
    parts: [base(), cuirass({ grow: 0.02, ridge: 'trim', lames: 2 }), crest('bolt', { size: 0.055, lift: 0.036 }), neckline(0.05, 'main', 'metal', { r: 1.3 }), waist({ color: 'metal', h: 0.042 }), tassets({ az: [28, 60, 92, 268, 300, 332], length: 0.27, profile: 'square', stripe: 'trim' }), arms({ kind: 'fit', color: 'inner', trim: null, size: 1.28, palm: 'boots', tips: 'boots' }), gauntlets({ kind: 'claw', color: 'main', trim: 'metal' }), legs({ top: 0.34, cuff: null, foot: 1.22 }), greaves({ color: 'main', trim: 'trim', thigh: true, knee: 'spike' }),
      shoulders('spike', { size: 1.55, color: 'main', trim: 'accent' }),
      // 背後兩根引雷杆
      ...[1, -1].flatMap((s) => [rod({ from: [0.1 * s, 0.98, -0.19], to: [0.36 * s, 1.98, -0.25], r: 0.017, color: 'metal', caps: 'trim', bind: 'chest' }), custom((kit) => { motif(kit, 'bolt', [0.375 * s, 2.02, -0.25], 0.085, { bind: 'chest' }); motif(kit, 'gear', [0.31 * s, 1.78, -0.25], 0.055, { bind: 'chest', color: 'trim' }); })])],
    weapon: greatsword({ shape: 'fork', width: 0.09, guard: 'claw', size: 1.6, spine: 'accent' }),
  }),
  /** 10 凱恩：蒙面、龐克頭、短圍巾兩條尾巴 */
  kain: outfit({
    sex: 'male', bulk: 0.95, armBulk: 1.0,
    hair: { fringe: 'crest', sides: [null, 1.4], back: 'spikes', size: 1.95, tilt: 14, n: 11 },
    parts: [base(), coat({ bottom: 1.09, line: 'web' }), arms({ kind: 'bare', palm: 'inner', tips: 'inner' }), gauntlets({ kind: 'wrap', color: 'inner', trim: 'trim' }), waist({ color: 'boots', kind: 'bolt', size: 0.03 }), waist({ color: 'accent', y: 0.915, h: 0.024, grow: 1.03, buckle: null }), legs({ flare: 0.022, top: 0.3, cuff: 'trim', strapped: true }),
      scarf({ color: 'accent', length: 0.46, side: -1, tails: 2, width: 0.058, tip: 'glow', loops: 3 }), rod({ from: [-0.1, 0.96, -0.13], to: [0.12, 0.88, -0.15], r: 0.013 }), rod({ from: [0.1, 0.98, -0.14], to: [-0.12, 0.9, -0.16], r: 0.013 })],
    weapon: dagger({ shape: 'saw', width: 0.022, bend: 0, guard: 'cross', size: 0.55 }), offhand: dagger({ shape: 'saw', width: 0.022, bend: 0, guard: 'cross', size: 0.55 }),
  }),
  /** 11 艾洛：實驗袍、護目鏡、背後兩支放電線圈 */
  ilo: outfit({
    sex: 'male', bulk: 0.95, scale: 1.01,
    hair: { fringe: 'choppy', sides: [1.41, 1.41], back: 'crop', shape: 'flowing', spread: 0.185, rise: 1.44, lift: 0.04, extra: goggles({ lens: 'glow' }) },
    parts: [base(), coat({ line: 'double', add: 0.004 }), neckline(0.045, 'main', 'trim', { r: 1.1, flare: 0.014 }), waist({ color: 'boots', buckle: 'glow' }), skirt({ n: 8, front: 0.44, back: 0.5, width: 0.078, spread: 0.12, gap: 0.16, profile: 'square', lining: 'accent' }), arms({ kind: 'loose', length: 0.93 }), gauntlets({ kind: 'tech', color: 'boots', sides: 'R' }), legs({ top: 0.25, heel: false }), strap({ color: 'boots', pouches: 2 }),
      pack('tank', { size: 1.15, color: 'metal', trim: 'accent', y: 1.27 })],
    weapon: pistol({ body: 'fin', color: 'metal', trim: 'accent' }),
  }),
  /** 12 維克：只有右肩披著巨大的尖甲，頭上兩支斷角 */
  vik: outfit({
    sex: 'male', shoulder: 0.05, bulk: 1.3, armBulk: 1.42, legBulk: 1.14, neckSize: 0.051, scale: 1.07,
    hair: { fringe: 'veil', sides: [null, null], back: 'mane', spread: 0.23, end: 1.28, extra: several(horns({ length: 0.2, back: 0.35, out: 0.75, thick: 0.024 }), beard('goatee')) },
    parts: [base('inner'), cuirass({ low: 1.14, lames: 2 }), harness({ color: 'metal' }), crest('gem', { size: 0.036, lift: 0.032 }), waist({ color: 'boots', h: 0.05, kind: 'chevron', size: 0.036 }), hem([[0, 180], [0.52, 0.6], { width: 0.085, color: 'accent', profile: 'square', stripe: 'metal' }], [[52, 308], 0.3, { width: 0.06, profile: 'point' }]), arms({ kind: 'bare', sides: 'L', size: 1.28, palm: 'boots' }), arms({ kind: 'fit', sides: 'R', color: 'inner', trim: null, size: 1.28, palm: 'boots' }), gauntlets({ kind: 'claw', sides: 'R' }), gauntlets({ kind: 'wrap', sides: 'L', color: 'boots' }), legs({ flare: 0.01, top: 0.38, foot: 1.2 }), greaves({ knee: 'spike' }),
      shoulders('spike', { sides: 'R', size: 1.95, color: 'main' }), shoulders('fur', { sides: 'L', size: 1.1, color: 'accent', trim: 'inner' })],
    weapon: axe({ head: 'crescent', size: 1.2, color: 'accent' }),
  }),
  /** 43 伊芙：舞台禮服，一側拖尾 */
  eve: outfit({
    sex: 'female', scale: 1.02,
    hair: { fringe: 'left', sides: [1.24, 1.36], back: 'long', shape: 'wavy', end: 0.84, spread: 0.13, fan: 1.18, extra: several(pin('gem', { az: 60, el: 40, size: 0.03 }), pin('gem', { az: 72, el: 18, size: 0.024 }), pin('bolt', { az: 78, el: 36, size: 0.045 })) },
    parts: [base('main'), coat({ line: 'vee', bottom: 1.04 }), corset({ color: 'accent', lace: 'metal' }), mantle({ length: 0.12, shape: 'point', color: 'accent', n: 11 }), waist({ kind: 'gem', color: 'inner' }), hem([[70, 96, 122], [0.28, 0.4, 0.52], { lining: 'accent', width: 0.07, spread: 0.12 }], [[148, 172, 196, 220], [0.66, 0.76, 0.8, 0.8], { lining: 'accent', width: 0.075, spread: 0.13 }], [[246, 272, 298], [0.74, 0.6, 0.4], { lining: 'accent', width: 0.07, spread: 0.12 }]), arms({ kind: 'bare', palm: 'main', tips: 'main' }), gauntlets({ kind: 'cuff', color: 'main', trim: 'trim' }), legs({ kind: 'legs', top: 0.46, cuff: 'metal' })],
    weapon: sword({ shape: 'needle', width: 0.032, guard: 'basket' }),
  }),
  /** 44 希雅：全身像鳥，羽毛長裙加耳後的大羽 */
  sia: outfit({
    sex: 'female', bulk: 0.97, scale: 0.99,
    hair: { fringe: 'blunt', sides: [1.4, 1.4], back: 'bob', shape: 'wavy', end: 1.36, out: 0.03, extra: several(earwings({ n: 4, length: 0.2, rise: 1.0 }), earrings('bolt', { size: 0.024 })) },
    parts: [base('main'), coat({ line: 'center', color: 'main' }), crest('gem', { size: 0.026 }), mantle({ color: 'light', trim: 'accent', length: 0.15, n: 15, shape: 'point', spread: 0.04 }), waist({ color: 'accent', h: 0.028, buckle: 'glow' }), skirt({ n: 11, front: 0.44, back: 0.62, width: 0.06, spread: 0.17, color: 'light', alt: 'accent', profile: 'leaf' }), skirt({ n: 9, front: 0.24, back: 0.34, width: 0.06, spread: 0.13, color: 'accent', alt: 'light', profile: 'leaf' }), arms({ kind: 'bell', length: 0.9 }), legs({ kind: 'skin', top: 0.36, cuff: 'accent' }), quiver({ arrows: 'glow', color: 'accent' })],
    weapon: bowOf({ shape: 'crescent', deco: 'feather', decoColor: 'accent' }), hand: 'left',
  }),
  /** 45 露娜：尖冠、晶簇肩甲、拖地披風 */
  luna: outfit({
    sex: 'female', shoulder: 0.024, bulk: 1.07, legBulk: 1.03, scale: 1.06,
    hair: { fringe: 'part', sides: [1.2, 1.2], back: 'long', shape: 'blunt', end: 0.86, spread: 0.11, extra: circlet({ spikes: 5, height: 0.11, color: 'metal' }) },
    parts: [base('inner'), cuirass({ grow: 0.012, ridge: 'metal', lames: 1 }), crest('gem', { size: 0.034, lift: 0.028 }), neckline(0.085, 'main', 'metal', { r: 1.12, flare: 0.026 }), waist({ color: 'metal', kind: 'gem' }), tassets({ az: [58, 96, 264, 302], length: 0.3, stripe: 'trim' }), hem([[0], 0.62, { width: 0.06, color: 'accent', stripe: 'metal', profile: 'point' }]), arms({ kind: 'fit', color: 'inner', trim: null, palm: 'main', tips: 'main' }), gauntlets({ kind: 'plate', color: 'main' }), legs({ kind: 'legs', top: 0.46, cuff: 'metal' }), greaves({ color: 'main', thigh: true, knee: 'spike' }),
      shoulders('crystal', { size: 1.3, color: 'main' }), cape({ length: 1.14, width: 0.17, color: 'accent', lining: 'inner', edge: 'metal', shape: 'round', flare: 2 })],
    weapon: greatsword({ shape: 'crystal', width: 0.07, guard: 'shard', size: 1.3 }),
  }),
  /** 46 米雅：外送員的背箱、短褲、滿頭亂翹的短髮 */
  mia: outfit({
    sex: 'female', bulk: 0.94, legBulk: 0.97, scale: 0.96,
    hair: { fringe: 'choppy', sides: [1.42, 1.42], back: 'crop', spread: 0.2, rise: 1.475, extra: headband({ color: 'accent', tails: 0.62 }) },
    parts: [base(), coat({ bottom: 1.1, line: 'web', add: 0.006 }), neckline(0.06, 'main', 'trim', { flare: 0.012, r: 1.06 }), waist({ color: 'boots', buckle: 'glow' }), arms({ kind: 'short' }), gauntlets({ kind: 'band', color: 'accent' }), legs({ kind: 'legs', shorts: 'main', top: 0.3, sock: 0.58, cuff: 'accent', heel: false, foot: 1.08 }), strap({ color: 'accent' }),
      pack('box', { size: 1.65, color: 'main', trim: 'accent', y: 1.2 }), ribbons({ color: 'accent', from: 0.98, x: 0.09, length: 0.78, width: 0.034, spread: 0.3, tip: 'light' })],
    weapon: dagger({ shape: 'straight', width: 0.018, bend: 0, guard: 'ring', size: 0.45 }), offhand: dagger({ shape: 'straight', width: 0.018, bend: 0, guard: 'ring', size: 0.45 }),
  }),
  /** 47 艾琳：貝雷帽、長辮，背後一圈星星 */
  erin: outfit({
    sex: 'female', scale: 1.0,
    hair: { fringe: 'left', sides: [1.36, 1.36], back: 'braid', front: true, side: 1, end: 0.96, width: 0.044, tie: 'accent', extra: hat('beret', { color: 'trim', band: 'metal', emblem: 'star' }) },
    parts: [base('inner'), coat({ line: 'tech' }), neckline(0.05, 'main', 'trim'), waist({ color: 'boots', kind: 'star', buckle: 'accent' }), skirt({ n: 8, front: 0.34, back: 0.38, width: 0.082, spread: 0.13, profile: 'square', stripe: 'trim' }), arms({ kind: 'fit' }), gauntlets({ kind: 'cuff', color: 'trim', trim: 'accent' }), legs({ kind: 'legs', top: 0.42, cuff: 'accent' }),
      halo({ r: 0.25, y: 1.3, z: -0.22, color: 'accent', core: 'glow', beads: 5, kind: 'star' })],
    weapon: pistol({ body: 'long', trim: 'accent' }),
  }),
  /** 48 芙蕾：頭盔兩側展開金屬翼的女武神 */
  freya: outfit({
    sex: 'female', shoulder: 0.028, bulk: 1.13, armBulk: 1.16, legBulk: 1.08, scale: 1.05,
    hair: { fringe: 'short', sides: [1.42, 1.42], back: 'crop', spread: 0.16, rise: 1.44, shape: 'flowing', extra: several(circlet({ full: true, wide: 0.012, kind: 'bolt' }), earwings({ kind: 'blade', n: 3, length: 0.24, color: 'main', alt: 'metal', rise: 1.15 })) },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'trim', grow: 0.014 }), crest('bolt', { size: 0.05, lift: 0.028 }), waist({ color: 'trim', kind: 'bolt', size: 0.034 }), skirt({ n: 9, front: 0.2, back: 0.28, width: 0.07, spread: 0.07, color: 'main', stripe: 'metal', thick: 0.012, flat: true, profile: 'point' }), arms({ kind: 'bare', size: 1.08, palm: 'boots' }), gauntlets({ kind: 'plate', color: 'main' }), legs({ kind: 'skin', top: 0.45, cuff: 'metal', foot: 1.05 }), greaves({ color: 'main', knee: 'round' }),
      shoulders('fin', { size: 1.35, color: 'main', trim: 'metal' }), cape({ length: 0.5, width: 0.14, color: 'trim', lining: null, shape: 'ragged', flare: 1.35 })],
    weapon: axe({ head: 'halberd', size: 1.25, color: 'main' }),
  }),
};
