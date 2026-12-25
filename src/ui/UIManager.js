import { GAME_STATE as G } from '../core/GameState.js';
import { el } from './dom.js';
import { CharacterSelect } from './CharacterSelect.js';
import { HUD } from './HUD.js';
import { createMainMenu, createPauseMenu, createResultScreen } from './screens.js';

/** 依遊戲狀態顯示對應畫面；UI 本身不決定流程。 */
export class UIManager {
  constructor(container, actions) {
    this.hud = new HUD();
    this.menu = createMainMenu(actions);
    this.select = new CharacterSelect(actions);
    this.pause = createPauseMenu(actions);
    this.result = createResultScreen(actions);
    this.loading = { root: el('section', { class: 'screen loading', role: 'status' }, '載入競技場…') };
    this.container = container;
    container.append(this.hud.root, this.menu.root, this.select.root, this.pause.root, this.result.root, this.loading.root);
    this.show(G.LOADING);
  }

  show(state) {
    this.menu.root.hidden = state !== G.MENU;
    this.select.root.hidden = state !== G.CHARACTER_SELECT;
    this.loading.root.hidden = state !== G.LOADING;
    this.pause.root.hidden = state !== G.PAUSED;
    this.result.root.hidden = state !== G.VICTORY && state !== G.DEFEAT;
    this.hud.root.hidden = state !== G.BATTLE && state !== G.PAUSED;
    const visible = [this.menu, this.select, this.pause, this.result].find((s) => !s.root.hidden);
    visible?.root.querySelector('.primary').focus({ preventScroll: true });
  }

  showError(message) {
    this.container.replaceChildren(el('section', { class: 'screen error', role: 'alert' }, message));
  }
}
