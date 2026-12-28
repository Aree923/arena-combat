import { ENERGY } from '../../config/balanceConfig.js';
import { COMBAT_STATE as C } from '../../combat/CombatState.js';
import { el } from '../dom.js';
import { play, setText } from './meter.js';
import { iconMarkup } from './skillIcons.js';

/** 五個動作。電腦排成一列、手機排成拇指弧線，是同一組節點，只由 CSS 換位置 */
export const ACTIONS = Object.freeze({
  attack: { label: '普攻', key: '左鍵' },
  dodge: { label: '閃避', key: 'Space' },
  skill1: { label: '技能一', key: 'Q' },
  skill2: { label: '技能二', key: 'E' },
  ultimate: { label: '必殺', key: '右鍵' },
});
const NAMES_SECONDS = 9; // 開場先顯示名稱，之後只留圖標
const seconds = (s) => (s <= 0 ? '' : s < 1 ? s.toFixed(1) : String(Math.ceil(s)));

function createAction(action, { label, key }) {
  const face = el('div', { class: 'act-icon' });
  const ring = el('div', { class: 'act-ring' });
  ring.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="track" cx="32" cy="32" r="30"/><circle class="value" cx="32" cy="32" r="30" pathLength="100"/></svg>';
  const flash = el('div', { class: 'act-flash' });
  const time = el('b', { class: 'act-time' });
  const name = el('span', { class: 'act-name' });
  const pips = el('span', { class: 'act-pips' });
  const root = el('button', { type: 'button', class: `act act-${action}`, tabIndex: -1, 'aria-label': label },
    el('div', { class: 'act-face' }, face, el('div', { class: 'act-mask' }), flash, time), ring, pips, el('kbd', { class: 'act-key' }, key), name);
  root.dataset.action = action;
  return { root, face, flash, time, name, pips, last: '', ready: null, info: null };
}

/** 技能圖標列：圖案、冷卻、能量、可否使用、按下回饋、快捷鍵與說明 */
export class ActionBar {
  #names = 0;

  constructor() {
    this.items = Object.fromEntries(Object.entries(ACTIONS).map(([action, spec]) => [action, createAction(action, spec)]));
    this.tip = el('div', { class: 'act-tip', role: 'tooltip', hidden: true });
    this.root = el('div', { class: 'action-bar' }, ...Object.values(this.items).map((i) => i.root), this.tip);
    for (const [action, { root }] of Object.entries(this.items)) {
      root.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && this.#showTip(action));
      root.addEventListener('pointerleave', () => (this.tip.hidden = true));
    }
  }

  bind(character) {
    const { config, dodge, skills, weapon } = character;
    const info = {
      attack: { name: '普通攻擊', text: `${weapon.attacks.length} 段連擊；長按蓄力，放開使出重攻擊` },
      dodge: { name: dodge.name ?? '閃避', text: `朝移動方向閃避；受擊時可脫身`, cost: `冷卻 ${dodge.cooldown} 秒` },
    };
    for (const slot of ['skill1', 'skill2', 'ultimate']) {
      const { name, summary, cooldown, energyCost } = skills.skills[slot];
      info[slot] = { name, text: summary ?? '', cost: energyCost ? `能量 ${energyCost}` : `冷卻 ${cooldown} 秒` };
    }
    for (const [action, item] of Object.entries(this.items)) {
      item.info = info[action];
      item.face.innerHTML = iconMarkup(config, action); // 程式內建的圖形
      item.name.textContent = info[action].name;
      item.root.setAttribute('aria-label', `${ACTIONS[action].label}：${info[action].name}`);
      item.last = '';
      item.ready = null;
    }
    this.items.attack.pips.replaceChildren(...weapon.attacks.map(() => el('i')));
    this.root.dataset.element = config.element;
    this.tip.hidden = true;
    this.#names = NAMES_SECONDS;
  }

  #showTip(action) {
    const { info, root } = this.items[action];
    if (!info) return;
    this.tip.replaceChildren(el('strong', {}, info.name), el('span', {}, info.text), el('em', {}, [ACTIONS[action].key, info.cost].filter(Boolean).join('・')));
    this.tip.hidden = false;
    this.tip.style.right = `${Math.max(0, this.root.offsetWidth - root.offsetLeft - root.offsetWidth)}px`;
  }

  /** 按下的當下：能用就下壓，不能用就左右晃並轉紅，讓玩家知道有按到 */
  pressed(action) {
    const item = this.items[action];
    if (!item) return;
    const face = item.root.firstChild;
    if (item.ready === false) play(face, [{ transform: 'translateX(-4px)', boxShadow: 'inset 0 0 0 3px #ff5a5a' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 230 });
    else play(face, [{ transform: 'scale(0.86)' }, { transform: 'scale(1.05)', offset: 0.6 }, { transform: 'none' }], { duration: 200 });
  }

  /** 動作真的發動了：由模擬的事件觸發，不是按鍵 */
  used(action) {
    const item = this.items[action];
    if (!item) return;
    play(item.flash, [{ opacity: 0.55 }, { opacity: 0 }], { duration: 240 });
    play(item.root.children[1], [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.42)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 1 }], { duration: 340 });
  }

  /** 只在變化時寫入 DOM */
  update(dt, character) {
    if (this.#names > 0) this.#names -= dt;
    this.root.classList.toggle('named', this.#names > 0);
    const { skills, attack, weapon, state } = character;
    const cooldown = (left, total) => ({ ratio: 1 - Math.min(1, left / total), text: seconds(left), ready: left <= 0 });
    this.#paint('attack', { ratio: attack?.charging ? attack.chargeRatio : 1, text: '', ready: true });
    this.#paint('dodge', cooldown(character.dodgeCooldown, character.dodge.cooldown));
    for (const slot of ['skill1', 'skill2']) this.#paint(slot, cooldown(skills.remaining(slot), skills.skills[slot].cooldown));
    const energy = skills.energy / ENERGY.max;
    this.#paint('ultimate', { ratio: energy, text: energy < 1 ? `${Math.floor(energy * 100)}%` : '', ready: skills.isReady('ultimate') });

    const { root, pips } = this.items.attack;
    root.classList.toggle('charging', !!attack?.charging);
    const step = character.comboTimer > 0 || state.is(C.ATTACKING) ? character.comboIndex : 0;
    if (pips.dataset.step !== String(step)) {
      pips.dataset.step = String(step);
      [...pips.children].forEach((p, i) => p.classList.toggle('on', i < step && step <= weapon.attacks.length));
    }
    // 受擊、失衡或倒地時整列轉暗；此時若能脫身，閃避會單獨亮起
    this.root.classList.toggle('blocked', state.is(C.HIT, C.STUNNED, C.DEFEATED));
    this.items.dodge.root.classList.toggle('escape', character.canEscape);
  }

  #paint(action, { ratio, text, ready }) {
    const item = this.items[action];
    const key = `${Math.round(ratio * 60)}|${text}|${ready}`;
    if (key === item.last) return;
    item.last = key;
    setText(item.time, text);
    item.root.style.setProperty('--ratio', String(Math.round(ratio * 60) / 60));
    // 冷卻快結束時的按下仍會送出，由遊戲的預先輸入處理；大招能量不足則完全不送
    item.root.dataset.usable = String(ready || action !== 'ultimate');
    if (item.ready === ready) return;
    const wasWaiting = item.ready === false;
    item.ready = ready;
    item.root.classList.toggle('ready', ready);
    item.root.setAttribute('aria-disabled', String(!ready));
    if (!ready || !wasWaiting) return;
    const duration = action === 'ultimate' ? 620 : 300;
    play(item.flash, [{ opacity: 0.7 }, { opacity: 0 }], { duration });
    play(item.root.firstChild, [{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration });
  }
}
