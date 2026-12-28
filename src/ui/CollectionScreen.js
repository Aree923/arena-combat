import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { REGIONS, TOTAL_CHARACTERS, isBase, parseId } from '../pve/stages.js';
import { characterCard, describe, nameOf, ownership, skillRow } from './characterInfo.js';
import { button, el } from './dom.js';

const members = (region) => [region.base, ...region.stages.map((s) => s.character)];

/** 收藏進度：以真的取得的角色計算，不受「沒有資料庫時全部開放」影響 */
export function progressOf(account) {
  const regions = REGIONS.map((r) => ({ id: r.id, name: r.element.name, owned: members(r).filter((id) => account.collected(id)).length, total: members(r).length }));
  const owned = regions.reduce((n, r) => n + r.owned, 0);
  return { owned, total: TOTAL_CHARACTERS, percent: Math.floor((owned / TOTAL_CHARACTERS) * 100), regions };
}

/** 角色收藏：依元素分頁，左側清單、右側資料與解鎖條件，中間是 3D 模型 */
export class CollectionScreen {
  #region = null;
  #cards = [];

  constructor({ onBack, onInspect, onUse, onGoToBoss }) {
    this.onInspect = onInspect;
    this.total = el('p', { class: 'hub-total' });
    this.bar = el('span', { class: 'total-bar' }, el('i'));
    this.tabs = REGIONS.map((r) => {
      const count = el('small');
      const root = el('button', { type: 'button', class: 'tab', onclick: () => this.open(r.id) }, r.element.name, count);
      root.dataset.element = r.id;
      return { id: r.id, root, count };
    });
    this.list = el('div', { class: 'cards' });
    this.details = el('div', { class: 'boss-info' });
    this.condition = el('p', { class: 'reward' });
    this.use = button('設為出戰角色', () => onUse(this.view.character), true);
    this.challenge = button('前往挑戰', () => onGoToBoss(this.view.character));
    this.root = el('section', { class: 'screen pve collection', hidden: true },
      el('div', { class: 'boss-view' },
        el('div', { class: 'hub-list' }, el('header', { class: 'hub-head' }, button('返回', onBack), el('h2', {}, '角色收藏'), this.total), this.bar, el('nav', { class: 'tabs', 'aria-label': '元素' }, ...this.tabs.map((t) => t.root)), this.list),
        el('div', { class: 'hub-details' }, this.details, this.condition, el('div', { class: 'hub-actions' }, this.challenge, this.use))));
  }

  open(regionId, characterId) {
    const region = REGIONS.find((r) => r.id === regionId);
    if (this.#region !== region) {
      this.#region = region;
      this.#cards = members(region).map((id) => characterCard(id, { onSelect: (c) => this.onInspect(c) }));
      this.list.replaceChildren(...this.#cards.map((c) => c.root));
      this.list.scrollTop = 0;
      this.root.firstChild.dataset.element = regionId;
    }
    this.onInspect(characterId ?? region.base);
  }

  /** @param {{account:object, character:string, using:string}} view */
  update(view) {
    this.view = view;
    const { account, character, using } = view;
    const progress = progressOf(account);
    this.total.textContent = `${progress.owned}／${progress.total} 名・${progress.percent}%`;
    this.bar.firstChild.style.width = `${(progress.owned / progress.total) * 100}%`;
    this.tabs.forEach((t, i) => {
      t.count.textContent = `${progress.regions[i].owned}／${progress.regions[i].total}`;
      t.root.setAttribute('aria-pressed', String(t.id === this.#region?.id));
    });
    if (!character) return;
    for (const card of this.#cards) card.update({ ...ownership(account, card.id), selected: card.id === character });
    if (this.shown !== character) {
      this.shown = character;
      const { number, role, playstyle } = CHARACTER_DATABASE[character];
      const { elementName, weaponName } = describe(character);
      this.details.replaceChildren(el('span', { class: 'boss-tag' }, `No.${String(number).padStart(2, '0')}・${elementName}・${weaponName}`), el('h3', {}, nameOf(character)), el('p', { class: 'boss-role' }, role), el('p', { class: 'boss-tip' }, playstyle), skillRow(character, true));
    }
    const collected = account.collected(character);
    this.condition.textContent = isBase(character) ? '基礎角色，永久可以使用。' : collected ? '已經解鎖，可以用在試煉、AI 練習與真人對戰。' : `解鎖條件：在${this.#region.name}擊敗「${nameOf(character)}」，任何難度都可以。`;
    this.challenge.hidden = isBase(character);
    this.use.disabled = !account.owns(character) || using === character;
    this.use.textContent = using === character ? '目前的出戰角色' : account.owns(character) ? '設為出戰角色' : '尚未解鎖';
  }

  static regionOf(character) {
    return parseId(character).element;
  }
}
