/**
 * 主畫面的背景場景：雲上神殿、試煉六區與天穹鬥技場輪流出現。
 * 每次開遊戲、每次打完回到主選單都換下一個；停在主選單時每隔一段時間也會淡入下一個。
 * 換場景要重新建立網格，會停頓一下：先把目前的畫面拍下來蓋在上面，新場景畫好之後才淡出，玩家看不到停頓。
 */
export const BACKDROPS = Object.freeze([null, 'fire', 'water', 'duel', 'wind', 'earth', 'thunder', 'physical']);
const KEY = 'arena-combat.backdrop';
const INTERVAL = 18; // 停在主選單幾秒換下一個
const FADE = 1400; // 毫秒
const COVER_WIDTH = 1280; // 蓋在上面的畫面只出現一秒多，不必用到完整解析度

export class Backdrop {
  #index = 0;
  #time = 0;
  #step = 'idle'; // idle → covered（已蓋住，下一幀換場景）→ drawn（新場景這一幀畫好，可以淡出）
  #fading = null;

  /** @param {import('./SceneManager.js').SceneManager} scene */
  constructor(scene) {
    this.scene = scene;
    this.cover = document.createElement('canvas');
    this.cover.className = 'backdrop-cover';
    this.cover.hidden = true;
    scene.canvas.after(this.cover);
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    try { this.#index = (Number(localStorage.getItem(KEY)) || 0) % BACKDROPS.length; } catch { /* 從神殿開始 */ }
    this.#remember();
  }

  /** 目前輪到的場景；null 為雲上神殿 */
  get region() {
    return BACKDROPS[this.#index];
  }

  advance() {
    this.#index = (this.#index + 1) % BACKDROPS.length;
    this.#time = 0;
    this.#remember();
  }

  /** 存的是下一次開遊戲要用的場景 */
  #remember() {
    try { localStorage.setItem(KEY, String((this.#index + 1) % BACKDROPS.length)); } catch { /* 下次從頭開始 */ }
  }

  /** 每幀繪製前。@param {boolean} waiting 正停在主選單 */
  update(delta, waiting) {
    if (!waiting) {
      if (this.#step === 'covered' || this.#fading) this.#uncover();
      this.#step = 'idle';
      this.#time = 0;
      return;
    }
    if (this.#step === 'covered') {
      this.advance();
      this.scene.setRegion(this.region);
      this.#step = 'drawn';
    } else if (this.scene.look && !this.calm.matches && this.scene.quality !== 'smooth') this.#time += Math.min(delta, 0.25); // 選「流暢」的裝置只在進出主選單時換
  }

  /** 每幀繪製後；畫布的內容只有在同一個工作裡才讀得到 */
  afterRender() {
    if (this.#step === 'drawn') {
      this.#step = 'idle';
      this.#fading = this.cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, easing: 'ease-in-out', fill: 'forwards' });
      this.#fading.onfinish = () => this.#uncover();
    } else if (this.#step === 'idle' && this.#time >= INTERVAL) {
      const { canvas } = this.scene;
      const scale = Math.min(1, COVER_WIDTH / canvas.width);
      this.#uncover();
      this.cover.width = Math.round(canvas.width * scale);
      this.cover.height = Math.round(canvas.height * scale);
      this.cover.getContext('2d').drawImage(canvas, 0, 0, this.cover.width, this.cover.height);
      this.cover.hidden = false;
      this.#time = 0;
      this.#step = 'covered';
    }
  }

  #uncover() {
    this.#fading?.cancel();
    this.#fading = null;
    this.cover.hidden = true;
    this.cover.width = this.cover.height = 1; // 釋放記憶體
  }
}
