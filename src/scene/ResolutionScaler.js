/**
 * 決定 3D 畫面用多少像素繪製（ratio＝每個 CSS 像素畫幾個實際像素）。純邏輯，不碰瀏覽器。
 *
 * 降低解析度只是手段：降了卻沒有變順，代表瓶頸不在這裡（例如手機省電模式把畫面鎖在 30 FPS），
 * 就恢復原本的清晰度，之後很久才再試一次。這樣畫面不會一路糊下去回不來。
 */
export const QUALITIES = Object.freeze([
  Object.freeze({ id: 'auto', name: '自動', summary: '先用清晰的畫面，真的跑不順才稍微降低。' }),
  Object.freeze({ id: 'sharp', name: '清晰', summary: '固定用最高解析度，較耗電，舊機型可能變慢。' }),
  Object.freeze({ id: 'smooth', name: '流暢', summary: '降低解析度與陰影，優先維持順暢與省電。' }),
]);
export const DEFAULT_QUALITY = 'auto';
export const isQuality = (id) => QUALITIES.some((q) => q.id === id);

/** @param {{density:number, coarse:boolean}} screen density 是螢幕像素密度；coarse 是手機或平板 */
export function qualityLimits(id, { density, coarse }) {
  const cap = (value) => Math.min(density, value);
  const table = coarse
    ? { auto: { min: cap(1.4), start: cap(2), max: cap(2.5), shadow: 1024 }, sharp: { min: cap(3), start: cap(3), max: cap(3), shadow: 2048 }, smooth: { min: cap(1), start: cap(1.5), max: cap(1.5), shadow: 1024 } }
    : { auto: { min: cap(density > 1.2 ? 1 : 0.8), start: cap(2), max: cap(2), shadow: 2048 }, sharp: { min: cap(2), start: cap(2), max: cap(2), shadow: 2048 }, smooth: { min: cap(0.6), start: cap(0.85), max: cap(1), shadow: 1024 } };
  return table[id] ?? table[DEFAULT_QUALITY];
}

const SLOW = 1 / 45; // 每幀超過這個時間才算不順
const FAST = 1 / 54;
const WINDOW = 1.5; // 秒；用這段時間的中位數判斷，單次停頓不影響
const SETTLE = 0.5; // 改變解析度後先不計時
const GAIN = 0.88; // 每幀時間至少縮短到這個比例，才算「真的有變順」
const HOLD = 60;

export class ResolutionScaler {
  #samples = [];
  #time = 0;
  #skip = 1.5;
  #trial = null; // 正在試的改變：{ from, baseline, up }
  #quick = 0;
  #hold = { down: 0, up: 0 }; // 這段時間內不再嘗試
  #failures = { down: 0, up: 0 };

  constructor(limits) {
    this.limits = limits;
    this.ratio = limits.start;
  }

  /** 載入或切換畫面後呼叫：這段時間的停頓不是解析度造成的 */
  settle(seconds = 1.5) {
    this.#skip = Math.max(this.#skip, seconds);
    this.#samples = [];
    this.#time = 0;
    this.#trial = null;
  }

  /** @param {number} delta 真實影格時間（秒） @returns {boolean} 解析度是否改變 */
  push(delta) {
    const { min, max } = this.limits;
    if (min >= max || delta <= 0 || delta > 0.25) return false; // 固定解析度，或剛切回分頁
    this.#hold.down -= delta;
    this.#hold.up -= delta;
    if (this.#skip > 0) { this.#skip -= delta; return false; }
    this.#samples.push(delta);
    this.#time += delta;
    if (this.#time < WINDOW) return false;
    const frame = this.#samples.sort((a, b) => a - b)[this.#samples.length >> 1];
    this.#samples = [];
    this.#time = 0;
    return this.#set(this.#trial ? this.#judge(frame) : this.#propose(frame));
  }

  #propose(frame) {
    const { min, max } = this.limits;
    const { ratio } = this;
    this.#quick = frame < FAST ? this.#quick + 1 : 0;
    if (frame > SLOW && ratio > min && this.#hold.down <= 0) {
      this.#trial = { from: ratio, baseline: frame, up: false };
      return Math.max(min, ratio * 0.82);
    }
    if (this.#quick >= 3 && ratio < max && this.#hold.up <= 0) {
      this.#trial = { from: ratio, baseline: frame, up: true };
      return Math.min(max, ratio * 1.12);
    }
    return ratio;
  }

  #judge(frame) {
    const { from, baseline, up } = this.#trial;
    if (up) {
      this.#trial = null;
      this.#quick = 0;
      return frame > FAST * 1.08 ? this.#giveUp('up', from) : this.ratio;
    }
    if (frame <= baseline * GAIN) { this.#trial = null; return this.ratio; }
    if (this.ratio > this.limits.min) return Math.max(this.limits.min, this.ratio * 0.82); // 螢幕更新是一格一格的，再降一階才看得出差別
    this.#trial = null;
    return this.#giveUp('down', from);
  }

  /** 沒有效果就退回；每失敗一次，下次嘗試就等得更久 */
  #giveUp(way, from) {
    this.#hold[way] = HOLD * 4 ** this.#failures[way]++;
    return from;
  }

  #set(next) {
    if (Math.abs(next - this.ratio) < 0.01) return false;
    this.ratio = next;
    this.#skip = SETTLE;
    return true;
  }
}
