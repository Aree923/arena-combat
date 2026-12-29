import * as THREE from 'three';
import { STATUS_EFFECTS } from '../../config/balanceConfig.js';
import { damp } from '../../core/math.js';
import { el } from '../dom.js';
import { createChips, createMeter, play, setText, wholeHp } from './meter.js';
import { edgePoint, layoutPlates, overlaps, rectOf, toScreen } from './plateLayout.js';

const LOW = 0.25;
const ABOVE_HEAD = 0.2; // 名牌底邊離頭頂的距離（公尺）
const FULL_SIZE_AT = 8; // 這個距離以內為原尺寸，更遠才縮小
const DEFEATED_HOLD = 1.6; // 倒地後名牌再停留幾秒

/** 一名角色的名牌。節點建立一次後重複使用，換場時只換內容 */
class Nameplate {
  #hp = null;
  #offset = { x: 0, y: 0 };
  #placed = false;
  #down = 0;

  constructor() {
    this.cast = el('div', { class: 'plate-cast', hidden: true });
    this.name = el('span', { class: 'plate-name' });
    this.tag = el('span', { class: 'plate-tag' });
    this.current = el('span');
    this.max = el('span', { class: 'plate-max' });
    this.hp = el('span', { class: 'plate-hp' }, this.current, this.max);
    this.arrow = el('i', { class: 'plate-arrow' });
    this.meter = createMeter('hp');
    this.poise = createMeter('poise');
    this.chips = createChips(STATUS_EFFECTS);
    this.body = el('div', { class: 'plate-body' }, this.cast, el('div', { class: 'plate-head' }, el('i', { class: 'plate-mark' }), this.name, this.tag, this.hp), this.meter.root, this.poise.root, this.chips.root, (this.flash = el('i', { class: 'flash' })));
    this.root = el('div', { class: 'plate', hidden: true }, this.body, this.arrow);
  }

  bind(entry) {
    this.entry = entry;
    this.root.dataset.id = entry.id;
    this.root.dataset.faction = entry.faction;
    this.root.className = 'plate';
    this.name.textContent = entry.label;
    this.tag.textContent = entry.tag ?? '';
    this.tag.hidden = !entry.tag;
    this.#hp = null;
    this.#placed = false;
    this.#down = 0;
    this.meter.reset(entry.character.hp / entry.character.stats.maxHp);
  }

  /** 倒地一段時間後收起，讓出畫面給還在場上的人 */
  get isGone() {
    return this.#down > DEFEATED_HOLD;
  }

  /** 尺寸只在內容或模式改變時才會變，由 ResizeObserver 回報，不在每幀量測 */
  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  refresh(dt, locked) {
    const { character } = this.entry;
    const { root } = this;
    if (character.hp !== this.#hp) this.#onHp(character);
    this.poise.set(Math.round((character.poise / character.poiseRule.max) * 50) / 50);
    this.chips.update(character);
    const { attack } = character;
    const name = this.entry.faction === 'enemy' && attack?.def.slot && attack.elapsed < attack.def.windup ? attack.def.name : '';
    if (this.cast.textContent !== name) {
      this.cast.textContent = name;
      this.cast.hidden = !name;
    }
    root.classList.toggle('locked', locked);
    root.classList.toggle('dead', !character.isAlive);
    this.#down = character.isAlive ? 0 : this.#down + dt;
  }

  #onHp({ hp, stats: { maxHp }, isAlive }) {
    const before = this.#hp;
    this.#hp = hp;
    this.meter.set(hp / maxHp);
    setText(this.current, isAlive ? wholeHp(hp) : '已擊倒');
    setText(this.max, isAlive ? ` / ${maxHp}` : '');
    this.root.classList.toggle('low', isAlive && hp / maxHp <= LOW);
    if (before === null) return;
    if (hp < before) {
      play(this.body, [{ transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 200 });
      play(this.flash, [{ opacity: 0.6 }, { opacity: 0 }], { duration: 200 });
    } else play(this.meter.root, [{ boxShadow: '0 0 10px 2px #7dffb0' }, { boxShadow: 'none' }], { duration: 420 });
  }

  place(dt, target, spot, scale, edge, obstacles) {
    const { root } = this;
    root.hidden = !target;
    if (!target) {
      this.#placed = false;
      return;
    }
    // 只平滑「為了避開別人而移開的量」；角色本身的移動完全跟上，不會拖在後面
    const k = this.#placed ? damp(16, dt) : 1;
    this.#offset.x += (spot.x - target.x - this.#offset.x) * k;
    this.#offset.y += (spot.y - target.y - this.#offset.y) * k;
    this.#placed = true;
    const now = rectOf(target.x + this.#offset.x, target.y + this.#offset.y, this.width * scale, this.height * scale);
    if (obstacles.some((o) => overlaps(now, o))) this.#offset = { x: spot.x - target.x, y: spot.y - target.y }; // 滑動途中會蓋到固定介面時直接到位
    root.classList.toggle('edge', edge !== null);
    if (edge !== null) this.arrow.style.rotate = `${edge}rad`;
    root.style.transform = `translate(${(target.x + this.#offset.x).toFixed(1)}px, ${(target.y + this.#offset.y).toFixed(1)}px) scale(${scale.toFixed(3)}) translate(-50%, -100%)`;
  }
}

/**
 * 頭頂名牌：以角色 ID 綁定，人數不限（1v1 只有對手一張，3v3 為五張）。
 * 內容一律讀取模擬中的 character；真人對戰時那份資料每 0.1 秒由伺服器的權威狀態校正。
 */
export class NameplateLayer {
  #point = new THREE.Vector3();
  #pool = [];

  constructor() {
    this.root = el('div', { class: 'plates' });
    /** @type {Map<string, Nameplate>} */
    this.plates = new Map();
    this.sizes = new ResizeObserver((list) => {
      for (const { target } of list) [...this.plates.values()].find((p) => p.root === target)?.resize(target.offsetWidth, target.offsetHeight);
    });
  }

  /** @param {{id:string, faction:'ally'|'enemy', label:string, tag?:string, character:object, view:object}[]} entries */
  bind(entries) {
    while (this.#pool.length < entries.length) {
      const plate = new Nameplate();
      this.#pool.push(plate);
      this.root.append(plate.root);
      this.sizes.observe(plate.root);
    }
    this.plates.clear();
    this.#pool.forEach((plate, i) => {
      plate.root.hidden = true;
      if (!entries[i]) {
        plate.root.removeAttribute('data-id');
        return;
      }
      plate.bind(entries[i]);
      this.plates.set(entries[i].id, plate);
    });
  }

  /** @param {{camera:THREE.Camera, targetId:string|null, width:number, height:number, bounds:object, obstacles:object[]}} view */
  update(dt, { camera, targetId, width, height, bounds, obstacles }) {
    const shown = [];
    for (const [id, plate] of this.plates) {
      const { view, faction } = plate.entry;
      plate.refresh(dt, id === targetId);
      const p = this.#point.copy(view.position);
      p.y += view.height + ABOVE_HEAD;
      const screen = toScreen(p, camera, width, height);
      const outside = screen.behind || screen.x < 0 || screen.x > width || screen.y < 0 || screen.y > height + 40;
      if (plate.isGone || (outside && faction !== 'enemy')) {
        plate.place(dt, null);
        continue;
      }
      if (!plate.width) { // 第一次顯示才量測一次
        plate.root.hidden = false;
        plate.resize(plate.root.offsetWidth, plate.root.offsetHeight);
      }
      const edge = outside ? edgePoint(screen, bounds) : null;
      const scale = edge ? 0.8 : Math.min(1, Math.max(0.7, FULL_SIZE_AT / screen.depth));
      shown.push({ id, plate, scale, edge: edge ? edge.angle : null, x: edge ? edge.x : screen.x, y: edge ? edge.y : screen.y, w: plate.width * scale, h: plate.height * scale });
    }
    shown.sort((a, b) => (b.id === targetId) - (a.id === targetId) || (a.id < b.id ? -1 : 1));
    const spots = layoutPlates(shown, bounds, obstacles);
    for (const { id, plate, scale, edge, x, y } of shown) plate.place(dt, { x, y }, spots.get(id), scale, edge, obstacles);
  }
}
