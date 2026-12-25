import { axe, bowOf, dagger, greatsword, pistol, sword } from '../kit/arsenal.js';
import { circlet, earrings, earwings, hat, pin, several } from '../kit/headgear.js';
import { arms, base, bow, cape, cluster, coat, corset, crest, cuirass, custom, floaters, gauntlets, greaves, hem, legs, mantle, neckline, ribbons, shawl, shoulders, skirt, waist, wings } from '../kit/parts.js';
import { onHead } from '../kit/hair.js';
import { outfit } from '../kit/outfit.js';
import { beard } from './shared.js';

/** 及地的半透明水袖：由上臂垂到膝蓋 */
const waterSleeves = custom((kit, b) => {
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const { x, F } = b.arm(side);
    for (const [z, w, l] of [[-0.03, 0.062, 0.62], [0.012, 0.05, 0.5]]) kit.strand([[x(1.1) + 0.03 * s, 1.1, z * 0.4], [x(0.98) + 0.06 * s, 0.98, z], [x(0.9) + 0.085 * s, 0.84, z * 1.6 - 0.03], [x(0.9) + 0.07 * s, 1.1 - l, z * 2 - 0.05]], w, 0.0025, [s, 0, -0.3], 'sheer', F, { profile: (t) => 0.5 + 0.8 * t - Math.max(0, t - 0.86) * 3, steps: 9, seg: 6, layer: 'sheer', across: true });
  }
});

/** 額前垂下的發光誘餌，像深海鮟鱇 */
const lure = (kit) => {
  kit.strand([onHead(0, 72, 1.15), [0.01, 1.82, 0.05], [0.03, 1.87, 0.17], [0.045, 1.8, 0.25]], 0.0085, 0.0085, [1, 0, 0], 'accent', 'head', { profile: (t) => 1.2 - t * 0.7, steps: 9, seg: 5 });
  kit.blob([0.047, 1.775, 0.255], [0.022, 0.028, 0.022], 'glow', 'head', { seg: 9, rows: 5 });
};

/** 水屬性造型：水滴、圓弧、半透明 */
export const WATER_DESIGNS = {
  /** 13 亞倫：及膝的白色長外套，左肩繩結 */
  aaron: outfit({
    sex: 'male', shoulder: 0.008, bulk: 1.02, scale: 1.04,
    hair: { fringe: 'left', sides: [1.42, 1.42], back: 'crop', shape: 'flowing', spread: 0.15, rise: 1.45 },
    parts: [base(), coat({ line: 'double' }), neckline(0.055, 'main', 'trim', { flare: 0.008 }), waist({ color: 'boots', kind: 'wave' }), skirt({ n: 9, front: 0.52, back: 0.56, width: 0.078, spread: 0.09, gap: 0.14, lining: 'trim', stripe: null, profile: 'square' }), arms({ kind: 'fit' }), gauntlets({ kind: 'cuff', color: 'trim', trim: 'metal' }), legs({ top: 0.34, cuff: 'metal' }), shoulders('knot', { sides: 'L', size: 1.15, color: 'trim', trim: 'metal' }), shoulders('dome', { sides: 'R', size: 0.78, color: 'trim' }), crest('drop', { size: 0.028, x: -0.06, y: 1.25 }), ribbons({ from: 1.3, x: 0.1, length: 1.02, width: 0.06, spread: 0.3, sheer: true, uneven: 0.22 })],
    weapon: sword({ shape: 'straight', width: 0.034, guard: 'wing', size: 0.9 }),
  }),
  /** 14 西爾：直髮及腰、透明披肩、寬袖長袍 */
  sil: outfit({
    sex: 'male', shoulder: -0.006, bulk: 0.93, scale: 1.04,
    hair: { fringe: 'part', sides: [1.2, 1.2], back: 'long', shape: 'blunt', end: 0.62, spread: 0.095, extra: earrings('gem', { size: 0.022 }) },
    parts: [base('main'), coat({ line: 'cross' }), waist({ color: 'trim', h: 0.06, buckle: null }), skirt({ n: 10, front: 0.72, back: 0.76, width: 0.068, spread: 0.09, lining: 'accent', gap: 0.05 }), arms({ kind: 'wide', length: 0.9, palm: 'skin' }), legs({ top: 0.2, cuff: null, heel: false }), shawl({ length: 0.5, spread: 0.2 }), waist({ color: 'metal', y: 0.978, h: 0.012, grow: 1.05, kind: 'drop', size: 0.028 })],
    weapon: bowOf({ shape: 'long', deco: 'ring', color: 'light', decoColor: 'glow' }), hand: 'left',
  }),
  /** 15 奧斯：背上一排魚鰭、耳側也是鰭 */
  oz: outfit({
    sex: 'male', shoulder: 0.056, bulk: 1.38, armBulk: 1.46, legBulk: 1.18, neckSize: 0.053, scale: 1.08,
    hair: { fringe: 'short', sides: [null, null], back: 'crop', spread: 0.12, rise: 1.5, extra: several(earwings({ kind: 'blade', n: 4, length: 0.17, color: 'accent', alt: 'glow', rise: 0.5 }), beard('full')) },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'accent', grow: 0.02, lames: 3, lameColor: 'accent' }), crest('gem', { size: 0.05, lift: 0.034 }), waist({ color: 'boots', h: 0.045, kind: 'wave', size: 0.04 }), skirt({ n: 12, front: 0.2, back: 0.42, width: 0.06, spread: 0.08, color: 'accent', alt: 'main', profile: 'leaf', thick: 0.01, flat: true }), arms({ kind: 'bare', size: 1.32, palm: 'boots' }), gauntlets({ kind: 'claw', color: 'main', trim: 'accent' }), legs({ top: 0.36, cuff: null, foot: 1.24 }), greaves({ color: 'main', trim: 'accent', knee: 'spike' }), shoulders('fin', { size: 1.75, color: 'main', trim: 'accent' }),
      custom((kit) => { [[1.36, 0.24], [1.25, 0.34], [1.12, 0.3], [1.0, 0.2]].forEach(([y, l], i) => kit.strand([[0, y, -0.12], [0, y + l * 0.35, -0.16 - l * 0.5], [0, y + l * 0.55, -0.15 - l]], 0.055, 0.007, [1, 0, 0], i % 2 ? 'glow' : 'accent', i < 3 ? 'chest' : 'spine', { profile: (t) => 1.05 - t, steps: 4, seg: 5 })); })],
    weapon: greatsword({ shape: 'cleaver', width: 0.085, guard: 'claw', size: 1.4, color: 'accent', tip: 0.7 }),
  }),
  /** 16 米洛：燕尾白衣，背後一雙細長水燕翼 */
  milo: outfit({
    sex: 'male', shoulder: -0.004, bulk: 0.91, armBulk: 0.93, legBulk: 0.94, scale: 0.95,
    hair: { fringe: 'choppy', sides: [1.43, 1.43], back: 'crop', shape: 'flowing', spread: 0.165, rise: 1.44, extra: pin('drop', { az: -64, el: 24, size: 0.03 }) },
    parts: [base(), coat({ bottom: 1.08, line: 'slant' }), neckline(0.05, 'main', 'trim', { flare: 0.014 }), waist({ color: 'trim', kind: 'drop', size: 0.024 }), hem([[156, 204], 0.72, { width: 0.062, profile: 'point', lining: 'trim', spread: 0.18 }], [[132, 228], 0.36, { width: 0.05, profile: 'point', lining: 'trim', spread: 0.1 }]), arms({ kind: 'loose', length: 1.02 }), gauntlets({ kind: 'band', color: 'trim' }), legs({ kind: 'legs', shorts: 'main', top: 0.42, cuff: 'trim' }), wings({ kind: 'energy', size: 1.1, n: 4 })],
    weapon: dagger({ shape: 'leaf', width: 0.024, bend: 0.02, guard: 'wing', size: 0.5 }), offhand: dagger({ shape: 'leaf', width: 0.024, bend: 0.02, guard: 'wing', size: 0.5 }),
  }),
  /** 17 艾德：紳士帽與雙層防水大衣 */
  ed: outfit({
    sex: 'male', shoulder: 0.012, bulk: 1.05, scale: 1.05,
    hair: { fringe: 'veilL', sides: [1.42, 1.42], back: 'crop', shape: 'flowing', spread: 0.14, rise: 1.42, extra: several(hat('fedora', { color: 'main', band: 'trim' }), beard('stubble')) },
    parts: [base('trim'), coat({ line: 'double', add: 0.01, trim: 'boots' }), neckline(0.09, 'main', 'boots', { r: 1.22, flare: 0.03 }), mantle({ length: 0.24, trim: null, spread: 0.05, n: 12, open: 0.72 }), waist({ color: 'boots', h: 0.04, grow: 1.06 }), skirt({ n: 9, front: 0.64, back: 0.66, width: 0.082, spread: 0.1, gap: 0.1, lining: 'boots', profile: 'square' }), arms({ kind: 'loose', trim: 'boots', palm: 'boots', tips: 'boots' }), legs({ top: 0.22, cuff: null })],
    weapon: pistol({ body: 'revolver', color: 'metal', trim: 'accent', grip: 'boots' }),
  }),
  /** 18 羅恩：白熊毛領、冰晶肩甲、長鬚 */
  ron: outfit({
    sex: 'male', shoulder: 0.054, bulk: 1.34, armBulk: 1.38, legBulk: 1.16, neckSize: 0.05, scale: 1.08,
    hair: { fringe: 'up', sides: [1.36, 1.36], back: 'long', shape: 'flowing', end: 1.1, spread: 0.11, extra: beard('braid') },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'metal', grow: 0.018, lames: 1 }), crest('snow', { size: 0.055, lift: 0.036, color: 'trim' }), waist({ color: 'boots', h: 0.05, kind: 'snow', size: 0.036 }), hem([[0, 40, 80, 120, 160, 200, 240, 280, 320], 0.42, { width: 0.085, profile: 'point', stripe: 'trim', thick: 0.008 }]), arms({ kind: 'fit', color: 'inner', trim: null, size: 1.26, palm: 'boots', tips: 'boots' }), gauntlets({ kind: 'plate', color: 'main' }), legs({ top: 0.4, cuff: 'light', foot: 1.24 }), shoulders('crystal', { size: 1.75, color: 'main' }), mantle({ color: 'light', trim: null, length: 0.19, n: 14, spread: 0.085, shape: 'point' }), cape({ length: 0.86, width: 0.17, color: 'accent', lining: 'inner', shape: 'ragged', edge: 'light', flare: 1.9 })],
    weapon: axe({ head: 'shard', size: 1.2, color: 'light' }),
  }),
  /** 49 莉雅：背後一輪弦月，側馬尾 */
  lia: outfit({
    sex: 'female', scale: 1.02,
    hair: { fringe: 'right', sides: [1.38, 1.26], back: 'pony', at: [1.58, -0.12], x: 0.075, end: 0.8, width: 0.046, sway: 0.05, arch: 0.04, tie: 'metal', extra: pin('moon', { az: -66, el: 32, size: 0.044 }) },
    parts: [base('main'), coat({ line: 'slant', bottom: 1.02 }), crest('moon', { size: 0.036, y: 1.23 }), waist({ color: 'trim', kind: 'moon', size: 0.03 }), hem([[20, 50, 80, 110], [0.2, 0.3, 0.42, 0.54], { lining: 'trim', width: 0.07, spread: 0.11 }], [[140, 170, 200, 230, 260, 290, 320], [0.62, 0.64, 0.6, 0.52, 0.42, 0.3, 0.2], { lining: 'trim', width: 0.07, spread: 0.11 }]), arms({ kind: 'bare', palm: 'main', tips: 'skin' }), gauntlets({ kind: 'cuff', color: 'main', trim: 'trim' }), legs({ kind: 'skin', top: 0.44, cuff: 'trim', sock: 0.64 }),
      custom((kit) => kit.strand(Array.from({ length: 11 }, (_, i) => { const a = -2.5 + (i / 10) * 4.2; return [Math.sin(a) * 0.26, 1.28 + Math.cos(a) * 0.26, -0.21]; }), 0.045, 0.011, [0, 0, -1], 'metal', 'chest', { profile: (t) => Math.sin(t * Math.PI) ** 0.8 + 0.03, steps: 16, seg: 5, flat: true }))],
    weapon: sword({ shape: 'saber', width: 0.032, bend: 0.12, guard: 'ring', color: 'light' }),
  }),
  /** 50 艾莎：冰晶頭冠、六面懸浮水鏡 */
  elsa: outfit({
    sex: 'female', bulk: 0.96, scale: 1.03,
    hair: { fringe: 'part', sides: [1.34, 1.34], back: 'long', shape: 'flowing', end: 0.8, spread: 0.12, fan: 1.25, extra: circlet({ spikes: 7, height: 0.085, core: 'glow', color: 'light' }) },
    parts: [base('main'), coat({ line: 'vee', bottom: 1.02 }), corset({ color: 'trim' }), crest('gem', { size: 0.024, y: 1.28 }), skirt({ n: 10, front: 0.74, back: 0.78, width: 0.07, spread: 0.13, stripe: 'light', lining: 'trim', gap: 0.06 }), arms({ kind: 'bare', palm: 'trim' }), gauntlets({ kind: 'cuff', color: 'trim', trim: 'light' }), legs({ kind: 'skin', top: 0.3, cuff: 'light' }), shawl({ length: 0.24, spread: 0.1 }), floaters('gem', [[0.34, 1.56, -0.14, 0.075], [0.45, 1.2, -0.16, 0.09], [0.38, 0.8, -0.18, 0.07]])],
    weapon: bowOf({ shape: 'recurve', deco: 'crystal', color: 'light', decoColor: 'glow' }), hand: 'left',
  }),
  /** 51 娜塔：及膝雙馬尾、大圓肩甲，裙襬像觸手 */
  nata: outfit({
    sex: 'female', shoulder: 0.026, bulk: 1.08, legBulk: 1.03, scale: 1.05,
    hair: { fringe: 'blunt', sides: [1.4, 1.4], back: 'twin', at: [0.12, 1.5, -0.07], end: 0.56, width: 0.056, shape: 'wavy', flare: 0.15, extra: lure },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'accent', flat: false }), crest('drop', { size: 0.04, lift: 0.028 }), waist({ color: 'accent', kind: 'drop' }), skirt({ n: 8, front: 0.5, back: 0.72, width: 0.044, spread: 0.24, color: 'accent', alt: 'main', profile: 'leaf', stripe: 'glow' }), skirt({ n: 9, front: 0.2, back: 0.26, width: 0.07, spread: 0.08, color: 'main', stripe: 'accent' }), arms({ kind: 'fit', color: 'inner', trim: null }), gauntlets({ kind: 'plate', color: 'main', trim: 'accent' }), legs({ kind: 'legs', top: 0.46, cuff: 'accent' }), shoulders('dome', { size: 1.6, color: 'main', trim: 'accent' })],
    weapon: greatsword({ shape: 'saber', width: 0.085, bend: 0.12, guard: 'claw', size: 1.4, color: 'accent', tip: 0.72 }),
  }),
  /** 52 希露：及地水袖、背後大結 */
  siro: outfit({
    sex: 'female', bulk: 0.94, legBulk: 0.96, scale: 0.98,
    hair: { fringe: 'veilL', sides: [1.4, 1.34], back: 'bob', end: 1.375, out: -0.02, slope: -0.03, shape: 'blunt', extra: pin('rose', { az: 66, el: 34, size: 0.04, color: 'accent' }) },
    parts: [base('main'), coat({ line: 'slant', bottom: 1.05, back: true }), neckline(0.07, 'main', 'trim'), waist({ color: 'trim', h: 0.05, buckle: null }), skirt({ n: 8, front: 0.16, back: 0.22, width: 0.074, spread: 0.08, lining: 'trim' }), arms({ kind: 'bare', palm: 'main', tips: 'main' }), legs({ kind: 'legs', shorts: 'main', top: 0.45, cuff: 'trim' }), waterSleeves, bow({ color: 'trim', size: 1.25, tails: 0.4, tip: 'light' })],
    weapon: dagger({ shape: 'saber', width: 0.026, bend: 0.11, guard: 'disc', size: 0.7, color: 'light' }), offhand: dagger({ shape: 'saber', width: 0.026, bend: 0.11, guard: 'disc', size: 0.7, color: 'light' }),
  }),
  /** 54 瑟琳：頸後展開的冰晶高領，盤髮 */
  serin: outfit({
    sex: 'female', shoulder: 0.02, bulk: 1.05, legBulk: 1.02, scale: 1.05,
    hair: { fringe: 'part', sides: [1.3, 1.3], back: 'bun', buns: [[0, 1.67, -0.12, 0.07]], end: 1.12, extra: circlet({ kind: 'snow', color: 'metal' }) },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'light', ridge: 'light' }), corset({ color: 'trim', top: 1.06, lace: null }), waist({ color: 'metal', kind: 'snow' }), skirt({ n: 10, front: 0.56, back: 0.7, width: 0.072, spread: 0.12, lining: 'trim', stripe: 'light', gap: 0.12, profile: 'point' }), arms({ kind: 'puff', palm: 'inner', tips: 'inner' }), gauntlets({ kind: 'plate', color: 'main', trim: 'light' }), legs({ kind: 'legs', top: 0.46, cuff: 'light' }), cluster({ color: 'light', n: 7, size: 1.05, y: 1.3, spread: 0.95 })],
    weapon: axe({ head: 'crescent', size: 1.15, color: 'glow', trim: 'metal' }),
  }),
};
