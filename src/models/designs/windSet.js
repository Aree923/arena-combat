import { axe, bowOf, dagger, greatsword, pistol, sword } from '../kit/arsenal.js';
import { circlet, earrings, earwings, hat, headset, pin, several } from '../kit/headgear.js';
import { arms, base, cape, coat, corset, crest, cuirass, custom, floaters, gauntlets, greaves, halo, harness, hem, legs, mantle, motif, neckline, pack, quiver, ribbons, rod, sash, scarf, shoulders, skirt, strap, tassets, waist, wings } from '../kit/parts.js';
import { outfit } from '../kit/outfit.js';
import { beard } from './shared.js';

/** 風屬性造型：長曲線、單側飄動、薄片 */
export const WIND_DESIGNS = {
  /** 01 凱爾：身後拖著很長的圍巾，永遠像剛跑完 */
  kyle: outfit({
    sex: 'male', shoulder: 0.002, bulk: 0.98,
    hair: { fringe: 'choppy', sides: [1.43, 1.43], back: 'spikes', size: 1.8, tilt: -4 },
    parts: [base(), coat({ bottom: 1.05, line: 'slant' }), strap({ side: -1 }), waist({ kind: 'swirl' }), hem([[118, 150, 210, 242], [0.2, 0.26, 0.26, 0.2], { profile: 'point', lining: 'trim', width: 0.05 }]),
      arms({ kind: 'short', color: 'main' }), gauntlets({ kind: 'wrap', color: 'accent' }), legs({ top: 0.4, strapped: true }), scarf({ color: 'trim', alt: 'accent', length: 1.0, side: 1, tails: 2, width: 0.062, tip: 'glow' })],
    weapon: sword({ shape: 'saber', width: 0.027, bend: 0.05, guard: 'wing', size: 0.8 }),
  }),
  /** 02 艾文：兩肩覆滿羽毛的長衣弓手 */
  ivan: outfit({
    sex: 'male', shoulder: 0.004, scale: 1.05,
    hair: { fringe: 'part', sides: [1.33, 1.33], back: 'pony', at: [1.5, -0.14], end: 1.02, width: 0.036, arch: 0, n: 4, tie: 'accent', extra: pin('leaf', { az: 70, el: 24 }) },
    parts: [base(), coat({ line: 'cross' }), neckline(0.05), sash({ color: 'trim', side: -1, length: 0.5 }), skirt({ n: 9, front: 0.5, back: 0.66, width: 0.07, spread: 0.1, gap: 0.14, lining: 'accent' }), arms({ kind: 'bell' }), legs({ top: 0.34 }),
      shoulders('feather', { size: 1.35, color: 'accent', trim: 'light' }), quiver({ arrows: 'light' })],
    weapon: bowOf({ shape: 'long', deco: 'feather', glow: 'glow' }), hand: 'left',
  }),
  /** 03 洛克：疊得老高的肩甲，披風像被風撕開 */
  rock: outfit({
    sex: 'male', shoulder: 0.05, bulk: 1.28, armBulk: 1.36, legBulk: 1.12, neckSize: 0.049, scale: 1.07,
    hair: { fringe: 'short', sides: [null, null], back: 'crop', spread: 0.122, rise: 1.5, extra: beard('stubble') },
    parts: [base('inner'), cuirass({ ridge: 'trim', lames: 2 }), crest('swirl', { size: 0.045, lift: 0.03, x: 0.06 }), waist({ color: 'boots', kind: 'swirl', size: 0.034 }), tassets({ color: 'main', length: 0.26 }), arms({ kind: 'bare', size: 1.2, palm: 'boots' }), gauntlets({ kind: 'plate' }), legs({ flare: 0.008, top: 0.4, foot: 1.16 }), greaves({ knee: 'plate' }),
      shoulders('stack', { size: 1.62, color: 'main' }), cape({ length: 0.98, width: 0.2, color: 'accent', shape: 'swallow', edge: 'trim', flare: 1.6 })],
    weapon: greatsword({ shape: 'broad', width: 0.085, guard: 'wing', size: 1.5, spine: 'accent' }),
  }),
  /** 04 席恩：短到肋骨的外套、尖爪護臂、腰後兩道殘影似的薄帶 */
  sean: outfit({
    sex: 'male', shoulder: 0, bulk: 0.94, armBulk: 0.95, legBulk: 0.95,
    hair: { fringe: ['right', 'lone'], sides: [1.4, 1.37], back: 'wolf', end: 1.18, spread: 0.19 },
    parts: [base(), coat({ bottom: 1.13, line: 'vee', add: 0.004 }), neckline(0.075, 'main', 'trim', { flare: 0.014 }), harness({ color: 'trim' }), waist({ color: 'boots', h: 0.026 }), arms({ kind: 'fit', palm: 'inner' }), gauntlets({ kind: 'claw', color: 'metal' }), legs({ kind: 'legs', top: 0.45, thigh: 'trim' }),
      ribbons({ from: 1.0, x: 0.05, length: 0.78, width: 0.04, spread: 0.24, sheer: true, uneven: 0.16 })],
    weapon: dagger({ shape: 'fang', bend: 0.09, guard: 'wing', size: 0.5 }), offhand: dagger({ shape: 'fang', bend: 0.09, guard: 'wing', size: 0.5 }),
  }),
  /** 05 諾亞：短風衣像傘一樣張開，身邊飄著小方塊 */
  noah: outfit({
    sex: 'male', shoulder: -0.002, bulk: 0.96,
    hair: { fringe: 'left', sides: [1.4, 1.4], back: 'bob', end: 1.4, out: 0.02, extra: headset({ antenna: 0.1, sides: [1], band: false }) },
    parts: [base(), coat({ line: 'double' }), neckline(0.06, 'main', 'trim', { flare: 0.02, r: 1.1 }), waist({ kind: 'spark' }), skirt({ n: 8, front: 0.27, back: 0.34, width: 0.078, spread: 0.23, gap: 0.12, lining: 'trim', profile: 'square' }), arms({ kind: 'loose', length: 0.93 }), legs({ top: 0.28, heel: false }), floaters('cube', [[0.34, 1.44, -0.12, 0.046], [0.4, 1.12, -0.16, 0.034], [0.29, 1.68, -0.2, 0.028]], { color: 'metal' })],
    weapon: pistol({ body: 'fin', trim: 'trim' }),
  }),
  /** 06 格雷：背上扛著風壓渦輪的裝甲巨漢 */
  gray: outfit({
    sex: 'male', shoulder: 0.056, bulk: 1.36, armBulk: 1.44, legBulk: 1.18, neckSize: 0.052, scale: 1.07,
    hair: { fringe: 'up', sides: [null, null], back: 'slick', end: 1.43, extra: beard('full') },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'metal', lames: 2, lameColor: 'main', grow: 0.02 }), crest('swirl', { size: 0.06, color: 'trim', lift: 0.036 }), waist({ color: 'metal', h: 0.044 }), tassets({ az: [30, 66, 100, 260, 294, 330], length: 0.24, stripe: 'trim' }), hem([[120, 150, 180, 210, 240], 0.62, { width: 0.09, profile: 'square', stripe: 'trim' }]), arms({ kind: 'fit', color: 'inner', trim: null, size: 1.28, palm: 'boots', tips: 'boots' }), gauntlets({ kind: 'plate', color: 'main', trim: 'metal' }), legs({ top: 0.36, cuff: null, foot: 1.22 }), greaves({ color: 'main', trim: 'trim', thigh: true, knee: 'round' }),
      shoulders('block', { size: 1.42, color: 'main', trim: 'trim', emblem: 'swirl' }), pack('drum', { size: 1.5, color: 'main', trim: 'trim', y: 1.3 }),
      // 渦輪兩側的排氣管，高過頭頂
      ...[1, -1].flatMap((s) => [rod({ from: [0.17 * s, 1.12, -0.2], to: [0.3 * s, 1.78, -0.26], r: 0.036, color: 'main', caps: 'trim', bind: 'chest' }), rod({ from: [0.08 * s, 1.2, -0.24], to: [0.2 * s, 1.62, -0.29], r: 0.026, color: 'accent', caps: 'metal', bind: 'chest' })])],
    weapon: axe({ head: 'hammer', size: 1.2, color: 'accent', trim: 'metal' }),
  }),
  /** 37 艾莉亞：白色小披風與滿身風鈴 */
  aria: outfit({
    sex: 'female',
    hair: { fringe: 'left', sides: [1.3, 1.3], back: 'long', shape: 'wavy', end: 0.98, spread: 0.115, extra: several(pin('bell', { az: 68, el: 26, size: 0.036, color: 'light' }), earrings('bell')) },
    parts: [base('legs'), coat({ line: 'center' }), corset({ color: 'accent' }), mantle({ length: 0.2, back: 0.1, shape: 'square', spread: 0.05 }), waist({ color: 'trim', kind: 'bell' }), skirt({ n: 10, front: 0.24, back: 0.33, width: 0.062, spread: 0.12, alt: 'accent' }), arms({ kind: 'bell', length: 0.92 }), legs({ kind: 'skin', top: 0.42, cuff: 'trim', sock: 0.62 }),
      custom((kit) => { for (const [x, y] of [[0.17, 0.9], [-0.17, 0.86]]) { motif(kit, 'bell', [x, y - 0.05, 0.04], 0.03, { color: 'light', bind: 'hips' }); rod({ from: [x * 0.75, 0.97, 0.04], to: [x, y - 0.02, 0.04], r: 0.0035, color: 'metal' })(kit); } })],
    weapon: sword({ shape: 'needle', width: 0.03, guard: 'ring', color: 'light' }),
  }),
  /** 38 菲娜：背後張著一對真正的羽翼 */
  fina: outfit({
    sex: 'female', shoulder: 0.002, scale: 1.02,
    hair: { fringe: 'part', sides: [1.28, 1.28], back: 'braid', end: 0.92, width: 0.052, extra: several(circlet({ kind: 'gem' }), earwings({ n: 2, length: 0.12 })) },
    parts: [base('inner'), coat({ line: 'vee', back: true }), neckline(0.045, 'main', 'metal'), crest('leaf', { color: 'trim' }), waist({ color: 'metal', kind: 'leaf' }), skirt({ n: 9, front: 0.36, back: 0.6, width: 0.072, spread: 0.1, stripe: 'metal', lining: 'accent', gap: 0.1 }), arms({ kind: 'puff', trim: 'metal' }), gauntlets({ kind: 'cuff', color: 'main', trim: 'metal' }), legs({ kind: 'legs', top: 0.44, cuff: 'metal' }),
      wings({ kind: 'feather', size: 1.15, color: 'light', alt: 'accent', n: 6 }), quiver({ at: 'hip', arrows: 'accent' })],
    weapon: bowOf({ shape: 'winged', color: 'metal', deco: 'feather', decoColor: 'accent' }), hand: 'left',
  }),
  /** 39 薇拉：兩條比人還長的緞帶從背甲垂下 */
  vera: outfit({
    sex: 'female', shoulder: 0.022, bulk: 1.06, legBulk: 1.03, scale: 1.03,
    hair: { fringe: 'right', sides: [1.4, 1.38], back: 'bob', end: 1.39, out: 0.012, slope: 0.03, extra: pin('spark', { az: 64, el: 20 }) },
    parts: [base('inner'), cuirass({ color: 'main', trim: 'trim', lames: 1, ridge: 'trim' }), neckline(0.06, 'main', 'trim'), waist({ color: 'accent', kind: 'spark' }), tassets({ az: [36, 74, 112, 248, 286, 324], length: 0.26, stripe: 'trim' }), arms({ kind: 'fit', color: 'inner' }), gauntlets({ kind: 'plate', color: 'main' }), legs({ kind: 'legs', top: 0.44 }), greaves({ color: 'main', thigh: true, knee: 'spike' }),
      shoulders('dome', { size: 1.24, color: 'main', trim: 'trim' }), ribbons({ color: 'accent', from: 1.27, length: 1.12, width: 0.052, spread: 0.36, tip: 'glow', uneven: 0.2 })],
    weapon: greatsword({ shape: 'leaf', width: 0.074, guard: 'wing', size: 1.2 }),
  }),
  /** 41 諾薇：低雙馬尾、漂浮羽飾，衣袖寬得像降落傘 */
  nova: outfit({
    sex: 'female', bulk: 0.97, scale: 0.98,
    hair: { fringe: 'blunt', sides: [1.4, 1.4], back: 'twin', at: [0.1, 1.46, -0.09], end: 0.98, width: 0.038, flare: 0.13, extra: headset({ color: 'main', size: 1.1 }) },
    parts: [base('inner'), coat({ line: 'tech', bottom: 1.04 }), neckline(0.07, 'main', 'trim', { flare: 0.01 }), waist({ color: 'trim', h: 0.024 }), skirt({ n: 7, front: 0.18, back: 0.26, width: 0.074, spread: 0.13, profile: 'leaf' }), arms({ kind: 'bell', length: 0.88 }), legs({ kind: 'legs', top: 0.4, stripe: 'glow' }), floaters('feather', [[0.24, 1.36, -0.16, 0.085], [0.32, 1.1, -0.14, 0.075], [0.27, 0.8, -0.16, 0.07]], { color: 'light' }), halo({ r: 0.13, y: 1.22, z: -0.17, color: 'trim', beads: 3 })],
    weapon: pistol({ body: 'twin', trim: 'accent' }),
  }),
  /** 42 蕾娜：三角船長帽與及踝長外套 */
  rena: outfit({
    sex: 'female', shoulder: 0.018, bulk: 1.1, armBulk: 1.12, legBulk: 1.05, scale: 1.05,
    hair: { fringe: 'veil', sides: [1.24, 1.24], back: 'long', shape: 'wavy', end: 0.96, spread: 0.15, fan: 1.3, extra: hat('tricorn', { color: 'main', emblem: 'swirl' }) },
    parts: [base('inner'), coat({ line: 'vee', bottom: 1.03, add: 0.006 }), corset({ color: 'boots', lace: 'metal' }), sash({ color: 'accent', side: 1, length: 0.42 }), skirt({ n: 8, front: 0.6, back: 0.74, width: 0.08, spread: 0.13, gap: 0.42, lining: 'accent', stripe: 'trim' }), arms({ kind: 'loose', length: 0.95 }), gauntlets({ kind: 'cuff', color: 'main', trim: 'metal' }), legs({ kind: 'legs', top: 0.46, cuff: 'boots', foot: 1.05 }),
      shoulders('fin', { sides: 'L', size: 1.5, color: 'main', trim: 'trim' }), shoulders('dome', { sides: 'R', size: 1.05 }), strap({ side: -1, pouches: 2 })],
    weapon: axe({ head: 'bearded', size: 1.15, color: 'accent' }),
  }),
};
