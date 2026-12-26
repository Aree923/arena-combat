import * as THREE from 'three';
import { ENERGY, ESCAPE, POISE, STATUS_EFFECTS } from '../config/balanceConfig.js';
import { BURST_COST, RESOURCE_RULES } from '../elements/elementDefinitions.js';
import { el, keyList } from './dom.js';

const NUMBER_POOL = 18;
const NUMBER_LIFE = 0.75;
const HINT_DURATION = 14;
const STATUS_HOLD = 1.1; // 失衡、脫身等短暫狀態在狀態列停留的秒數

function createBar() {
  const ghost = el('i', { class: 'ghost' });
  const fill = el('i', { class: 'fill' });
  let last = null;
  return {
    root: el('div', { class: 'bar' }, ghost, fill),
    set(ratio) {
      if (ratio === last) return; // 避免每幀寫入 DOM
      last = ratio;
      fill.style.transform = ghost.style.transform = `scaleX(${ratio})`;
    },
  };
}

const SLOT_KEYS = Object.freeze({ skill1: 'Q', skill2: 'E', ultimate: '右鍵' });

function createSkillSlot(slot) {
  const name = el('span');
  const count = el('b');
  const face = el('div', { class: 'face' }, el('kbd', {}, SLOT_KEYS[slot]), count);
  const root = el('div', { class: `slot ${slot}` }, face, name);
  let last = '';
  return {
    root,
    name,
    update(skills) {
      const skill = skills.skills[slot];
      const cost = skill.energyCost;
      const remaining = skills.remaining(slot);
      const ratio = cost ? skills.energy / ENERGY.max : 1 - remaining / skill.cooldown;
      const text = cost ? (ratio < 1 ? `${Math.floor(ratio * 100)}%` : '') : remaining > 0 ? String(Math.ceil(remaining)) : '';
      const key = `${Math.round(ratio * 100)}|${text}`;
      if (key === last) return;
      last = key;
      count.textContent = text;
      face.style.setProperty('--ratio', `${Math.round(ratio * 100)}%`);
      root.classList.toggle('ready', skills.isReady(slot));
    },
  };
}

function createVitals(className) {
  const name = el('span');
  const hp = el('span');
  const bar = createBar();
  const chips = el('div', { class: 'chips' });
  let shownChips = '';
  const poise = createBar();
  poise.root.classList.add('poise');
  const root = el('div', { class: className }, el('div', { class: 'row' }, name, hp), bar.root, poise.root, chips);
  let shown = null;
  return {
    root,
    name,
    update(character) {
      const names = character.status.ids.map((id) => STATUS_EFFECTS[id].name + (STATUS_EFFECTS[id].maxStacks ? ` ${character.status.stacks(id)}` : '')).join('|');
      if (names !== shownChips) {
        shownChips = names;
        chips.replaceChildren(...(names ? names.split('|') : []).map((n) => el('span', {}, n)));
      }
      poise.set(Math.round((character.poise / POISE.max) * 50) / 50);
      if (character.hp === shown) return;
      shown = character.hp;
      hp.textContent = `${shown} / ${character.stats.maxHp}`;
      bar.set(shown / character.stats.maxHp);
      root.classList.toggle('low', shown / character.stats.maxHp <= 0.25);
    },
  };
}

/** 戰鬥資訊。每場戰鬥 bind 一次，之後只在數值改變時更新 DOM。 */
export class HUD {
  #projected = new THREE.Vector3();
  #hintTimer = 0;
  #nextNumber = 0;

  #statusTimer = 0;

  /** @param {import('./TouchControls.js').TouchControls} touch */
  constructor(touch) {
    this.touch = touch;
    this.status = el('div', { class: 'status', role: 'status' });
    this.menuButton = el('button', { type: 'button', class: 'menu-button', tabIndex: -1, 'aria-label': '選單' }, '選單');
    this.enemy = createVitals('enemy');
    this.player = createVitals('player');
    this.dodgeBar = createBar();
    this.dodge = el('div', { class: 'dodge' }, '閃避', this.dodgeBar.root);
    this.player.root.append(this.dodge);
    // 屬性資源：白線為觸發屬性爆發所需的量
    this.resourceBar = createBar();
    this.resourceBar.root.classList.add('resource');
    this.resourceBar.root.append(el('u', { style: `left:${BURST_COST}%` }));
    this.resourceName = el('span');
    this.player.root.append(el('div', { class: 'dodge resource-row' }, this.resourceName, this.resourceBar.root));
    this.escapeBar = createBar();
    this.dodge.append('脫身', this.escapeBar.root);
    this.slots = Object.fromEntries(Object.keys(SLOT_KEYS).map((slot) => [slot, createSkillSlot(slot)]));
    this.slotRow = el('div', { class: 'slots' }, ...Object.values(this.slots).map((s) => s.root));
    this.castName = el('div', { class: 'cast', hidden: true });
    this.enemy.root.append(this.castName);
    this.reticle = el('div', { class: 'reticle', hidden: true });
    this.notice = el('div', { class: 'notice', role: 'status' });
    this.hint = el('div', { class: 'hint' }, keyList(8));
    this.numbers = Array.from({ length: NUMBER_POOL }, () => ({
      node: el('div', { class: 'number', hidden: true }), life: 0, position: new THREE.Vector3(), drift: 0,
    }));
    this.root = el('div', { class: 'hud', hidden: true }, ...this.numbers.map((n) => n.node), this.enemy.root, this.player.root, this.status, this.menuButton, this.slotRow, this.reticle, this.notice, this.hint, touch.root);
  }

  /** @param {{local:string, foe:string}} [names] 真人對戰的玩家名稱；單人模式不傳 */
  bind({ simulation, local: player, foe: enemy, difficulty }, names) {
    const { events } = simulation;
    this.enemy.name.textContent = names ? `${names.foe}・${enemy.config.name}` : `${enemy.config.name}・${enemy.config.title}・${difficulty.name}`;
    this.player.name.textContent = names ? `${names.local}・${player.config.name}` : player.config.name;
    this.#statusTimer = 0;
    this.connection = '';
    this.latency = null;
    this.root.classList.toggle('online', !!names);
    this.resourceName.textContent = RESOURCE_RULES[player.config.element].name;
    this.resourceBar.root.style.setProperty('--fill', `#${player.config.appearance.glow.toString(16).padStart(6, '0')}`);
    for (const [slot, view] of Object.entries(this.slots)) view.name.textContent = player.skills.skills[slot].name;
    this.#hintTimer = HINT_DURATION;
    this.hint.hidden = false;
    this.notice.classList.remove('show');
    for (const n of this.numbers) {
      n.life = 0;
      n.node.hidden = true;
    }
    events.on('hit', ({ target, damage, attack, counter }) => {
      this.#showNumber(target, damage, target === player, counter || attack.reaction === 'knockback');
      if (counter && target === enemy) this.announce('反擊！');
    });
    events.on('tick', ({ target, damage }) => this.#showNumber(target, damage, target === player, false, true));
    events.on('burst', ({ character, burst }) => character === player && this.announce(burst.name));
    events.on('escaped', ({ character }) => this.#announceStatus(character === player ? '脫身' : '對手脫身'));
    events.on('staggered', ({ target }) => this.#announceStatus(target === player ? '失去平衡' : '對手失衡'));
    events.on('evaded', ({ target }) => {
      if (target === player) this.announce('閃避成功，反擊強化');
    });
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
  #updateStatus(dt, { local, foe }) {
    if (this.connection) return this.#setStatus(this.connection);
    if (!foe.isAlive || !local.isAlive) return this.#setStatus('勝負已分');
    this.#statusTimer -= dt;
    if (this.#statusTimer > 0) return undefined;
    return this.#setStatus(this.castName.textContent ? `對手施放 ${this.castName.textContent}` : '戰鬥中');
  }

  announce(text) {
    this.notice.textContent = text;
    this.notice.classList.remove('show');
    void this.notice.offsetWidth; // 重新觸發動畫
    this.notice.classList.add('show');
  }

  #showNumber(target, damage, taken, big, small = false) {
    const n = this.numbers[this.#nextNumber];
    this.#nextNumber = (this.#nextNumber + 1) % NUMBER_POOL;
    n.life = NUMBER_LIFE;
    n.drift = (Math.random() - 0.5) * 60;
    n.position.copy(target.position).setY(target.position.y + 1.65);
    n.node.textContent = String(damage);
    n.node.className = `number${taken ? ' taken' : ''}${big ? ' big' : ''}${small ? ' small' : ''}`;
  }

  /** @returns {{x:number,y:number}|null} 螢幕座標；在鏡頭後方時為 null */
  #toScreen(position, camera) {
    const p = this.#projected.copy(position).project(camera);
    if (p.z > 1) return null;
    return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
  }

  update(dt, { local: player, foe: enemy, lockOn, views, camera }) {
    this.enemy.update(enemy);
    this.player.update(player);
    this.dodgeBar.set(Math.round((1 - player.dodgeCooldown / player.dodge.cooldown) * 50) / 50);
    this.resourceBar.set(Math.round(player.resource.ratio * 100) / 100);
    this.resourceBar.root.classList.toggle('burst', player.resource.canSpend(BURST_COST));
    this.escapeBar.set(Math.round((1 - player.cooldowns.remaining('escape') / ESCAPE.cooldown) * 50) / 50);
    for (const slot of Object.values(this.slots)) slot.update(player.skills);
    this.#updateCastName(enemy);
    this.#updateStatus(dt, { local: player, foe: enemy });
    this.touch.update(player);
    this.dodge.classList.toggle('ready', player.dodgeCooldown <= 0);
    this.#updateReticle(lockOn.target, views, camera);
    this.#updateNumbers(dt, camera);
    if (this.#hintTimer > 0) {
      this.#hintTimer -= dt;
      if (this.#hintTimer <= 0) this.hint.hidden = true;
    }
  }

  /** 敵人蓄力時顯示招式名稱，讓玩家有依據判斷何時閃避 */
  #updateCastName(enemy) {
    const { attack } = enemy;
    const name = attack?.def.slot && attack.elapsed < attack.def.windup ? attack.def.name : '';
    if (this.castName.textContent === name) return;
    this.castName.textContent = name;
    this.castName.hidden = !name;
  }

  #updateReticle(target, views, camera) {
    const view = target && views.find((v) => v.character === target);
    let screen = null;
    if (view) {
      this.#projected.copy(view.position);
      this.#projected.y += 1.12;
      screen = this.#toScreen(this.#projected, camera);
    }
    this.reticle.hidden = !screen;
    if (screen) this.reticle.style.transform = `translate(${screen.x}px, ${screen.y}px)`;
  }

  #updateNumbers(dt, camera) {
    for (const n of this.numbers) {
      if (n.life <= 0) continue;
      n.life -= dt;
      const screen = this.#toScreen(n.position, camera);
      n.node.hidden = n.life <= 0 || !screen;
      if (n.node.hidden) continue;
      const t = 1 - n.life / NUMBER_LIFE;
      const pop = 1 + Math.max(0, 1 - t * 7) * 0.8;
      const rise = 60 * (1 - (1 - t) ** 3);
      n.node.style.opacity = String(Math.min(1, (1 - t) * 3));
      n.node.style.transform = `translate(${screen.x + n.drift * t}px, ${screen.y - rise}px) translate(-50%, -50%) scale(${pop})`;
    }
  }
}
