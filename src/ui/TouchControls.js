import { ENERGY } from '../config/balanceConfig.js';
import { clamp } from '../core/math.js';
import { el } from './dom.js';

const STICK_RADIUS = 52; // 搖桿頭可離開中心的最大距離（像素）
const DEAD_ZONE = 0.16;
const FULL_AT = 0.62; // 推到六成就是全速，和鍵盤的移動速度相同
const LOOK_SCALE = 1.7;

const BUTTONS = Object.freeze({
  attack: '普攻', dodge: '閃避', skill1: '技能1', skill2: '技能2', ultimate: '大招',
});

/** 把手指位移換成方向：中央不反應，超過 FULL_AT 一律全速 */
export function stickAxis(dx, dy, radius = STICK_RADIUS) {
  const length = Math.hypot(dx, dy);
  const push = Math.min(1, length / radius);
  if (push < DEAD_ZONE) return { x: 0, y: 0 };
  const strength = clamp((push - DEAD_ZONE) / (FULL_AT - DEAD_ZONE), 0.25, 1);
  return { x: (dx / length) * strength, y: (-dy / length) * strength };
}

/**
 * 手機觸控操作。只負責把手指換成 InputController 的輸入，
 * 之後和鍵盤滑鼠走完全相同的路徑，所以傷害、冷卻與規則沒有差別。
 */
export class TouchControls {
  #stick = null; // 正在操作搖桿的手指
  #look = null;
  #held = new Map(); // 手指 → 按鈕

  constructor(input, surface) {
    this.input = input;
    this.knob = el('i');
    this.base = el('div', { class: 'stick-base' }, this.knob);
    this.zone = el('div', { class: 'stick-zone', 'aria-label': '移動搖桿' }, this.base);
    this.buttons = Object.fromEntries(Object.entries(BUTTONS).map(([action, label]) => [action, this.#createButton(action, label)]));
    this.root = el('div', { class: 'touch' }, this.zone, el('div', { class: 'pad' }, ...Object.values(this.buttons).map((b) => b.root)));
    this.#bindStick();
    this.#bindLook(surface);
    // 長按不可跳出選單、不可選字
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }

  #createButton(action, label) {
    const count = el('b');
    const root = el('button', { type: 'button', class: `tb tb-${action}`, tabIndex: -1, 'aria-label': label }, el('span', {}, label), count);
    root.dataset.action = action;
    root.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.input.enabled) return;
      root.setPointerCapture?.(e.pointerId); // 手指滑出按鈕也收得到放開
      this.#held.set(e.pointerId, action);
      root.classList.add('down');
      if (root.dataset.usable !== 'false') this.input.press(action);
    });
    const up = (e) => {
      if (this.#held.get(e.pointerId) !== action) return;
      this.#held.delete(e.pointerId);
      root.classList.remove('down');
      this.input.release(action);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(type, up);
    return { root, count, last: '' };
  }

  #bindStick() {
    const { zone } = this;
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.#stick || !this.input.enabled) return;
      zone.setPointerCapture?.(e.pointerId);
      // 搖桿移到手指下，盲操作時不必先找到它；放開後回到原位
      const box = zone.getBoundingClientRect();
      const margin = STICK_RADIUS + 8;
      const x = clamp(e.clientX - box.left, margin, box.width - margin);
      const y = clamp(e.clientY - box.top, margin, box.height - margin);
      this.base.style.translate = `${x - this.base.offsetLeft - this.base.offsetWidth / 2}px ${y - this.base.offsetTop - this.base.offsetHeight / 2}px`;
      this.#stick = { id: e.pointerId, x: box.left + x, y: box.top + y };
      zone.classList.add('down');
      this.#moveStick(e);
    });
    zone.addEventListener('pointermove', (e) => this.#stick?.id === e.pointerId && this.#moveStick(e));
    const up = (e) => this.#stick?.id === e.pointerId && this.#releaseStick();
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(type, up);
  }

  #moveStick(e) {
    const dx = e.clientX - this.#stick.x;
    const dy = e.clientY - this.#stick.y;
    const scale = Math.min(1, STICK_RADIUS / Math.max(1, Math.hypot(dx, dy)));
    this.knob.style.translate = `${dx * scale}px ${dy * scale}px`;
    this.input.setStick(stickAxis(dx, dy));
  }

  #releaseStick() {
    this.#stick = null;
    this.zone.classList.remove('down');
    this.base.style.translate = this.knob.style.translate = '';
    this.input.setStick({ x: 0, y: 0 });
  }

  /** 在畫面空白處滑動可暫時轉動鏡頭，和滑鼠相同 */
  #bindLook(surface) {
    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && !this.#look) this.#look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointermove', (e) => {
      if (this.#look?.id !== e.pointerId) return;
      this.input.addLook((e.clientX - this.#look.x) * LOOK_SCALE, (e.clientY - this.#look.y) * LOOK_SCALE);
      Object.assign(this.#look, { x: e.clientX, y: e.clientY });
    });
    const end = (e) => this.#look?.id === e.pointerId && (this.#look = null);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  /** 離開戰鬥、暫停或切到背景時全部放開，不會留下卡住的輸入 */
  reset() {
    this.#releaseStick();
    this.#held.clear();
    this.#look = null;
    for (const b of Object.values(this.buttons)) b.root.classList.remove('down');
  }

  /** 依角色目前狀態更新冷卻與能量；只在變化時寫入 DOM */
  update(character) {
    const { skills } = character;
    const cooldown = (remaining, total) => ({ ratio: 1 - Math.min(1, remaining / total), text: remaining > 0 ? (remaining < 1 ? remaining.toFixed(1) : String(Math.ceil(remaining))) : '', usable: remaining <= 0 });
    this.#paint('dodge', cooldown(character.dodgeCooldown, character.dodge.cooldown));
    for (const slot of ['skill1', 'skill2']) this.#paint(slot, cooldown(skills.remaining(slot), skills.skills[slot].cooldown));
    const energy = skills.energy / ENERGY.max;
    this.#paint('ultimate', { ratio: energy, text: energy < 1 ? `${Math.floor(energy * 100)}%` : '', usable: skills.isReady('ultimate') });
  }

  #paint(action, { ratio, text, usable }) {
    const button = this.buttons[action];
    const key = `${Math.round(ratio * 60)}|${text}|${usable}`;
    if (key === button.last) return;
    button.last = key;
    button.count.textContent = text;
    button.root.style.setProperty('--ratio', String(Math.round(ratio * 60) / 60));
    // 冷卻快結束時的按下仍會送出，由遊戲的預先輸入處理；大招能量不足則完全不送
    button.root.dataset.usable = String(usable || action !== 'ultimate');
    button.root.classList.toggle('ready', usable);
    button.root.setAttribute('aria-disabled', String(!usable));
  }
}
