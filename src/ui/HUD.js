import * as THREE from 'three';
import { el } from './dom.js';
import { effectIcon } from './effectIcons.js';
import { ActionBar } from './hud/ActionBar.js';
import { DamageNumbers } from './hud/DamageNumbers.js';
import { LockMarker } from './hud/LockMarker.js';
import { play } from './hud/meter.js';
import { toScreen } from './hud/plateLayout.js';
import { NameplateLayer } from './hud/Nameplates.js';
import { SelfPanel } from './hud/SelfPanel.js';
import { VitalsBar } from './hud/VitalsBar.js';

const HINT_DURATION = 14;
const BRIEFING_SECONDS = 5;
const STATUS_HOLD = 1.1; // 失衡、脫身等短暫狀態在狀態列停留的秒數
const MEASURE_EVERY = 0.4; // 重新量測固定元件位置的間隔（秒）；只用來讓名牌避開它們

/**
 * 戰鬥 HUD 的組合根。每場戰鬥 bind 一次，之後只在數值改變時更新 DOM。
 * 角色一律由 session.roster 提供並以 ID 對應，不假設場上只有兩個人。
 */
export class HUD {
  #hintTimer = 0;
  #briefingTimer = 0;
  #statusTimer = 0;
  #measureTimer = 0;
  #layout = null;
  #point = new THREE.Vector3();

  /** @param {import('./TouchControls.js').TouchControls} touch */
  constructor(touch) {
    this.touch = touch;
    this.self = new SelfPanel();
    this.vitals = new VitalsBar();
    this.plates = new NameplateLayer();
    this.marker = new LockMarker();
    this.actions = new ActionBar();
    this.numbers = new DamageNumbers();
    touch.attach(this.actions.items);
    touch.input.onPress = (action) => this.actions.pressed(action);
    this.status = el('div', { class: 'status', role: 'status' });
    this.menuButton = el('button', { type: 'button', class: 'menu-button', tabIndex: -1, 'aria-label': '選單' }, '選單');
    this.notice = el('div', { class: 'notice', role: 'status' });
    /** 開戰前的 3、2、1 */
    this.count = el('div', { class: 'countdown', role: 'status', hidden: true });
    /** 試煉開場的效果提示：幾秒後消失，戰鬥中不佔畫面 */
    this.briefing = el('div', { class: 'briefing', role: 'status', hidden: true });
    this.hint = el('div', { class: 'hint' }, ...[['WASD', '移動'], ['Tab', '鎖定'], ['長按左鍵', '重攻擊'], ['Esc', '暫停']].map(([key, text]) => el('span', {}, el('kbd', {}, key), text)));
    this.safe = el('div', { class: 'hud-safe' });
    this.root = el('div', { class: 'hud', hidden: true }, this.safe, this.marker.root, this.plates.root, this.numbers.root, this.self.root, this.vitals.root, this.status, this.menuButton, this.notice, this.count, this.briefing, this.hint, touch.root, this.actions.root);
    const remeasure = () => (this.#measureTimer = 0);
    window.addEventListener('resize', remeasure);
    new ResizeObserver(remeasure).observe(this.self.root); // 狀態標籤出現時面板會變高
  }

  /** @param {{local:string, foe:string}} [names] 真人對戰的玩家名稱；單人模式不傳 */
  bind({ simulation, roster, difficulty }, names) {
    const { events } = simulation;
    // 真人對戰以玩家名稱為主、角色名稱為輔；單人模式只有角色名稱，對手另標示難度
    const titles = (e, name) => (name ? { label: name, tag: e.character.config.name } : { label: e.character.config.name, tag: e.faction === 'enemy' ? difficulty.name : '' });
    const me = roster.find((e) => e.faction === 'self');
    this.roster = new Map(roster.map((e) => [e.id, e]));
    this.selfId = me.id;
    this.self.bind({ ...me, ...titles(me, names?.local) });
    this.vitals.bind(me);
    this.actions.bind(me.character);
    this.plates.bind(roster.filter((e) => e !== me).map((e) => ({ ...e, ...titles(e, e.faction === 'enemy' ? names?.foe : null) })));
    this.marker.reset();
    this.numbers.reset();
    this.connection = '';
    this.preparing = false;
    this.latency = null;
    this.root.classList.toggle('versus', !!names);
    this.#statusTimer = 0;
    this.#measureTimer = 0;
    this.#hintTimer = HINT_DURATION;
    this.hint.hidden = false;
    this.#briefingTimer = 0;
    this.briefing.hidden = true;
    this.notice.classList.remove('show');
    this.#listen(events, me.character);
  }

  /** @param {{kind:'buff'|'debuff'|'boss', icon:string, name:string, value:string}[]} effects 只列出對這名角色有作用的 */
  showBriefing(effects) {
    this.briefing.replaceChildren(...effects.map(({ kind, icon, name, value }) => el('span', { class: kind }, el('i', { innerHTML: effectIcon(icon) }), name, el('b', {}, value))));
    this.briefing.hidden = effects.length === 0;
    this.#briefingTimer = BRIEFING_SECONDS;
  }

  #listen(events, player) {
    const enemies = new Set([...this.roster.values()].filter((e) => e.faction === 'enemy').map((e) => e.character));
    events.on('hit', ({ target, damage, attack, counter }) => {
      this.numbers.show(target, damage, { taken: target === player, big: counter || attack.reaction === 'knockback' });
      if (counter && enemies.has(target)) this.announce('反擊！');
    });
    events.on('tick', ({ target, damage }) => this.numbers.show(target, damage, { taken: target === player, small: true }));
    events.on('cloneHit', ({ target, damage }) => this.numbers.show(target, damage, { taken: target === player, small: true }));
    events.on('cloneHurt', ({ clone, damage }) => this.numbers.show(clone, damage, { small: true }));
    events.on('burst', ({ character, burst }) => character === player && this.announce(burst.name));
    events.on('escaped', ({ character }) => this.#announceStatus(character === player ? '脫身' : '對手脫身'));
    events.on('staggered', ({ target }) => this.#announceStatus(target === player ? '失去平衡' : '對手失衡'));
    events.on('evaded', ({ target }) => target === player && this.announce('閃避成功，反擊強化'));
    // 圖標的「已發動」回饋以模擬的事件為準，不是按鍵
    events.on('attackStarted', ({ character }) => character === player && this.actions.used('attack'));
    events.on('dodged', ({ character }) => character === player && this.actions.used('dodge'));
    events.on('skillStarted', ({ character, skill }) => character === player && this.actions.used(skill.slot));
  }

  #announceStatus(text) {
    this.announce(text);
    this.#setStatus(text);
    this.#statusTimer = STATUS_HOLD;
  }

  #setStatus(state) {
    const text = this.latency === null ? state : `${state}・${this.latency} ms`;
    if (this.status.textContent !== text) this.status.textContent = text;
  }

  /** 目前戰鬥狀態：連線問題 → 勝負 → 短暫事件 → 對手出招 → 戰鬥中 */
  #updateStatus(dt) {
    if (this.connection) return this.#setStatus(this.connection);
    if (this.preparing) return this.#setStatus('準備開戰');
    const all = [...this.roster.values()];
    const enemies = all.filter((e) => e.faction === 'enemy');
    if (enemies.every((e) => !e.character.isAlive) || all.every((e) => e.faction === 'enemy' || !e.character.isAlive)) return this.#setStatus('勝負已分');
    this.#statusTimer -= dt;
    if (this.#statusTimer > 0) return undefined;
    const casting = enemies.map(({ character: { attack } }) => (attack?.def.slot && attack.elapsed < attack.def.windup ? attack.def.name : '')).find(Boolean);
    return this.#setStatus(casting ? `對手施放 ${casting}` : '戰鬥中');
  }

  announce(text) {
    this.notice.textContent = text;
    play(this.notice, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, transform: 'none', offset: 0.7 }, { opacity: 0, transform: 'none' }], { duration: 1100 });
  }

  /** @param {number} n 0 表示收起 */
  showCount(n) {
    this.count.hidden = n === 0;
    if (n === 0) return;
    this.count.textContent = n;
    play(this.count, [{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'none', offset: 0.18 }, { opacity: 1, transform: 'none', offset: 0.75 }, { opacity: 0.25, transform: 'scale(0.86)' }], { duration: 1000, fill: 'forwards' });
  }

  /** 固定元件的位置只偶爾量一次，名牌每幀避開它們 */
  #measure(dt) {
    this.#measureTimer -= dt;
    if (this.#layout && this.#measureTimer > 0) return this.#layout;
    this.#measureTimer = MEASURE_EVERY;
    const rect = (node) => { const { left: l, top: t, right: r, bottom: b } = node.getBoundingClientRect(); return { l, t, r, b }; };
    const { l, t, r, b } = rect(this.safe);
    this.#layout = {
      width: window.innerWidth, height: window.innerHeight, vitals: rect(this.vitals.root),
      bounds: { l: l + 8, t: t + 8, r: r - 8, b: b - 60 },
      obstacles: [this.self.root, this.self.chips.root, this.vitals.root, this.status, this.menuButton, ...Object.values(this.actions.items).map((i) => i.root), this.touch.base].map(rect).filter((o) => o.r > o.l),
    };
    return this.#layout;
  }

  /** 有角色的身體落在生命值後面嗎？往鏡頭方向閃避的瞬間才會發生 */
  #coversSomeone(box, camera, width, height) {
    for (const { view, character } of this.roster.values()) {
      if (!character.isAlive) continue;
      const foot = toScreen(this.#point.copy(view.position), camera, width, height);
      if (foot.behind || foot.y < box.t) continue;
      const head = toScreen(this.#point.copy(view.position).setY(view.position.y + view.height), camera, width, height);
      const half = (foot.y - head.y) * 0.18;
      if (head.y < box.b && foot.x + half > box.l && foot.x - half < box.r) return true;
    }
    return false;
  }

  update(dt, { lockOn, camera }) {
    const player = this.roster.get(this.selfId).character;
    const target = lockOn.target?.isAlive ? this.roster.get(lockOn.target.id) : null;
    this.self.update(player);
    this.vitals.update(player);
    this.actions.update(dt, player);
    const { width, height, bounds, obstacles, vitals } = this.#measure(dt); // 要在內容更新後量，否則第一幀會量到空白時的高度
    this.vitals.root.classList.toggle('yield', this.#coversSomeone(vitals, camera, width, height));
    this.root.classList.toggle('danger', this.vitals.isLow);
    this.plates.update(dt, { camera, targetId: target?.id ?? null, width, height, bounds, obstacles });
    this.marker.update(target, camera, width, height);
    this.numbers.update(dt, camera, width, height);
    this.#updateStatus(dt);
    if (this.#briefingTimer > 0) {
      this.#briefingTimer -= dt;
      if (this.#briefingTimer <= 0) this.briefing.hidden = true;
    }
    if (this.#hintTimer > 0) {
      this.#hintTimer -= dt;
      if (this.#hintTimer <= 0) this.hint.hidden = true;
    }
  }
}
