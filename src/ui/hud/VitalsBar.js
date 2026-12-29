import { ENERGY } from '../../config/balanceConfig.js';
import { BURST_COST, RESOURCE_RULES } from '../../elements/elementDefinitions.js';
import { el } from '../dom.js';
import { createMeter, play, setText, wholeHp } from './meter.js';

const WARN = 0.5;
const LOW = 0.25;

/**
 * 玩家自己的生命值：畫面下方中央的細長條，下面是屬性資源與必殺能量。
 * 只讀取 character，和頭頂名牌同一個資料來源；真人對戰時由伺服器的權威狀態校正。
 */
export class VitalsBar {
  #hp = null;

  constructor() {
    this.current = el('b');
    this.max = el('span');
    this.hp = el('div', { class: 'vitals-hp' }, this.current, this.max);
    this.meter = createMeter('hp');
    this.meter.root.append(...[25, 50, 75].map((at) => el('u', { style: `left:${at}%` }))); // 每四分之一一格，不看數字也估得出剩多少
    this.poise = createMeter('poise');
    this.resourceName = el('span');
    this.resource = createMeter('resource');
    this.resource.root.append(el('u', { style: `left:${BURST_COST}%` })); // 觸發屬性爆發所需的量
    this.energy = createMeter('energy');
    this.frame = el('div', { class: 'vitals-frame' }, this.meter.root, (this.flash = el('i', { class: 'flash' })));
    this.root = el('div', { class: 'vitals' }, this.hp, this.frame, this.poise.root,
      el('div', { class: 'vitals-gauges' }, el('span', { class: 'gauge' }, this.resourceName, this.resource.root), el('span', { class: 'gauge' }, el('span', {}, '必殺'), this.energy.root)));
  }

  /** 低血量：畫面邊緣的警示也看這個值 */
  get isLow() {
    return this.root.classList.contains('low');
  }

  bind({ id, character }) {
    this.root.dataset.id = id;
    this.root.dataset.element = character.config.element;
    this.resourceName.textContent = RESOURCE_RULES[character.config.element].name;
    this.#hp = null;
    this.meter.reset(character.hp / character.stats.maxHp);
  }

  update(character) {
    const { hp, stats: { maxHp }, isAlive, skills, resource } = character;
    if (hp !== this.#hp) {
      const before = this.#hp;
      const ratio = hp / maxHp;
      this.#hp = hp;
      this.meter.set(ratio);
      setText(this.current, wholeHp(hp));
      setText(this.max, ` / ${maxHp}`);
      this.root.classList.toggle('low', isAlive && ratio <= LOW);
      this.root.classList.toggle('warn', ratio > LOW && ratio <= WARN);
      if (before !== null && hp < before) {
        play(this.frame, [{ transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 220 });
        play(this.flash, [{ opacity: 0.7 }, { opacity: 0 }], { duration: 220 });
      }
      if (before !== null && hp > before) play(this.meter.root, [{ boxShadow: '0 0 12px 2px #7dffb0' }, { boxShadow: 'none' }], { duration: 420 });
    }
    this.root.classList.toggle('dead', !isAlive);
    this.poise.set(Math.round((character.poise / character.poiseRule.max) * 50) / 50);
    this.resource.set(Math.round(resource.ratio * 100) / 100);
    this.resource.root.classList.toggle('full', resource.canSpend(BURST_COST));
    this.energy.set(Math.round((skills.energy / ENERGY.max) * 100) / 100);
    this.energy.root.classList.toggle('full', skills.energy >= ENERGY.max);
  }
}
