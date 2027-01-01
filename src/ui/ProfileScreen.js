import { REGIONS, STAGES } from '../pve/stages.js';
import { NAME_LIMIT } from '../net/protocol.js';
import { progressOf } from './CollectionScreen.js';
import { fullscreenButton, musicSetting, qualityChoice } from './DisplayOptions.js';
import { button, el } from './dom.js';

const copyButton = (read) => { const b = el('button', { type: 'button', class: 'copy', onclick: () => navigator.clipboard?.writeText(read()).then(() => { b.textContent = '已複製'; setTimeout(() => (b.textContent = '複製'), 1500); }, () => {}) }, '複製'); return b; };

/** 玩家資料：編號、名稱、進度、戰績與找回進度的方法 */
export class ProfileScreen {
  constructor({ onBack, onRename, onCreateRecovery, onRecover, onLogout }) {
    this.id = el('b', { class: 'player-id' });
    this.name = el('input', { id: 'profile-name', type: 'text', maxLength: NAME_LIMIT, autocomplete: 'off', onchange: (e) => onRename(e.target.value) });
    this.facts = el('dl', { class: 'facts' });
    this.status = el('p', { class: 'save-status', role: 'status' });
    this.message = el('p', { class: 'trial-message', role: 'status', hidden: true });
    this.code = el('b', { class: 'recovery-code' });
    this.codeRow = el('p', { class: 'code-line', hidden: true }, this.code, copyButton(() => this.code.textContent));
    this.create = button('產生恢復碼', onCreateRecovery);
    this.input = el('input', { id: 'recovery-code', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: '輸入恢復碼' });
    this.recover = el('button', { type: 'submit', class: 'btn' }, '找回進度');
    const form = el('form', { class: 'join', onsubmit: (e) => { e.preventDefault(); onRecover(this.input.value); } }, this.input, this.recover);
    this.logout = button('登出這個裝置', () => {
      if (this.#confirming) onLogout();
      this.#confirm(!this.#confirming);
    });
    this.logoutText = el('p', { hidden: true });
    this.root = el('section', { class: 'screen pve profile', hidden: true }, el('div', { class: 'sheet' },
      el('header', { class: 'hub-head' }, button('返回', onBack), el('h2', {}, '玩家資料')),
      el('div', { class: 'sheet-columns' },
        el('div', {}, el('p', { class: 'code-line' }, 'Player ID', this.id, copyButton(() => this.id.textContent)), el('label', { class: 'field' }, '玩家名稱', this.name), this.facts, this.status),
        el('div', {}, el('h3', {}, '換裝置與找回進度'), el('p', {}, '目前是訪客身分，進度跟著這個瀏覽器。恢復碼可以在別的裝置，或清除瀏覽器資料之後，找回同一個玩家。拿到恢復碼的人就能使用你的進度，請不要給別人。'), this.create, this.codeRow, form, this.message, this.logoutText, this.logout))));
  }

  #confirming = false;
  #confirm(on) {
    this.#confirming = on;
    this.logout.textContent = on ? '確定登出' : '登出這個裝置';
    this.logoutText.hidden = !on;
    if (on) this.logoutText.textContent = this.account.profile?.hasRecovery ? '登出後會換成新的訪客，之後可以用恢復碼找回。' : '你還沒有恢復碼，登出後這份進度就找不回來了。';
  }

  open() {
    this.#confirm(false);
    this.codeRow.hidden = true;
    this.code.textContent = '';
    this.input.value = '';
    this.setMessage('');
  }

  showCode(code) {
    this.code.textContent = code;
    this.codeRow.hidden = false;
    this.setMessage('請抄下或複製保存。這組碼只顯示這一次，之前的恢復碼已經失效。');
  }

  setMessage(text) {
    this.message.textContent = text;
    this.message.hidden = !text;
  }

  update(account) {
    this.account = account;
    const p = account.profile;
    const ready = account.status === 'ready';
    this.id.textContent = p?.id ?? '尚未建立';
    if (document.activeElement !== this.name) this.name.value = p?.name ?? '';
    for (const control of [this.name, this.create, this.input, this.recover, this.logout]) control.disabled = !ready;
    this.create.textContent = p?.hasRecovery ? '重新產生恢復碼' : '產生恢復碼';
    const { owned, total } = progressOf(account);
    const versus = p?.battles.versus;
    const cleared = REGIONS.map((r) => r.stages.filter((s) => account.isCleared(s.id)).length).reduce((a, b) => a + b, 0);
    const rows = [
      ['帳號類型', p ? (p.accountType === 'guest' ? '訪客' : '正式帳號') : '－'], ['建立時間', p ? new Date(p.createdAt).toLocaleDateString('zh-TW') : '－'],
      ['角色收藏', `${owned}／${total}`], ['擊敗 Boss', `${cleared}／${Object.keys(STAGES).length}`], ['挑戰次數', `${p?.records.reduce((n, r) => n + r.attempts, 0) ?? 0} 次`],
      ['真人對戰', versus ? `${versus.wins} 勝 ${versus.losses} 敗 ${versus.draws} 平` : '還沒有紀錄'],
    ];
    this.facts.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
    this.status.textContent = account.notice || account.saveStatus;
  }
}

/** 音量與靈敏度滑桿；多個畫面共用同一份設定，由 UIManager 同步 */
export const slider = (setting, id, { min, max, step }, oninput) => el('input', { type: 'range', id, min, max, step, 'data-setting': setting, oninput: (e) => oninput(Number(e.target.value)) });
export const VOLUME = { min: '0', max: '1', step: '0.05' };
export const SENSITIVITY = { min: '0.3', max: '2.5', step: '0.1' };

export function createSettingsScreen({ onBack, onVolume, onMusic, onMusicVolume, onSensitivity, onQuality, fullscreen, onInstallHelp }) {
  const status = el('p', { class: 'save-status' });
  return {
    root: el('section', { class: 'screen pve profile settings', hidden: true }, el('div', { class: 'sheet narrow' },
      el('header', { class: 'hub-head' }, button('返回', onBack), el('h2', {}, '遊戲設定')),
      el('label', { class: 'setting' }, '音效', slider('volume', 'set-volume', VOLUME, onVolume)),
      musicSetting('set-music', { onMusic, onMusicVolume }),
      el('label', { class: 'setting' }, '鏡頭靈敏度', slider('sensitivity', 'set-sensitivity', SENSITIVITY, onSensitivity)),
      qualityChoice('set-quality', onQuality), el('div', {}, fullscreenButton(fullscreen, onInstallHelp)), status)),
    update: (account) => { status.textContent = account.status === 'ready' && account.profile.persistent ? '音效音量與靈敏度會跟著你的玩家資料；音樂、畫質與全螢幕只影響這個裝置。' : '設定保存在這個瀏覽器。'; },
  };
}
