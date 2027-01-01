const KEY_ACTIONS = Object.freeze({ Space: 'dodge', Tab: 'lock', KeyQ: 'skill1', KeyE: 'skill2' });
const AXIS_KEYS = Object.freeze({
  KeyW: ['y', 1], ArrowUp: ['y', 1], KeyS: ['y', -1], ArrowDown: ['y', -1],
  KeyD: ['x', 1], ArrowRight: ['x', 1], KeyA: ['x', -1], ArrowLeft: ['x', -1],
});

/**
 * 鍵盤、滑鼠、觸控與 Pointer Lock。只在 enabled 時收集戰鬥輸入，
 * 以 event.code 判讀，因此中文輸入法開啟時仍可操作。
 */
export class InputController {
  #heldActions = new Set();
  #held = new Set();
  #pressed = new Set();
  #look = { x: 0, y: 0 };
  #stick = { x: 0, y: 0 };
  #abort = new AbortController();

  /**
   * @param {HTMLElement} element 鎖定滑鼠的目標元素
   * @param {{onPause:()=>void}} callbacks
   */
  constructor(element, { onPause }) {
    this.element = element;
    this.onPause = onPause;
    this.enabled = false;
    this.sensitivity = 1;
    /** 瀏覽器拒絕 Pointer Lock 時（例如嵌入頁面），改用未鎖定的滑鼠位移 */
    this.lockUnavailable = false;
    /** 觸控操作中：不鎖定滑鼠，也忽略瀏覽器由觸控模擬出的滑鼠事件 */
    this.touch = false;
    /** @type {(action:string)=>void} 按下的當下通知介面播放回饋；不影響操作本身 */
    this.onPress = () => {};
    const options = { signal: this.#abort.signal };
    window.addEventListener('keydown', this.#onKeyDown, options);
    window.addEventListener('keyup', (e) => {
      this.#held.delete(e.code);
      this.#heldActions.delete(KEY_ACTIONS[e.code]);
    }, options);
    window.addEventListener('mouseup', (e) => e.button === 0 && this.#heldActions.delete('attack'), options);
    window.addEventListener('blur', () => this.enabled && this.onPause(), options);
    document.addEventListener('visibilitychange', () => document.hidden && this.enabled && this.onPause(), options); // 手機切到其他 App
    element.addEventListener('mousedown', this.#onMouseDown, options);
    element.addEventListener('contextmenu', (e) => e.preventDefault(), options);
    document.addEventListener('mousemove', this.#onMouseMove, options);
    document.addEventListener('pointerlockchange', this.#onLockChange, options);
  }

  get isLocked() {
    return document.pointerLockElement === this.element;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.reset();
  }

  reset() {
    this.#held.clear();
    this.#heldActions.clear();
    this.#pressed.clear();
    this.#look.x = this.#look.y = 0;
    this.#stick.x = this.#stick.y = 0;
  }

  /** 以下四個供觸控按鈕與搖桿使用，效果和按鍵相同 */
  press(action) {
    if (!this.enabled) return;
    this.#pressed.add(action);
    this.#heldActions.add(action);
    this.onPress(action);
  }

  release(action) {
    this.#heldActions.delete(action);
  }

  setStick({ x, y }) {
    this.#stick.x = this.enabled ? x : 0;
    this.#stick.y = this.enabled ? y : 0;
  }

  addLook(x, y) {
    if (!this.enabled) return;
    this.#look.x += x;
    this.#look.y += y;
  }

  /** 必須由使用者手勢觸發；瀏覽器可能因剛按過 Esc 而暫時拒絕 */
  async requestLock() {
    if (this.isLocked || this.touch) return;
    try {
      await this.element.requestPointerLock();
      this.lockUnavailable = false;
    } catch {
      this.lockUnavailable = true; // 下一次點擊會再嘗試
    }
  }

  releaseLock() {
    if (this.isLocked) document.exitPointerLock();
  }

  axis() {
    const axis = { ...this.#stick };
    for (const [code, [key, value]] of Object.entries(AXIS_KEYS)) {
      if (this.#held.has(code)) axis[key] = Math.max(-1, Math.min(1, axis[key] + value));
    }
    return axis;
  }

  /** 是否仍按住（長按左鍵蓄力） */
  isHeld(action) {
    return this.#heldActions.has(action);
  }

  /** 丟掉還沒處理的按鍵；按住中的方向不受影響 */
  dropPresses() {
    this.#pressed.clear();
  }

  consume(action) {
    return this.#pressed.delete(action);
  }

  /** 取出並清空累積的滑鼠位移 */
  takeLook() {
    const look = { x: this.#look.x * this.sensitivity, y: this.#look.y * this.sensitivity };
    this.#look.x = this.#look.y = 0;
    return look;
  }

  #onKeyDown = (event) => {
    if (event.code === 'Escape') {
      // 已鎖定滑鼠時，瀏覽器會攔截 Esc 並改發 pointerlockchange
      if (!event.repeat) this.onPause({ toggle: true });
      return;
    }
    if (!this.enabled) return;
    const action = KEY_ACTIONS[event.code];
    if (action || AXIS_KEYS[event.code]) event.preventDefault();
    if (event.repeat) return;
    this.#held.add(event.code);
    if (action) {
      this.#pressed.add(action);
      this.#heldActions.add(action);
      this.onPress(action);
    }
  };

  #onMouseDown = (event) => {
    if (!this.enabled || this.touch) return;
    if (!this.isLocked) this.requestLock();
    if (event.button === 0) {
      this.#pressed.add('attack');
      this.#heldActions.add('attack');
      this.onPress('attack');
    }
    if (event.button === 2) {
      this.#pressed.add('ultimate');
      this.onPress('ultimate');
    }
  };

  #onMouseMove = (event) => {
    if (!this.enabled || !(this.isLocked || this.lockUnavailable)) return;
    this.#look.x += event.movementX;
    this.#look.y += event.movementY;
  };

  #onLockChange = () => {
    if (!this.isLocked && this.enabled) this.onPause({});
  };

  dispose() {
    this.releaseLock();
    this.#abort.abort();
  }
}
