/**
 * 音效配方，全部即時合成，不使用任何外部音檔。
 * 每層：type 為波形或 'noise'；f 為 [起始, 結束] 頻率（noise 為濾波頻率）；
 * d 長度、g 音量、at 延後時間、q 濾波共振、filter 濾波類型。
 */
const n = (f, d, g, o = {}) => ({ type: 'noise', f, d, g, ...o });
const t = (type, f, d, g, o = {}) => ({ type, f, d, g, ...o });

export const SOUNDS = Object.freeze({
  // 武器
  swing_light: [n([2600, 900], 0.13, 0.22, { q: 1.2 })],
  swing_heavy: [n([1300, 320], 0.26, 0.36, { q: 1 }), t('sine', [150, 70], 0.2, 0.18)],
  shot_bow: [t('triangle', [420, 130], 0.12, 0.3), n([3200, 1500], 0.14, 0.14, { at: 0.02 })],
  shot_pistol: [n([4200, 500], 0.1, 0.4, { q: 0.6 }), t('square', [320, 80], 0.07, 0.16)],
  charge_full: [t('sine', [880, 1320], 0.22, 0.2), t('sine', [1320, 1760], 0.18, 0.12, { at: 0.05 })],
  burst: [n([500, 2600], 0.35, 0.34), t('sawtooth', [110, 330], 0.3, 0.16)],
  // 命中與動作
  hit_light: [n([1800, 500], 0.08, 0.36), t('triangle', [260, 120], 0.08, 0.26)],
  hit_heavy: [n([1100, 180], 0.2, 0.5), t('sine', [140, 48], 0.26, 0.5)],
  hurt: [n([900, 260], 0.14, 0.4), t('sawtooth', [190, 90], 0.12, 0.16)],
  dodge: [n([700, 2400], 0.16, 0.24, { q: 0.8 })],
  evade: [t('sine', [980, 1960], 0.16, 0.2), n([5200, 7800], 0.18, 0.1, { filter: 'highpass' })],
  escape: [n([400, 3000], 0.2, 0.3), t('triangle', [330, 660], 0.14, 0.2)],
  stagger: [t('square', [620, 90], 0.42, 0.16), n([2600, 200], 0.4, 0.34)],
  // 屬性
  fire_cast: [n([350, 1500], 0.38, 0.32, { q: 0.7 })],
  fire_impact: [n([1500, 160], 0.4, 0.48, { q: 0.6 }), t('sine', [110, 42], 0.3, 0.4)],
  wind_cast: [n([900, 3400], 0.34, 0.26, { q: 3 })],
  wind_impact: [n([3000, 700], 0.36, 0.32, { q: 2.4 })],
  thunder_cast: [t('sawtooth', [240, 1900], 0.16, 0.14), n([5000, 7000], 0.2, 0.16, { filter: 'highpass' })],
  thunder_impact: [n([6500, 260], 0.32, 0.5, { q: 0.5 }), t('sawtooth', [1500, 60], 0.18, 0.2)],
  water_cast: [t('sine', [300, 760], 0.24, 0.24), t('sine', [500, 1100], 0.16, 0.14, { at: 0.08 })],
  water_impact: [n([1700, 380], 0.4, 0.34, { q: 1.6 }), t('sine', [520, 170], 0.26, 0.2)],
  earth_cast: [n([160, 420], 0.38, 0.5, { q: 0.9 })],
  earth_impact: [n([620, 80], 0.5, 0.6, { q: 0.7 }), t('sine', [88, 34], 0.46, 0.6)],
  physical_cast: [n([1700, 3000], 0.18, 0.24, { q: 1.4 }), t('triangle', [520, 780], 0.14, 0.12)],
  physical_impact: [t('triangle', [1200, 420], 0.16, 0.24), n([2400, 420], 0.18, 0.4)],
  // 19 焰心・阿爾
  ember_ignite: [n([260, 2400], 0.45, 0.32, { q: 0.9 }), t('triangle', [220, 440], 0.4, 0.16)],
  ember_dash: [n([500, 3600], 0.26, 0.36, { q: 1 }), t('sawtooth', [90, 260], 0.24, 0.14)],
  ember_domain: [n([120, 900], 0.95, 0.42, { q: 0.8 }), t('sine', [55, 110], 0.9, 0.36)],
  // 介面
  ui_click: [t('triangle', [660, 880], 0.06, 0.16)],
  battle_start: [t('triangle', [330, 330], 0.14, 0.2), t('triangle', [495, 495], 0.3, 0.22, { at: 0.13 })],
  victory: [t('triangle', [523, 523], 0.16, 0.2), t('triangle', [659, 659], 0.16, 0.2, { at: 0.14 }), t('triangle', [784, 784], 0.5, 0.24, { at: 0.28 })],
  defeat: [t('triangle', [392, 370], 0.26, 0.2), t('triangle', [294, 262], 0.6, 0.22, { at: 0.24 })],
});

export function getSound(name) {
  const recipe = SOUNDS[name];
  if (!recipe) throw new Error(`Unknown sound: ${name}`);
  return recipe;
}
