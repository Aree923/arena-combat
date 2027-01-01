import { GAME_STATE as G } from '../core/GameState.js';
import { el } from './dom.js';
import { CharacterSelect } from './CharacterSelect.js';
import { CollectionScreen, progressOf } from './CollectionScreen.js';
import { createInstallHelp, syncMusic, syncQuality } from './DisplayOptions.js';
import { HUD } from './HUD.js';
import { OnlineLobby, createOnlineMenu } from './OnlineLobby.js';
import { ProfileScreen, createSettingsScreen } from './ProfileScreen.js';
import { TrialScreen } from './TrialScreen.js';
import { UnlockScreen } from './UnlockScreen.js';
import { createMainMenu, createPauseMenu, createResultScreen } from './screens.js';

const RESULT_INPUT_DELAY = 900; // 毫秒

/** 依遊戲狀態顯示對應畫面；UI 本身不決定流程。 */
export class UIManager {
  constructor(container, actions, touch) {
    this.hud = new HUD(touch);
    this.hud.menuButton.addEventListener('click', actions.onMenu);
    this.rotate = el('section', { class: 'screen rotate', role: 'alert' }, '請把手機轉成橫向');
    this.install = createInstallHelp();
    actions = { ...actions, onInstallHelp: () => { this.install.hidden = false; } };
    this.menu = createMainMenu(actions);
    this.select = new CharacterSelect(actions);
    this.lobby = new OnlineLobby(actions);
    this.trials = new TrialScreen({ ...actions, onBack: actions.onQuit });
    this.collection = new CollectionScreen({ ...actions, onBack: actions.onQuit });
    this.profile = new ProfileScreen({ ...actions, onBack: actions.onQuit });
    this.settings = createSettingsScreen({ ...actions, onBack: actions.onQuit });
    this.unlock = new UnlockScreen({ onContinue: actions.onUnlockDone });
    this.onlineMenu = createOnlineMenu(actions);
    this.pause = createPauseMenu(actions);
    this.result = createResultScreen(actions);
    this.loading = { root: el('section', { class: 'screen loading', role: 'status' }, '載入競技場…') };
    this.container = container;
    container.append(this.hud.root, this.menu.root, this.select.root, this.lobby.root, this.trials.root, this.collection.root, this.profile.root, this.settings.root, this.unlock.root, this.pause.root, this.onlineMenu.root, this.result.root, this.install, this.loading.root, this.rotate);
    this.show(G.LOADING);
  }

  show(state) {
    this.container.dataset.state = state;
    this.menu.root.hidden = state !== G.MENU;
    this.select.root.hidden = state !== G.CHARACTER_SELECT;
    this.lobby.root.hidden = state !== G.ONLINE;
    this.trials.root.hidden = state !== G.TRIALS;
    this.collection.root.hidden = state !== G.COLLECTION;
    this.profile.root.hidden = state !== G.PROFILE;
    this.settings.root.hidden = state !== G.SETTINGS;
    this.unlock.root.hidden = state !== G.UNLOCK;
    this.loading.root.hidden = state !== G.LOADING;
    this.pause.root.hidden = state !== G.PAUSED;
    this.result.root.hidden = ![G.VICTORY, G.DEFEAT, G.DRAW].includes(state);
    this.hud.root.hidden = state !== G.BATTLE && state !== G.PAUSED;
    this.install.hidden = true;
    clearTimeout(this.focusTimer);
    const visible = [this.menu, this.select, this.lobby, this.unlock, this.pause, this.result].find((s) => !s.root.hidden);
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

  /** 玩家資料改變時，更新目前看得到的畫面 */
  updateAccount(account) {
    this.menu.update(account, progressOf(account));
    this.select.setAccess(account);
    this.profile.update(account);
    this.settings.update(account);
  }

  /** 同一項設定可能出現在好幾個畫面 */
  syncSettings(values) {
    for (const input of this.container.querySelectorAll('input[data-setting]')) if (input !== document.activeElement) input.value = String(values[input.dataset.setting]);
    syncMusic(this.container, values.music > 0);
  }

  syncQuality(id) {
    syncQuality(this.container, id);
  }

  showError(message) {
    this.container.replaceChildren(el('section', { class: 'screen error', role: 'alert' }, message));
  }
}
