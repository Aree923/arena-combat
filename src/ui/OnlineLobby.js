import { fullscreenButton, musicSetting, qualityChoice } from './DisplayOptions.js';
import { CODE_LENGTH, NAME_LIMIT } from '../net/protocol.js';
import { VOLUME, slider } from './ProfileScreen.js';
import { button, el } from './dom.js';

/** 真人對戰大廳：公開配對、建立與加入私人房間。選角與準備在角色選擇畫面進行。 */
export class OnlineLobby {
  constructor({ onQuick, onCancelQuick, onCreateRoom, onJoinRoom, onLeaveOnline, onName, onServer }) {
    this.name = el('input', { id: 'player-name', type: 'text', maxLength: NAME_LIMIT, autocomplete: 'off', placeholder: '玩家名稱', onchange: (e) => onName(e.target.value) });
    this.code = el('input', { id: 'room-code', type: 'text', maxLength: CODE_LENGTH + 2, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: '房間代碼' });
    this.message = el('p', { class: 'online-message', role: 'status' });
    this.server = el('input', { id: 'server-url', type: 'text', autocomplete: 'off', spellcheck: false, placeholder: '例如 game.example.com' });
    this.quick = button('公開配對', onQuick, true);
    this.create = button('建立私人房間', onCreateRoom);
    const join = el('form', { class: 'join', onsubmit: (e) => { e.preventDefault(); onJoinRoom(this.code.value); } }, this.code, el('button', { type: 'submit', class: 'btn' }, '加入'));
    this.actions = el('div', { class: 'stack' }, this.quick, this.create, join);
    this.waiting = el('div', { class: 'stack', hidden: true }, el('p', { class: 'searching' }, '尋找對手中…'), button('取消配對', onCancelQuick, true));
    this.settings = el('details', { class: 'server' }, el('summary', {}, '對戰伺服器'), el('form', { class: 'join', onsubmit: (e) => { e.preventDefault(); onServer(this.server.value); } }, this.server, el('button', { type: 'submit', class: 'btn' }, '連線')));
    this.title = el('h2');
    this.about = el('p');
    this.root = el(
      'section',
      { class: 'screen online' },
      el('div', { class: 'panel' },
        this.title,
        this.about,
        el('label', { class: 'field' }, '玩家名稱', this.name),
        this.message, this.actions, this.waiting, this.settings,
        el('div', { class: 'stack' }, button('返回主選單', onLeaveOnline))),
    );
  }

  /** versus 公開配對與房間都有；rooms 只顯示私人房間 */
  setMode(mode) {
    const rooms = mode === 'rooms';
    this.title.textContent = rooms ? '私人房間' : '真人 1V1';
    this.about.textContent = rooms ? '建立房間後把代碼給朋友，或輸入朋友的代碼。' : '一對一，先擊倒對方就獲勝。沒有時間限制，也沒有回合。';
    this.quick.hidden = rooms;
    this.create.classList.toggle('primary', rooms);
  }

  /** @param {{status?:string, ready:boolean, searching?:boolean}} view */
  update({ status = '', ready, searching = false }) {
    this.message.textContent = status;
    this.message.hidden = !status;
    this.actions.hidden = searching;
    this.waiting.hidden = !searching;
    for (const control of [this.quick, this.create, this.code, this.actions.querySelector('.join button')]) control.disabled = !ready;
  }
}

/** 房間資訊，放在角色選擇畫面裡：代碼、雙方狀態、準備 */
export class RoomPanel {
  constructor({ onReady, onLeaveRoom }) {
    this.code = el('b', { class: 'room-code' });
    this.copy = el('button', { type: 'button', class: 'copy', onclick: () => navigator.clipboard?.writeText(this.code.textContent).then(() => (this.copy.textContent = '已複製'), () => {}) }, '複製');
    this.codeRow = el('div', { class: 'code-row' }, '房間代碼', this.code, this.copy);
    this.seats = [0, 1].map(() => el('li'));
    this.message = el('p', { class: 'online-message', role: 'status', hidden: true });
    this.root = el('div', { class: 'room', hidden: true }, this.codeRow, el('ul', { class: 'seats' }, ...this.seats), this.message);
    this.ready = button('準備', () => onReady(!this.isReady), true);
    this.actions = el('div', { class: 'actions', hidden: true }, this.ready, button('離開房間', onLeaveRoom));
    this.isReady = false;
  }

  /** 正在看未解鎖的角色時不能準備 */
  setAllowed(allowed) {
    this.ready.disabled = !allowed;
  }

  /** @param {(id:string)=>string} characterName */
  update({ code, private: isPrivate, you, players }, characterName) {
    this.codeRow.hidden = !isPrivate;
    this.code.textContent = code;
    this.copy.textContent = '複製';
    [you, 1 - you].forEach((index, row) => {
      const p = players[index];
      const state = !p ? '等待加入' : !p.connected ? '斷線' : p.ready ? `已準備・${characterName(p.pick)}` : '選擇角色中';
      this.seats[row].className = p?.ready ? 'ready' : '';
      this.seats[row].replaceChildren(el('span', {}, p ? `${p.name}${index === you ? '（你）' : ''}` : '對手'), el('em', {}, state));
    });
    this.isReady = players[you].ready;
    this.ready.textContent = this.isReady ? '取消準備' : '準備';
    this.setMessage('');
  }

  setMessage(text) {
    this.message.textContent = text;
    this.message.hidden = !text;
  }
}

/** 真人對戰中的選單。對戰不會因此暫停。 */
export function createOnlineMenu({ onCloseMenu, onSurrender, onVolume, onMusic, onMusicVolume, onQuality, fullscreen, onInstallHelp }) {
  return {
    root: el('section', { class: 'screen dialog online-menu', hidden: true },
      el('div', { class: 'panel' },
        el('h2', {}, '選單'),
        el('div', { class: 'stack' }, el('p', {}, '真人對戰不會暫停。'), button('繼續戰鬥', onCloseMenu, true), fullscreenButton(fullscreen, onInstallHelp), button('認輸並離開', onSurrender)), el('div', { class: 'pause-settings' }, el('label', {}, '音效', slider('volume', 'online-volume', VOLUME, onVolume)), musicSetting('online-music', { onMusic, onMusicVolume }), qualityChoice('online-quality', onQuality)))),
  };
}
