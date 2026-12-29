import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { describeBoss } from '../pve/bossProfiles.js';
import { REGIONS, STAGES, getStage } from '../pve/stages.js';
import { effectIcon } from './effectIcons.js';
import { describeBoost } from '../pve/bossSkills.js';
import { formatValue, stageEffects, wardOf } from '../pve/stageEffects.js';
import { WEAPONS } from '../weapons/weaponDefinitions.js';
import { appliesTo } from '../combat/Modifiers.js';
import { parseId } from '../pve/stages.js';
import { DIFFICULTIES, characterCard, crest, describe, formatTime, nameOf, skillRow } from './characterInfo.js';
import { button, el } from './dom.js';
import { textureMarkup } from './hud/skillIcons.js';

/** 試煉：六大區域 → 該區 11 名 Boss → 挑戰準備。背景的 3D 角色由 Game 顯示。 */
export class TrialScreen {
  #region = null;
  #cards = [];

  constructor({ onBack, onBoss, onDifficulty, onChallenge, onChangeCharacter, onRetryConnection }) {
    this.handlers = { onBoss, onDifficulty };
    this.regionViews = REGIONS.map((region) => this.#createRegion(region));
    this.total = el('p', { class: 'hub-total' });
    this.notice = el('p', { class: 'save-status', role: 'status' });
    this.map = el('div', { class: 'region-map' },
      el('header', { class: 'hub-head' }, button('返回', onBack), el('h2', {}, '試煉'), this.total),
      el('div', { class: 'regions' }, ...this.regionViews.map((v) => v.root)),
      this.notice);

    this.regionName = el('h2');
    this.regionProgress = el('p', { class: 'hub-total' });
    this.list = el('div', { class: 'cards' });
    this.details = el('div', { class: 'boss-info' });
    this.difficulty = el('fieldset', { class: 'levels' }, el('legend', {}, '難度'), ...DIFFICULTIES.map((d) => el('label', {},
      el('input', { type: 'radio', name: 'boss-difficulty', value: d.id, onchange: () => onDifficulty(d.id) }), el('span', {}, d.name))));
    this.levelText = el('div', { class: 'level-text' });
    this.recordText = el('p', { class: 'record-text' });
    this.effects = el('div', { class: 'effects' });
    this.mine = el('div', { class: 'mine' });
    this.change = button('更換角色', onChangeCharacter);
    this.start = button('開始挑戰', onChallenge, true);
    this.message = el('p', { class: 'trial-message', role: 'status' });
    this.reconnect = button('重新連線', onRetryConnection);
    this.bosses = el('div', { class: 'boss-view', hidden: true },
      el('div', { class: 'hub-list' }, el('header', { class: 'hub-head' }, button('所有區域', () => this.openMap()), this.regionName, this.regionProgress), this.list),
      el('div', { class: 'hub-details' }, this.details, this.difficulty, this.levelText, this.effects, this.recordText, el('div', { class: 'hub-actions' }, el('div', { class: 'mine-row' }, this.mine, this.change), this.message, this.reconnect, this.start)));
    this.root = el('section', { class: 'screen pve trials', hidden: true }, this.map, this.bosses);
  }

  #createRegion(region) {
    const count = el('b');
    const percent = el('span');
    const pips = region.stages.map((s) => el('i', { title: nameOf(s.id) }));
    const root = el('button', { type: 'button', class: 'region', onclick: () => this.openRegion(region.id) },
      el('span', { class: 'region-texture', innerHTML: `<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${textureMarkup(region.id)}</svg>` }),
      el('span', { class: 'region-body' }, el('span', { class: 'region-element' }, region.element.name), el('span', { class: 'region-name' }, region.name), el('span', { class: 'region-tagline' }, region.tagline), el('span', { class: 'region-count' }, count, percent), el('span', { class: 'pips' }, ...pips)));
    root.dataset.element = region.id;
    return { region, root, count, percent, pips };
  }

  /** @param {{account:object, character:string, stageId:string|null, difficulty:string}} view */
  update(view) {
    this.view = view;
    const { account } = view;
    let cleared = 0;
    for (const { region, root, count, percent, pips } of this.regionViews) {
      const done = region.stages.map((s) => account.isCleared(s.id));
      const n = done.filter(Boolean).length;
      cleared += n;
      count.textContent = `${n}／${region.stages.length}`;
      percent.textContent = `完成 ${Math.round((n / region.stages.length) * 100)}%`;
      pips.forEach((pip, i) => pip.classList.toggle('on', done[i]));
      root.setAttribute('aria-label', `${region.name}，已擊敗 ${n} 名，共 ${region.stages.length} 名`);
    }
    this.total.textContent = `已擊敗 ${cleared}／${Object.keys(STAGES).length} 名 Boss`;
    this.notice.textContent = account.notice || account.saveStatus;
    if (this.#region) this.#updateRegion();
  }

  openMap() {
    this.#region = null;
    this.map.hidden = false;
    this.bosses.hidden = true;
  }

  openRegion(id, stageId) {
    const region = REGIONS.find((r) => r.id === id);
    if (this.#region !== region) {
      this.#region = region;
      this.#cards = region.stages.map((s) => characterCard(s.id, { onSelect: (boss) => this.handlers.onBoss(boss), note: wardOf(s.id) && `抗${WEAPONS[wardOf(s.id)].name}` }));
      this.list.replaceChildren(...this.#cards.map((c) => c.root));
      this.list.scrollTop = 0;
    }
    this.bosses.dataset.element = id;
    this.map.hidden = true;
    this.bosses.hidden = false;
    // 預設選第一名還沒擊敗的
    this.handlers.onBoss(stageId ?? (region.stages.find((s) => !this.view.account.collected(s.id)) ?? region.stages[0]).id);
  }

  #updateRegion() {
    const { account, stageId, character, difficulty, busy } = this.view;
    const region = this.#region;
    const cleared = region.stages.filter((s) => account.isCleared(s.id)).length;
    this.regionName.textContent = region.name;
    this.regionProgress.textContent = `已擊敗 ${cleared}／${region.stages.length}`;
    for (const card of this.#cards) {
      const won = account.isCleared(card.id);
      const owned = account.collected(card.id);
      card.update({ state: owned ? 'owned' : won ? 'cleared' : 'locked', text: owned ? '已解鎖' : won ? '普通通過' : '未擊敗', records: account.records(card.id), selected: card.id === stageId });
    }
    if (!stageId || getStage(stageId)?.region !== region.id) return;
    if (this.shown !== stageId) this.#showBoss(stageId);
    this.owned.textContent = account.collected(stageId) ? '已解鎖這名角色，可以重複挑戰刷新紀錄。' : '打贏困難或極限，就能取得這名角色。';

    for (const input of this.difficulty.querySelectorAll('input')) {
      input.checked = input.value === difficulty;
      input.parentElement.classList.toggle('cleared', account.records(stageId).some((r) => r.difficulty === input.value && r.clears > 0));
    }
    this.#showEffects(stageId, difficulty, character);
    const record = account.records(stageId).find((r) => r.difficulty === difficulty);
    this.recordText.textContent = !record ? '這個難度還沒有挑戰過。'
      : `挑戰 ${record.attempts} 次、獲勝 ${record.clears} 次${record.bestSteps ? `。最佳 ${formatTime(record.bestSteps / 60)}（${nameOf(record.bestCharacter)}）` : ''}`;
    this.mine.dataset.element = describe(character).element;
    this.mine.replaceChildren(crest(character), el('span', {}, el('small', {}, '出戰角色'), el('b', {}, nameOf(character)), `${describe(character).elementName}・${describe(character).weaponName}`));
    const online = account.status === 'ready';
    this.start.disabled = !online || busy;
    this.start.textContent = busy ? '準備中…' : '開始挑戰';
    this.reconnect.hidden = account.status !== 'offline';
    this.setMessage(online ? this.view.message || this.#wardWarning(stageId, difficulty, character) : account.status === 'none' ? '試煉需要連線伺服器才能確認勝利。' : account.saveStatus);
  }

  /** 出戰角色的武器剛好被這一關減免時，開打前就提醒 */
  #wardWarning(stageId, difficulty, character) {
    const { weapon } = parseId(character);
    if (wardOf(stageId) !== weapon) return '';
    const ward = stageEffects(stageId, difficulty).debuffs.find((e) => e.weapon === weapon);
    return `這名 Boss 會抵擋${WEAPONS[weapon].name}，傷害 ${formatValue(ward)}。建議換其他武器的角色。`;
  }

  /** 關卡效果。對目前的出戰角色沒有作用的，會變暗並寫明原因 */
  #showEffects(stageId, difficulty, character) {
    const key = `${stageId}|${difficulty}|${character}`;
    if (key === this.effectsKey) return;
    this.effectsKey = key;
    const { buffs, debuffs } = stageEffects(stageId, difficulty);
    const boost = describeBoost(getStage(stageId).character, difficulty);
    const group = (kind, title, rows) => (rows.length ? [el('h4', {}, title), el('ul', { class: kind }, ...rows)] : []);
    const row = ({ icon, name, text }, value, active = true) => el('li', { class: active ? '' : 'off' }, el('span', { class: 'effect-icon', innerHTML: effectIcon(icon) }), el('div', {}, el('b', {}, name), el('p', {}, active ? text : `${text}（${nameOf(character)}不適用）`)), el('em', {}, value));
    const config = parseId(character);
    // 難度說明：AI 的打法，加上這一關在這個難度的全部效果；下方清單是同一份資料的逐項說明
    const sentence = (kind, label, parts) => (parts.length ? [el('p', { class: kind }, el('b', {}, label), ...parts.flatMap((part, i) => (i ? ['、', part] : [part])))] : []);
    const phrase = (e, active = true) => el('span', { class: active ? '' : 'off' }, `${e.text} ${formatValue(e)}${active ? '' : '（不適用）'}`);
    this.levelText.replaceChildren(
      el('p', {}, DIFFICULTIES.find((d) => d.id === difficulty).summary),
      ...sentence('buffs', '增益', buffs.map((e) => phrase(e, appliesTo(e, config)))),
      ...sentence('debuffs', '壓制', debuffs.map((e) => phrase(e, appliesTo(e, config)))),
      ...sentence('boosts', 'Boss 強化', boost.map((e) => el('span', {}, e.value === '追加' ? e.text : `${e.text} ${e.value}`))));
    this.effects.replaceChildren(
      ...group('buffs', '關卡增益', buffs.map((e) => row(e, formatValue(e), appliesTo(e, config)))),
      ...group('debuffs', '關卡壓制', debuffs.map((e) => row(e, formatValue(e), appliesTo(e, config)))),
      ...group('boosts', 'Boss 技能強化', boost.map((e) => row(e, e.value))));
  }

  #showBoss(id) {
    this.shown = id;
    const { number, role } = CHARACTER_DATABASE[id];
    const { elementName, weaponName } = describe(id);
    const { style, tip } = describeBoss(id);
    this.owned = el('p', { class: 'reward' });
    this.details.replaceChildren(
      el('span', { class: 'boss-tag' }, `No.${String(number).padStart(2, '0')}・${elementName}・${weaponName}`),
      el('h3', {}, nameOf(id)),
      el('p', { class: 'boss-role' }, `${role}｜${style}`),
      el('p', { class: 'boss-tip' }, tip),
      skillRow(id), this.owned);
  }

  setMessage(text) {
    this.message.textContent = text;
    this.message.hidden = !text;
  }
}
