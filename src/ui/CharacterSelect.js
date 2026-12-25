import { DEFAULT_DIFFICULTY, DIFFICULTY } from '../ai/difficultyProfiles.js';
import { DEFAULT_CHOICE, GENDERS } from '../config/characterConfig.js';
import { ELEMENTS } from '../elements/elementDefinitions.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { WEAPONS } from '../weapons/weaponDefinitions.js';
import { button, el } from './dom.js';

export const RANDOM = 'random';

const css = (color) => `#${color.toString(16).padStart(6, '0')}`;

/** 一組單選按鈕；以原生 radio 實作，鍵盤方向鍵可用 */
function radioGroup({ name, legend, items, value, onChange }) {
  const options = Object.values(items).map((item) => {
    const input = el('input', { type: 'radio', name, value: item.id, checked: item.id === value, onchange: () => onChange(item.id) });
    const face = el('span', {}, item.name);
    if (item.glow) face.style.setProperty('--dot', css(item.glow));
    return el('label', {}, input, face);
  });
  return el('fieldset', { class: `choice ${name}` }, el('legend', {}, legend), el('div', { class: 'options' }, ...options));
}

function rivalSelect(id, label, items, onChange) {
  const options = [{ id: RANDOM, name: '隨機' }, ...Object.values(items)].map((item) => el('option', { value: item.id }, item.name));
  return el('label', { class: 'rival' }, label, el('select', { id, onchange: (e) => onChange(e.target.value) }, ...options));
}

/** 角色選擇：左側選項，右側為 3D 預覽（由 Game 顯示） */
export class CharacterSelect {
  #choice = { ...DEFAULT_CHOICE };
  #rival = { element: RANDOM, weapon: RANDOM };

  constructor({ onStart, onBack, onChoice, onDifficulty }) {
    const update = (key) => (id) => {
      this.#choice[key] = id;
      this.#renderDetails();
      onChoice({ ...this.#choice });
    };
    this.name = el('h2');
    this.weaponLine = el('p');
    this.elementLine = el('p');
    this.skills = el('ul');
    this.difficultyLine = el('p', { class: 'summary', role: 'status' }, DIFFICULTY[DEFAULT_DIFFICULTY].summary);
    this.root = el(
      'section',
      { class: 'screen select' },
      el(
        'div',
        { class: 'panel' },
        radioGroup({ name: 'gender', legend: '性別', items: GENDERS, value: this.#choice.gender, onChange: update('gender') }),
        radioGroup({ name: 'element', legend: '元素', items: ELEMENTS, value: this.#choice.element, onChange: update('element') }),
        radioGroup({ name: 'weapon', legend: '武器', items: WEAPONS, value: this.#choice.weapon, onChange: update('weapon') }),
        radioGroup({
          name: 'difficulty', legend: '對手難度', items: DIFFICULTY, value: DEFAULT_DIFFICULTY,
          onChange: (id) => {
            this.difficultyLine.textContent = DIFFICULTY[id].summary;
            onDifficulty(id);
          },
        }),
        this.difficultyLine,
        el(
          'div',
          { class: 'rivals' },
          rivalSelect('rival-element', '對手元素', ELEMENTS, (id) => (this.#rival.element = id)),
          rivalSelect('rival-weapon', '對手武器', WEAPONS, (id) => (this.#rival.weapon = id)),
        ),
      ),
      el(
        'div',
        { class: 'details' },
        this.name,
        this.weaponLine,
        this.elementLine,
        this.skills,
        el('div', { class: 'actions' }, button('開始對戰', () => onStart({ rival: { ...this.#rival } }), true), button('返回', onBack)),
      ),
    );
    this.#renderDetails();
  }

  /** 由 Game 在建立預覽後告知名稱 */
  setName(config) {
    this.name.textContent = config.name;
  }

  #renderDetails() {
    const element = ELEMENTS[this.#choice.element];
    const weapon = WEAPONS[this.#choice.weapon];
    this.weaponLine.replaceChildren(el('b', {}, `${weapon.name}・${weapon.role}`), ` ${weapon.summary}`);
    this.elementLine.replaceChildren(el('b', {}, `${element.name}・${element.role}`), ` ${element.summary}`);
    const keys = { skill1: 'Q', skill2: 'E', ultimate: 'R' };
    this.skills.replaceChildren(
      ...Object.entries(element.skills).map(([slot, id]) => el('li', {}, el('kbd', {}, keys[slot]), SKILLS[id].name)),
    );
  }
}
