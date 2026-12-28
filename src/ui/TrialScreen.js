import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { describeBoss } from '../pve/bossProfiles.js';
import { REGIONS, STAGES, getStage } from '../pve/stages.js';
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
    this.levelText = el('p', { class: 'level-text' });
    this.recordText = el('p', { class: 'record-text' });
    this.mine = el('div', { class: 'mine' });
    this.change = button('更換角色', onChangeCharacter);
    this.start = button('開始挑戰', onChallenge, true);
    this.message = el('p', { class: 'trial-message', role: 'status' });
    this.reconnect = button('重新連線', onRetryConnection);
    this.bosses = el('div', { class: 'boss-view', hidden: true },
      el('div', { class: 'hub-list' }, el('header', { class: 'hub-head' }, button('所有區域', () => this.openMap()), this.regionName, this.regionProgress), this.list),
      el('div', { class: 'hub-details' }, this.details, this.difficulty, this.levelText, this.recordText, el('div', { class: 'hub-actions' }, el('div', { class: 'mine-row' }, this.mine, this.change), this.message, this.reconnect, this.start)));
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
      this.#cards = region.stages.map((s) => characterCard(s.id, { onSelect: (boss) => this.handlers.onBoss(boss) }));
      this.list.replaceChildren(...this.#cards.map((c) => c.root));
      this.list.scrollTop = 0;
    }
    this.bosses.dataset.element = id;
    this.map.hidden = true;
    this.bosses.hidden = false;
    // 預設選第一名還沒擊敗的
    this.handlers.onBoss(stageId ?? (region.stages.find((s) => !this.view.account.isCleared(s.id)) ?? region.stages[0]).id);
  }

  #updateRegion() {
    const { account, stageId, character, difficulty, busy } = this.view;
    const region = this.#region;
    const cleared = region.stages.filter((s) => account.isCleared(s.id)).length;
    this.regionName.textContent = region.name;
    this.regionProgress.textContent = `已擊敗 ${cleared}／${region.stages.length}`;
    for (const card of this.#cards) {
      const won = account.isCleared(card.id);
      card.update({ state: won ? 'owned' : 'locked', text: won ? '已擊敗' : '未擊敗', records: account.records(card.id), selected: card.id === stageId });
    }
    if (!stageId || getStage(stageId)?.region !== region.id) return;
    if (this.shown !== stageId) this.#showBoss(stageId);
    this.owned.textContent = account.collected(stageId) ? '已解鎖這名角色，可以重複挑戰刷新紀錄。' : '擊敗任一難度，就能解鎖這名角色。';

    for (const input of this.difficulty.querySelectorAll('input')) {
      input.checked = input.value === difficulty;
      input.parentElement.classList.toggle('cleared', account.records(stageId).some((r) => r.difficulty === input.value && r.clears > 0));
    }
    this.levelText.textContent = DIFFICULTIES.find((d) => d.id === difficulty).summary;
    const record = account.records(stageId).find((r) => r.difficulty === difficulty);
    this.recordText.textContent = !record ? '這個難度還沒有挑戰過。'
      : `挑戰 ${record.attempts} 次、獲勝 ${record.clears} 次${record.bestSteps ? `。最佳 ${formatTime(record.bestSteps / 60)}（${nameOf(record.bestCharacter)}）` : ''}`;
    this.mine.dataset.element = describe(character).element;
    this.mine.replaceChildren(crest(character), el('span', {}, el('small', {}, '出戰角色'), el('b', {}, nameOf(character)), `${describe(character).elementName}・${describe(character).weaponName}`));
    const online = account.status === 'ready';
    this.start.disabled = !online || busy;
    this.start.textContent = busy ? '準備中…' : '開始挑戰';
    this.reconnect.hidden = account.status !== 'offline';
    this.setMessage(online ? this.view.message ?? '' : account.status === 'none' ? '試煉需要連線伺服器才能確認勝利。' : account.saveStatus);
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
