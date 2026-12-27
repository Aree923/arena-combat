import { ENERGY, ESCAPE, POISE, STATUS_EFFECTS } from '../../config/balanceConfig.js';
import { BURST_COST, RESOURCE_RULES, getElement } from '../../elements/elementDefinitions.js';
import { el } from '../dom.js';
import { createChips, createMeter, play, setText } from './meter.js';
import { SHARDS } from './pictograms.js';
import { crestIcon } from './skillIcons.js';

const LOW = 0.25;

/** 左上角的玩家資訊：徽記、名稱、元素、HP、屬性資源、大招能量與狀態 */
export class SelfPanel {
  #hp = null;

  constructor() {
    this.emblem = el('div', { class: 'self-emblem' });
    this.name = el('span', { class: 'self-name' });
    this.tag = el('span', { class: 'self-tag' });
    this.elementIcon = el('i');
    this.elementName = el('span');
    this.element = el('span', { class: 'self-element' }, this.elementIcon, this.elementName);
    this.escape = el('span', { class: 'self-escape', title: '受擊時按閃避可脫身' }, '脫身');
    this.hp = el('span', { class: 'self-hp' });
    this.meter = createMeter('hp');
    this.poise = createMeter('poise');
    this.resourceName = el('span');
    this.resource = createMeter('resource');
    this.resource.root.append(el('u', { style: `left:${BURST_COST}%` })); // 觸發屬性爆發所需的量
    this.energy = createMeter('energy');
    this.chips = createChips(STATUS_EFFECTS);
    this.root = el('div', { class: 'self' },
      this.emblem,
      el('div', { class: 'self-main' },
        el('div', { class: 'self-row' }, this.name, this.tag, this.element, this.escape),
        this.meter.root, this.poise.root,
        el('div', { class: 'self-sub' }, this.hp, el('span', { class: 'gauge' }, this.resourceName, this.resource.root), el('span', { class: 'gauge' }, el('span', {}, '必殺'), this.energy.root)),
        this.chips.root));
  }

  bind({ id, character, label, tag }) {
    const { config } = character;
    const element = getElement(config.element);
    this.root.dataset.id = id;
    this.root.dataset.element = config.element;
    this.emblem.innerHTML = crestIcon(config.id); // 內容為程式內建的圖形，不含任何使用者輸入
    this.elementIcon.innerHTML = `<svg viewBox="-14 -16 28 32" aria-hidden="true"><path class="e" d="${SHARDS[config.element]}"/></svg>`;
    this.name.textContent = label;
    this.tag.textContent = tag ?? '';
    this.elementName.textContent = element.name;
    this.resourceName.textContent = RESOURCE_RULES[config.element].name;
    this.#hp = null;
    this.meter.reset(character.hp / character.stats.maxHp);
  }

  update(character) {
    const { hp, stats: { maxHp }, isAlive } = character;
    if (hp !== this.#hp) {
      const before = this.#hp;
      this.#hp = hp;
      this.meter.set(hp / maxHp);
      setText(this.hp, `${hp} / ${maxHp}`);
      this.root.classList.toggle('low', isAlive && hp / maxHp <= LOW);
      if (before !== null && hp < before) play(this.root, [{ transform: 'translateX(-6px)', filter: 'brightness(1.7)' }, { transform: 'translateX(4px)' }, { transform: 'none', filter: 'none' }], { duration: 220 });
      else if (before !== null) play(this.meter.root, [{ boxShadow: '0 0 12px 2px #7dffb0' }, { boxShadow: 'none' }], { duration: 420 });
    }
    this.root.classList.toggle('dead', !isAlive);
    this.poise.set(Math.round((character.poise / POISE.max) * 50) / 50);
    this.resource.set(Math.round(character.resource.ratio * 100) / 100);
    this.resource.root.classList.toggle('full', character.resource.canSpend(BURST_COST));
    this.energy.set(Math.round((character.skills.energy / ENERGY.max) * 100) / 100);
    this.energy.root.classList.toggle('full', character.skills.energy >= ENERGY.max);
    this.escape.classList.toggle('ready', character.cooldowns.remaining('escape') <= 0 && ESCAPE.cooldown > 0);
    this.chips.update(character);
  }
}
