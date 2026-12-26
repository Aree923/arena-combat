export const GAME_STATE = Object.freeze({
  MENU: 'MENU',
  CHARACTER_SELECT: 'CHARACTER_SELECT',
  ONLINE: 'ONLINE',
  LOADING: 'LOADING',
  BATTLE: 'BATTLE',
  PAUSED: 'PAUSED',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
  DRAW: 'DRAW',
});

const S = GAME_STATE;

const TRANSITIONS = Object.freeze({
  [S.MENU]: [S.CHARACTER_SELECT, S.LOADING, S.ONLINE],
  [S.ONLINE]: [S.MENU, S.CHARACTER_SELECT, S.LOADING], // 真人對戰大廳；重新連線時可直接進入對戰
  [S.CHARACTER_SELECT]: [S.MENU, S.LOADING, S.ONLINE],
  [S.LOADING]: [S.BATTLE, S.MENU],
  [S.BATTLE]: [S.PAUSED, S.VICTORY, S.DEFEAT, S.DRAW, S.ONLINE], // 平手與回大廳只發生在真人對戰
  [S.PAUSED]: [S.BATTLE, S.MENU, S.LOADING, S.CHARACTER_SELECT],
  [S.VICTORY]: [S.LOADING, S.CHARACTER_SELECT, S.MENU, S.ONLINE],
  [S.DEFEAT]: [S.LOADING, S.CHARACTER_SELECT, S.MENU, S.ONLINE],
  [S.DRAW]: [S.MENU, S.ONLINE],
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
