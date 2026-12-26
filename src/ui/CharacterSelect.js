import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { SKILL_SLOTS } from '../skills/SkillManager.js';
import { DEFAULT_DIFFICULTY, DIFFICULTY } from '../ai/difficultyProfiles.js';
import { DEFAULT_CHOICE, GENDERS } from '../characters/characterFactory.js';
import { ELEMENTS } from '../elements/elementDefinitions.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { WEAPONS } from '../weapons/weaponDefinitions.js';
import { RoomPanel } from './OnlineLobby.js';
import { button, el, keyName } from './dom.js';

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

  constructor({ onStart, onBack, onChoice, onDifficulty, onReady, onLeaveRoom }) {
    this.room = new RoomPanel({ onReady, onLeaveRoom });
    const update = (key) => (id) => {
      this.#choice[key] = id;
      onChoice({ ...this.#choice });
    };
    this.name = el('h2');
    this.playstyle = el('p');
    this.skills = el('ul');
    this.tag = el('span', { class: 'tag' });
    this.difficultyLine = el('p', { class: 'summary', role: 'status' }, DIFFICULTY[DEFAULT_DIFFICULTY].summary);
    // 直接選名字，等同選好性別、元素與武器
    const groups = Object.values(ELEMENTS).map((element) => {
      const list = Object.values(CHARACTER_DATABASE).filter(({ id }) => id.startsWith(`${element.id}_`)).sort((p, q) => p.number - q.number);
      return el('optgroup', { label: element.name }, ...list.map(({ id, name }) => el('option', { value: id }, `${name}・${WEAPONS[id.split('_')[1]].name}`)));
    });
    this.picker = el('select', { id: 'character', onchange: (e) => {
      const [element, weapon, gender] = e.target.value.split('_');
      this.#choice = { gender, element, weapon };
      for (const [key, value] of Object.entries(this.#choice)) this.root.querySelector(`input[name="${key}"][value="${value}"]`).checked = true;
      onChoice({ ...this.#choice });
    } }, ...groups);
    this.root = el(
      'section',
      { class: 'screen select' },
      el(
        'div',
        { class: 'panel' },
        el('label', { class: 'rival character' }, '角色', this.picker),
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
        this.room.root,
        this.name,
        this.tag,
        this.playstyle,
        this.skills,
        (this.soloActions = el('div', { class: 'actions' }, button('開始對戰', () => onStart({ rival: { ...this.#rival } }), true), button('返回', onBack))),
        this.room.actions,
      ),
    );
  }

  /** 單人與真人對戰共用選角；真人對戰改顯示房間資訊與準備，沒有 AI 難度與對手設定 */
  setMode(mode) {
    const online = mode === 'online';
    this.root.classList.toggle('online-room', online);
    this.room.root.hidden = this.room.actions.hidden = !online;
    this.soloActions.hidden = online;
    for (const node of [this.root.querySelector('.difficulty'), this.difficultyLine, this.root.querySelector('.rivals')]) node.hidden = online;
  }

  /** 由 Game 在建立預覽後告知目前角色 */
  setCharacter(config) {
    this.name.textContent = config.name;
    this.tag.textContent = `No.${String(config.number).padStart(2, '0')}・操作${config.difficulty}`;
    this.playstyle.replaceChildren(el('b', {}, config.role), ` ${config.playstyle}`);
    this.picker.value = config.id;
    const describe = ({ name, summary }) => (summary ? `${name}：${summary}` : name);
    const rows = [...[['Q', '技能1'], ['E', '技能2'], ['右鍵', '大招']].map((keys, i) => [keys, describe(SKILLS[config.skills[SKILL_SLOTS[i]]])]), [['閃避', '閃避'], config.dodge.name]];
    if (config.passive) rows.push([['被動', '被動'], `${config.passive.name}：${config.passive.description}`]);
    this.skills.replaceChildren(...rows.map(([keys, text]) => el('li', {}, keyName(...keys), el('span', {}, text))));
  }
}
