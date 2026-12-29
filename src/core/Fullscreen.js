const KEY = 'arena-combat.fullscreen';

/**
 * 全螢幕。各瀏覽器分三種情況：
 *  supported 可以直接切換（電腦、Android、iPad）
 *  install   iPhone 的瀏覽器不開放網頁全螢幕，只能「加入主畫面」後從圖示開啟
 *  其他      不顯示按鈕（例如被嵌在別的網頁裡）
 * 已經從主畫面開啟時本來就是全螢幕，也不需要按鈕。
 */
export class Fullscreen {
  #listeners = [];
  #auto;

  constructor() {
    const root = document.documentElement;
    this.installed = window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !document.fullscreenElement || navigator.standalone === true;
    this.supported = !this.installed && Boolean(document.fullscreenEnabled ?? document.webkitFullscreenEnabled) && Boolean(root.requestFullscreen ?? root.webkitRequestFullscreen);
    this.install = !this.installed && !this.supported && /iPhone|iPod/.test(navigator.userAgent);
    try { this.#auto = localStorage.getItem(KEY) !== 'off'; } catch { this.#auto = true; }
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, () => {
      // 用系統手勢或 Esc 離開：這次先尊重玩家，不要下一次點按又跳回全螢幕
      if (!this.active) this.#auto = false;
      this.#listeners.forEach((f) => f());
    });
  }

  get active() {
    return Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
  }

  onChange(listener) {
    this.#listeners.push(listener);
  }

  /** 手機點按選單時自動進入；玩家關掉過就不再自動開 */
  enterAutomatically() {
    if (this.#auto && this.supported && !this.active) this.enter();
  }

  /** 必須在點按的當下呼叫，瀏覽器才會允許。手機同時鎖定橫向 */
  async enter() {
    const root = document.documentElement;
    try {
      await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen());
      await window.screen.orientation?.lock?.('landscape');
    } catch {
      // 被瀏覽器拒絕就維持原樣；電腦不能鎖定方向也屬正常
    }
  }

  /** 按鈕：開或關，並記住這個裝置的選擇 */
  async toggle() {
    const on = !this.active;
    if (on) await this.enter();
    else await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
    this.#auto = on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* 只在這次有效 */ }
  }
}
