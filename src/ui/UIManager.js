import { GAME_STATE as G } from '../core/GameState.js';
import { el } from './dom.js';
import { CharacterSelect } from './CharacterSelect.js';
import { HUD } from './HUD.js';
import { OnlineLobby, createOnlineMenu } from './OnlineLobby.js';
import { createMainMenu, createPauseMenu, createResultScreen } from './screens.js';

const RESULT_INPUT_DELAY = 900; // 毫秒

/** 依遊戲狀態顯示對應畫面；UI 本身不決定流程。 */
export class UIManager {
  constructor(container, actions, touch) {
    this.hud = new HUD(touch);
    this.hud.menuButton.addEventListener('click', actions.onMenu);
    this.rotate = el('section', { class: 'screen rotate', role: 'alert' }, '請把手機轉成橫向');
    this.menu = createMainMenu(actions);
    this.select = new CharacterSelect(actions);
    this.lobby = new OnlineLobby(actions);
    this.onlineMenu = createOnlineMenu(actions);
    this.pause = createPauseMenu(actions);
    this.result = createResultScreen(actions);
    this.loading = { root: el('section', { class: 'screen loading', role: 'status' }, '載入競技場…') };
    this.container = container;
    container.append(this.hud.root, this.menu.root, this.select.root, this.lobby.root, this.pause.root, this.onlineMenu.root, this.result.root, this.loading.root, this.rotate);
    this.show(G.LOADING);
  }

  show(state) {
    this.container.dataset.state = state;
    this.menu.root.hidden = state !== G.MENU;
    this.select.root.hidden = state !== G.CHARACTER_SELECT;
    this.lobby.root.hidden = state !== G.ONLINE;
    this.loading.root.hidden = state !== G.LOADING;
    this.pause.root.hidden = state !== G.PAUSED;
    this.result.root.hidden = ![G.VICTORY, G.DEFEAT, G.DRAW].includes(state);
    this.hud.root.hidden = state !== G.BATTLE && state !== G.PAUSED;
    clearTimeout(this.focusTimer);
    const visible = [this.menu, this.select, this.lobby, this.pause, this.result].find((s) => !s.root.hidden);
    const focus = () => [...(visible?.root.querySelectorAll('.primary') ?? [])].find((b) => b.offsetParent)?.focus({ preventScroll: true });
    // 結算出現時玩家可能還在連按攻擊或閃避（空白鍵），短暫停用輸入以免誤觸按鈕
    this.result.root.inert = visible === this.result;
    if (visible === this.result) {
      this.focusTimer = setTimeout(() => {
        this.result.root.inert = false;
        focus();
      }, RESULT_INPUT_DELAY);
    } else focus();
  }

  showError(message) {
    this.container.replaceChildren(el('section', { class: 'screen error', role: 'alert' }, message));
  }
}
