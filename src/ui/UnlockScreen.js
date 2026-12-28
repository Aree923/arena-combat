import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { crest, describe, nameOf, skillRow } from './characterInfo.js';
import { button, el } from './dom.js';

/** 解鎖演出的文字層。角色模型與登場動作在 3D 場景中，由 Game 播放。 */
export class UnlockScreen {
  constructor({ onContinue }) {
    this.body = el('div', { class: 'unlock-body' });
    this.next = button('繼續', onContinue, true);
    this.root = el('section', { class: 'screen pve unlock', hidden: true }, el('span', { class: 'unlock-flash' }), this.body, this.next);
  }

  show(id, progress) {
    const { element, elementName, weaponName } = describe(id);
    this.root.dataset.element = element;
    this.body.replaceChildren(crest(id), el('p', { class: 'unlock-label' }, '解鎖新角色'), el('h2', {}, nameOf(id)), el('p', { class: 'unlock-meta' }, `${elementName}・${weaponName}・${CHARACTER_DATABASE[id].role}`), skillRow(id), el('p', { class: 'unlock-count' }, `角色收藏 ${progress.owned}／${progress.total}`));
  }
}
