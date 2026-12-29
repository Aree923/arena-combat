import { ESCAPE, STATUS_EFFECTS } from '../../config/balanceConfig.js';
import { getElement } from '../../elements/elementDefinitions.js';
import { el } from '../dom.js';
import { createChips } from './meter.js';
import { SHARDS } from './pictograms.js';
import { crestIcon } from './skillIcons.js';

/** 徽記、名稱、元素與增減益。電腦版在生命值左側，手機版在左上角；HP 與能量在 VitalsBar */
export class SelfPanel {
  constructor() {
    this.emblem = el('div', { class: 'self-emblem' });
    this.name = el('span', { class: 'self-name' });
    this.tag = el('span', { class: 'self-tag' });
    this.elementIcon = el('i');
    this.elementName = el('span');
    this.element = el('span', { class: 'self-element' }, this.elementIcon, this.elementName);
    this.escape = el('span', { class: 'self-escape', title: '受擊時按閃避可脫身' }, '脫身');
    this.chips = createChips(STATUS_EFFECTS);
    this.root = el('div', { class: 'self' }, this.emblem,
      el('div', { class: 'self-main' }, el('div', { class: 'self-row' }, this.name, this.tag), el('div', { class: 'self-state' }, this.element, this.escape)), this.chips.root);
  }

  bind({ id, character: { config }, label, tag }) {
    const element = getElement(config.element);
    this.root.dataset.id = id;
    this.root.dataset.element = config.element;
    this.emblem.innerHTML = crestIcon(config.id); // 內容為程式內建的圖形，不含任何使用者輸入
    this.elementIcon.innerHTML = `<svg viewBox="-14 -16 28 32" aria-hidden="true"><path class="e" d="${SHARDS[config.element]}"/></svg>`;
    this.name.textContent = label;
    this.tag.textContent = tag ?? '';
    this.elementName.textContent = element.name;
  }

  update(character) {
    this.root.classList.toggle('dead', !character.isAlive);
    this.escape.classList.toggle('ready', character.cooldowns.remaining('escape') <= 0 && ESCAPE.cooldown > 0);
    this.chips.update(character);
  }
}
