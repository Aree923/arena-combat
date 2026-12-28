import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { SKILL_SLOTS } from '../skills/SkillManager.js';
import { DEFAULT_DIFFICULTY, DIFFICULTY } from '../ai/difficultyProfiles.js';
import { DEFAULT_CHOICE, GENDERS } from '../characters/characterFactory.js';
import { ELEMENTS } from '../elements/elementDefinitions.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { WEAPONS } from '../weapons/weaponDefinitions.js';
import { REGIONS } from '../pve/stages.js';
import { progressOf } from './CollectionScreen.js';
import { nameOf } from './characterInfo.js';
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

  constructor({ onStart, onBack, onChoice, onDifficulty, onReady, onLeaveRoom, onGoToBoss, onTrialCharacter }) {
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
    this.progress = el('p', { class: 'collected' });
    this.lockText = el('p');
    this.lock = el('div', { class: 'locked-note', hidden: true }, this.lockText, (this.toBoss = button('前往挑戰', () => onGoToBoss(this.config.id))));
    this.root = el(
      'section',
      { class: 'screen select' },
      el(
        'div',
        { class: 'panel' },
        this.progress,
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
        this.lock,
        this.playstyle,
        this.skills,
        (this.soloActions = el('div', { class: 'actions' }, (this.start = button('開始對戰', () => onStart({ rival: { ...this.#rival } }), true)), button('返回', onBack))),
        (this.trialActions = el('div', { class: 'actions', hidden: true }, (this.useInTrial = button('使用這名角色', onTrialCharacter, true)), button('返回試煉', onBack))),
        this.room.actions,
      ),
    );
  }

  /** 三種用途共用選角：solo 練習、online 房間、trial 換出戰角色。後兩者沒有 AI 難度與對手設定 */
  setMode(mode) {
    const online = mode === 'online';
    this.mode = mode;
    this.root.classList.toggle('online-room', online);
    this.room.root.hidden = this.room.actions.hidden = !online;
    this.soloActions.hidden = mode !== 'solo';
    this.trialActions.hidden = mode !== 'trial';
    for (const node of [this.root.querySelector('.difficulty'), this.difficultyLine, this.root.querySelector('.rivals')]) node.hidden = mode !== 'solo';
  }

  /** 哪些角色可以使用；未解鎖的仍可查看資料，但不能出戰 */
  setAccess(account) {
    this.account = account;
    const { owned, total, regions } = progressOf(account);
    this.progress.replaceChildren(el('b', {}, `已解鎖 ${owned}／${total}`), ...regions.map((r) => { const tag = el('span', {}, `${r.name} ${r.owned}`); tag.dataset.element = r.id; return tag; }));
    for (const option of this.picker.querySelectorAll('option')) {
      option.dataset.label ??= option.textContent;
      const text = account.owns(option.value) ? option.dataset.label : `${option.dataset.label}（未解鎖）`;
      if (option.textContent !== text) option.textContent = text;
    }
    this.#updateLock();
  }

  #updateLock() {
    if (!this.config || !this.account) return;
    const { id, element } = this.config;
    const owned = this.account.owns(id);
    this.lock.hidden = owned;
    this.lockText.textContent = owned ? '' : `未解鎖：在${REGIONS.find((r) => r.id === element).name}以困難或極限擊敗「${nameOf(id)}」就能使用。`;
    this.toBoss.hidden = this.mode === 'online';
    this.start.disabled = this.useInTrial.disabled = !owned;
    this.room.setAllowed(owned);
  }

  /** 由 Game 在建立預覽後告知目前角色 */
  setCharacter(config) {
    this.config = config;
    this.#choice = { gender: config.gender, element: config.element, weapon: config.weapon };
    for (const [key, value] of Object.entries(this.#choice)) this.root.querySelector(`input[name="${key}"][value="${value}"]`).checked = true;
    this.name.textContent = config.name;
    this.tag.textContent = `No.${String(config.number).padStart(2, '0')}・操作${config.difficulty}`;
    this.playstyle.replaceChildren(el('b', {}, config.role), ` ${config.playstyle}`);
    this.picker.value = config.id;
    const describe = ({ name, summary }) => (summary ? `${name}：${summary}` : name);
    const rows = [...[['Q', '技能1'], ['E', '技能2'], ['右鍵', '大招']].map((keys, i) => [keys, describe(SKILLS[config.skills[SKILL_SLOTS[i]]])]), [['閃避', '閃避'], config.dodge.name]];
    if (config.passive) rows.push([['被動', '被動'], `${config.passive.name}：${config.passive.description}`]);
    this.#updateLock();
    this.skills.replaceChildren(...rows.map(([keys, text]) => el('li', {}, keyName(...keys), el('span', {}, text))));
  }
}
