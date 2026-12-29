import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { ELEMENTS } from '../elements/elementDefinitions.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { WEAPONS } from '../weapons/weaponDefinitions.js';
import { BOSS_DIFFICULTY } from '../pve/bossProfiles.js';
import { isBase, parseId } from '../pve/stages.js';
import { el } from './dom.js';
import { crestIcon, iconMarkup } from './hud/skillIcons.js';

/** 試煉、收藏與解鎖畫面共用的角色顯示 */
export const DIFFICULTIES = Object.values(BOSS_DIFFICULTY);
export const nameOf = (id) => CHARACTER_DATABASE[id].name;
export const describe = (id) => { const { element, weapon } = parseId(id); return { element, weapon, elementName: ELEMENTS[element].name, weaponName: WEAPONS[weapon].name }; };
export const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

const icon = (markup, props = {}) => el('span', { ...props, innerHTML: markup });
export const crest = (id) => icon(crestIcon(id), { class: 'crest' });

/** 三顆星對應三種難度；只是紀錄，和解鎖無關 */
export function stars(records) {
  const done = DIFFICULTIES.map((d) => records.some((r) => r.difficulty === d.id && r.clears > 0));
  return el('span', { class: 'stars', role: 'img', 'aria-label': `已通過難度：${DIFFICULTIES.filter((_, i) => done[i]).map((d) => d.name).join('、') || '無'}` }, ...done.map((on) => el('i', { class: on ? 'on' : '' })));
}

/** 清單中的一名角色 */
/** note：附加在武器後面的短註記，例如試煉的武器抗性 */
export function characterCard(id, { onSelect, note = null }) {
  const { element, weaponName } = describe(id);
  const status = el('span', { class: 'card-status' });
  const marks = el('span', { class: 'card-marks' });
  const root = el('button', { type: 'button', class: 'card', 'data-id': id, onclick: () => onSelect(id) }, crest(id), el('span', { class: 'card-name' }, nameOf(id)), el('span', { class: 'card-weapon' }, weaponName, ...(note ? [el('em', { class: 'card-note' }, note)] : [])), status, marks);
  root.dataset.element = element;
  return {
    id, root,
    update({ state, text, records = null, selected }) {
      root.dataset.status = state;
      status.textContent = text;
      marks.replaceChildren(...(records ? [stars(records)] : []));
      root.setAttribute('aria-pressed', String(selected));
    },
  };
}

/** 技能圖標與名稱；說明放在收藏與選角畫面 */
export function skillRow(id, detailed = false) {
  const { element, weapon } = parseId(id);
  const { skills, passive } = CHARACTER_DATABASE[id];
  const rows = ['skill1', 'skill2', 'ultimate'].map((slot, i) => {
    const { name, summary } = SKILLS[skills[slot]];
    return el('li', {}, icon(iconMarkup({ id, element, weapon }, slot), { class: 'skill-icon' }), el('div', {}, el('small', {}, ['技能一', '技能二', '大招'][i]), el('b', {}, name), ...(detailed && summary ? [el('p', {}, summary)] : [])));
  });
  if (detailed && passive) rows.push(el('li', {}, icon(crestIcon(id), { class: 'skill-icon' }), el('div', {}, el('small', {}, '被動'), el('b', {}, passive.name), el('p', {}, passive.description))));
  return el('ul', { class: detailed ? 'skills detailed' : 'skills' }, ...rows);
}

/** @returns {{state:'base'|'owned'|'locked', text:string}} */
export function ownership(account, id) {
  if (isBase(id)) return { state: 'base', text: '基礎角色' };
  if (account.collected(id)) return { state: 'owned', text: '已解鎖' };
  return { state: 'locked', text: '未解鎖' };
}
