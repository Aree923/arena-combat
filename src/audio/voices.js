/**
 * 以屬性音色與每名角色自己的音高、波形、走向，合成 Q、E、大招三個起手音。
 * 每筆為 代號: [屬性, 音高倍率, 波形, 走向]；走向 1 為上揚、-1 為下沉。
 */
const n = (f, d, g, o = {}) => ({ type: 'noise', f, d, g, ...o });
const t = (type, f, d, g, o = {}) => ({ type, f, d, g, ...o });

const TIMBRES = {
  wind: { noise: [800, 3600], root: 420, q: 2.6 },
  thunder: { noise: [3200, 6800], root: 300, q: 0.9 },
  water: { noise: [700, 2200], root: 340, q: 1.7 },
  earth: { noise: [120, 700], root: 120, q: 0.8 },
  physical: { noise: [900, 2900], root: 240, q: 1.3 },
};

const CAST = {
  kyle: ['wind', 1.05, 'triangle', 1], ivan: ['wind', 0.8, 'sine', 1], rock: ['wind', 0.5, 'sawtooth', -1], sean: ['wind', 1.35, 'triangle', -1], noah: ['wind', 1.2, 'sine', 1], gray: ['wind', 0.42, 'square', -1],
  aria: ['wind', 1.9, 'sine', -1], fina: ['wind', 1.5, 'triangle', 1], vera: ['wind', 0.68, 'sawtooth', 1], nova: ['wind', 1.7, 'sine', 1], rena: ['wind', 0.58, 'triangle', -1],
  rinya: ['thunder', 0.9, 'sawtooth', -1], brian: ['thunder', 0.4, 'square', -1], kain: ['thunder', 1.4, 'sawtooth', 1], ilo: ['thunder', 1.15, 'square', 1], vik: ['thunder', 0.46, 'sawtooth', -1],
  eve: ['thunder', 1.25, 'triangle', 1], sia: ['thunder', 1.7, 'sine', 1], luna: ['thunder', 0.55, 'sawtooth', 1], mia: ['thunder', 1.95, 'triangle', -1], erin: ['thunder', 1.55, 'sine', -1], freya: ['thunder', 0.7, 'square', 1],
  aaron: ['water', 0.75, 'sine', 1], sil: ['water', 1.4, 'sine', -1], oz: ['water', 0.36, 'triangle', -1], milo: ['water', 1.6, 'triangle', 1], ed: ['water', 0.62, 'sine', -1], ron: ['water', 0.48, 'triangle', 1],
  lia: ['water', 1.2, 'sine', 1], elsa: ['water', 1.9, 'triangle', -1], nata: ['water', 0.42, 'sine', -1], siro: ['water', 1.5, 'sine', 1], serin: ['water', 1.05, 'triangle', -1],
  quinn: ['earth', 1, 'square', -1], aisa: ['earth', 5, 'sine', 1], kai: ['earth', 1.6, 'triangle', -1], oli: ['earth', 3.2, 'triangle', 1], taro: ['earth', 0.6, 'sine', -1],
  elen: ['earth', 2.6, 'triangle', 1], vicky: ['earth', 6, 'sine', -1], tali: ['earth', 0.8, 'triangle', 1], rico: ['earth', 2.1, 'square', 1], ada: ['earth', 3.8, 'triangle', -1], marg: ['earth', 0.7, 'square', -1],
  arthur: ['physical', 1, 'triangle', 1], iris: ['physical', 0.8, 'sine', -1], hal: ['physical', 0.42, 'sawtooth', -1], silo: ['physical', 1.7, 'triangle', -1], nor: ['physical', 1.3, 'square', -1], glen: ['physical', 0.5, 'sawtooth', 1],
  alice: ['physical', 1.5, 'sine', 1], winnie: ['physical', 1.15, 'triangle', -1], carrie: ['physical', 0.62, 'sawtooth', 1], mirei: ['physical', 1.85, 'sine', -1], aiko: ['physical', 2.1, 'square', 1],
};

function recipes([family, pitch, form, way]) {
  const { noise: [low, high], root, q } = TIMBRES[family];
  const f = root * pitch;
  const bend = (a, b) => (way > 0 ? [a, b] : [b, a]);
  const rough = Math.min(1.4, Math.max(0.6, pitch));
  const soft = form === 'square' || form === 'sawtooth' ? 0.6 : 1; // 方波與鋸齒波較刺耳
  return {
    q: [n(bend(low * rough, high * rough), 0.26, 0.3, { q }), t(form, bend(f, f * 1.9), 0.2, 0.17 * soft)],
    e: [t(form, bend(f * 0.75, f * 1.5), 0.24, 0.17 * soft), t('sine', bend(f * 1.5, f * 2.25), 0.18, 0.1, { at: 0.07 }), n(bend(high * 0.8, low * 1.2), 0.24, 0.24, { q: q * 0.7 })],
    u: [n(bend(low * 0.5, high * 0.7), 0.95, 0.38, { q: q * 0.5 }), t(form, bend(f * 0.5, f), 0.8, 0.17 * soft), t('sine', [f * 0.25, f * 0.4], 0.9, 0.3), t(form, bend(f, f * 1.5), 0.5, 0.09 * soft, { at: 0.22 })],
  };
}

export const VOICES = Object.fromEntries(Object.entries(CAST).flatMap(([id, spec]) => Object.entries(recipes(spec)).map(([slot, recipe]) => [`${id}_${slot}`, recipe])));
