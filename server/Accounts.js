import { createHash, randomBytes, randomInt } from 'node:crypto';
import { CODE_ALPHABET, cleanName } from '../src/net/protocol.js';
import { BASE_CHARACTERS, isCharacter } from '../src/pve/stages.js';

/** 帶有錯誤代碼的例外，由 api.js 轉成 HTTP 回應 */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, { status, code });
  }
}

const letters = (n) => Array.from({ length: n }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
const group = (text, size) => text.match(new RegExp(`.{1,${size}}`, 'g')).join('-');
/** 憑證都是伺服器產生的長亂數（不是使用者想的密碼），單次 SHA-256 就足以保存 */
const digest = (secret) => createHash('sha256').update(secret).digest('hex');
const plain = (code) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const RECOVERY_LENGTH = 20; // 約 99 位元

/** 訪客身分、個人資料與角色擁有權。玩家只能用自己的憑證操作自己的資料，沒有任何介面接受別人的編號。 */
export class Accounts {
  #listeners = new Set();

  constructor(store) {
    this.store = store;
  }

  /** 有資料庫才限制角色；否則重新啟動後大家會突然失去角色 */
  get locks() {
    return this.store.persistent;
  }

  async createGuest(name) {
    const token = randomBytes(32).toString('base64url');
    for (let i = 0; i < 5; i++) {
      const id = group(letters(10), 5);
      if (await this.store.createPlayer({ id, name: cleanName(name, `訪客${id.slice(0, 4)}`), hash: digest(token), base: BASE_CHARACTERS })) return { token, profile: await this.profile(id) };
    }
    throw new ApiError(503, 'busy', '暫時無法建立玩家，請再試一次');
  }

  /** @returns {Promise<string|null>} 玩家編號 */
  async identify(token) {
    return typeof token === 'string' && token.length > 20 && token.length < 100 ? this.store.findPlayer(digest(token), 'device') : null;
  }

  async profile(id) {
    const p = await this.store.load(id);
    if (!p) throw new ApiError(401, 'no_player', '找不到這個玩家');
    const unlocked = p.unlocked.filter((u) => isCharacter(u.character));
    // 日後調整基礎名單時，新的基礎角色也直接擁有；已經有的不會被收回
    for (const character of BASE_CHARACTERS) if (!unlocked.some((u) => u.character === character)) unlocked.push({ character, at: p.createdAt });
    return { ...p, unlocked, persistent: this.store.persistent, locks: this.locks };
  }

  async update(id, { name, selectedCharacter, settings } = {}) {
    const change = {};
    if (name !== undefined) {
      change.name = cleanName(name, '');
      if (!change.name) throw new ApiError(400, 'bad_name', '名稱不能是空白');
    }
    if (selectedCharacter !== undefined) {
      if (!(await this.canUse(id, selectedCharacter))) throw new ApiError(403, 'locked', '還沒有解鎖這名角色');
      change.selectedCharacter = selectedCharacter;
    }
    if (settings !== undefined) {
      const { volume, sensitivity } = settings ?? {};
      const inRange = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
      change.settings = { ...(inRange(volume, 0, 1) && { volume }), ...(inRange(sensitivity, 0.3, 2.5) && { sensitivity }) };
    }
    await this.store.update(id, change);
    return this.profile(id);
  }

  async canUse(id, character) {
    if (!isCharacter(character)) return false;
    return !this.locks || BASE_CHARACTERS.includes(character) || this.store.owns(id, character);
  }

  /** 恢復碼：換裝置或清除瀏覽器資料後找回同一個玩家。只在產生時顯示一次。 */
  async createRecovery(id) {
    const code = letters(RECOVERY_LENGTH);
    await this.store.addCredential(id, 'recovery', digest(code));
    return group(code, 4);
  }

  async recover(code) {
    const id = plain(code).length === RECOVERY_LENGTH ? await this.store.findPlayer(digest(plain(code)), 'recovery') : null;
    if (!id) throw new ApiError(404, 'bad_code', '恢復碼不正確');
    const token = randomBytes(32).toString('base64url');
    await this.store.addCredential(id, 'device', digest(token));
    return { token, profile: await this.profile(id) };
  }

  logout(token) {
    return this.store.removeCredential(digest(token));
  }

  /** 解鎖時通知，讓連線中的真人對戰立刻可以選新角色 */
  onUnlock(listener) {
    this.#listeners.add(listener);
  }

  announceUnlock(id, character) {
    for (const listener of this.#listeners) listener(id, character);
  }
}
