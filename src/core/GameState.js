export const GAME_STATE = Object.freeze({
  MENU: 'MENU',
  CHARACTER_SELECT: 'CHARACTER_SELECT',
  LOADING: 'LOADING',
  BATTLE: 'BATTLE',
  PAUSED: 'PAUSED',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
});

const S = GAME_STATE;

const TRANSITIONS = Object.freeze({
  [S.MENU]: [S.CHARACTER_SELECT, S.LOADING],
  [S.CHARACTER_SELECT]: [S.MENU, S.LOADING],
  [S.LOADING]: [S.BATTLE, S.MENU],
  [S.BATTLE]: [S.PAUSED, S.VICTORY, S.DEFEAT],
  [S.PAUSED]: [S.BATTLE, S.MENU, S.LOADING, S.CHARACTER_SELECT],
  [S.VICTORY]: [S.LOADING, S.CHARACTER_SELECT, S.MENU],
  [S.DEFEAT]: [S.LOADING, S.CHARACTER_SELECT, S.MENU],
});

/** 遊戲流程的唯一權威。其他系統只能請求切換或訂閱變更，不可自行決定是否暫停。 */
export class GameState {
  #current = S.MENU;
  #listeners = new Set();

  get current() {
    return this.#current;
  }

  is(state) {
    return this.#current === state;
  }

  canChange(next) {
    return TRANSITIONS[this.#current].includes(next);
  }

  /** @returns {boolean} 是否成功切換 */
  change(next) {
    if (!this.canChange(next)) return false;
    const previous = this.#current;
    this.#current = next;
    for (const listener of [...this.#listeners]) listener(next, previous);
    return true;
  }

  onChange(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}
