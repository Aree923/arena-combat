/** 雙方就位後數幾秒才開打；伺服器（真人對戰）與瀏覽器（練習、試煉）共用同一個數字 */
export const BATTLE_COUNTDOWN = 3;
const MAX_STEP = 0.25; // 開戰瞬間畫面可能停頓一下，不能讓它吃掉整個數字；真人對戰要跟上伺服器，不套用

/**
 * 開戰倒數。只負責計時與通知，不碰戰鬥模擬：倒數期間由 Game 停止推進，
 * 所以戰鬥時間、冷卻與試煉的操作紀錄都從「開戰」那一刻才開始。
 */
export class Countdown {
  #left = null; // null：等待伺服器通知，還沒有數字
  #hold = false;
  #shown = 0;

  /** @param {{onCount:(n:number)=>void, onGo:()=>void}} handlers onCount(0) 表示收起數字 */
  constructor({ onCount, onGo }) {
    Object.assign(this, { onCount, onGo });
    /** 還沒開戰：角色不能行動 */
    this.active = false;
  }

  /** @param {{hold?:boolean}} [options] hold：數到 1 之後停住，等伺服器送來第一步才開戰 */
  start(seconds, { hold = false } = {}) {
    this.active = true;
    this.#left = seconds;
    this.#hold = hold;
    this.#show(Math.ceil(seconds));
  }

  /** 還不能開始數：等對手載入，或有人斷線 */
  wait() {
    this.active = true;
    this.#left = null;
    this.#show(0);
  }

  update(dt) {
    if (!this.active || this.#left === null) return;
    this.#left -= Math.min(dt, this.#hold ? 1 : MAX_STEP);
    if (this.#left > 1e-6) this.#show(Math.ceil(this.#left - 1e-6));
    else if (!this.#hold) this.finish();
  }

  finish() {
    if (!this.active) return;
    this.cancel();
    this.onGo();
  }

  cancel() {
    this.active = false;
    this.#left = null;
    this.#show(0);
  }

  #show(n) {
    if (n === this.#shown) return;
    this.#shown = n;
    this.onCount(n);
  }
}
