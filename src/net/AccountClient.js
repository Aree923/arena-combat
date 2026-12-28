import { BASE_CHARACTERS } from '../pve/stages.js';
import { serverUrl } from './serverUrl.js';

const RETRY = [1500, 3000, 6000, 12000, 20000]; // 毫秒；免費伺服器喚醒約需一分鐘
const TIMEOUT = 75_000;
const SAVE_DELAY = 600; // 連續調整（例如拖動音量）只存最後一次

/** 伺服器明確拒絕；沒有 code 代表連不上 */
export class RequestError extends Error {
  constructor(message, { status = 0, code = '' } = {}) {
    super(message);
    Object.assign(this, { status, code });
  }
}

const memory = {}; // 不能使用 localStorage 時（隱私模式），這一次開啟期間仍可遊玩
const storage = {
  get: (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return memory[key] ?? null; } },
  set: (key, value) => { memory[key] = value; try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 同上 */ } },
};

/** wss://主機/ws → https://主機/api */
export const apiUrl = (url) => (url ? url.replace(/^ws/, 'http').replace(/\/ws$/, '/api') : '');

/**
 * 玩家身分與雲端存檔。伺服器的資料才是真的；
 * 本機只留憑證，以及上次看到的資料（連線前先顯示用，不能拿來解鎖任何東西）。
 */
export class AccountClient {
  #listeners = new Set();
  #token = null;
  #tries = 0;
  #timer = 0;
  #pending = {};
  #saveTimer = 0;
  #run = 0;

  constructor() {
    /** none 沒有伺服器｜connecting 連線中｜ready 已同步｜offline 連不上，會繼續重試 */
    this.status = 'connecting';
    this.profile = null;
    this.notice = '';
  }

  get token() {
    return this.#token;
  }

  onChange(listener) {
    this.#listeners.add(listener);
  }

  #emit() {
    for (const listener of this.#listeners) listener(this);
  }

  /** 換伺服器時重新呼叫；每台伺服器各有自己的玩家資料 */
  start() {
    this.#run += 1;
    clearTimeout(this.#timer);
    this.#tries = 0;
    this.url = apiUrl(serverUrl());
    this.key = `arena-account:${this.url}`;
    const saved = this.url ? storage.get(this.key) : null;
    this.#token = saved?.token ?? null;
    this.profile = saved?.profile ?? null;
    this.status = this.url ? 'connecting' : 'none';
    this.#emit();
    if (this.url) this.#connect(this.#run);
  }

  retry() {
    if (this.status !== 'offline') return;
    clearTimeout(this.#timer);
    this.#tries = 0;
    this.status = 'connecting';
    this.#emit();
    this.#connect(this.#run);
  }

  async #connect(run) {
    try {
      let answer;
      if (this.#token) {
        answer = await this.request('GET', '/me').catch((error) => {
          if (error.status !== 401) throw error;
          // 這台伺服器不認得這個玩家：沒有資料庫的伺服器重新啟動後就會這樣
          if (this.profile?.persistent) this.notice = '伺服器找不到你原本的玩家資料，已建立新的訪客。如果有恢復碼，可以在「玩家資料」找回。';
          return this.#create();
        });
      } else answer = await this.#create();
      if (run !== this.#run) return;
      this.#accept(answer);
    } catch {
      if (run !== this.#run) return;
      this.status = 'offline';
      this.#emit();
      this.#timer = setTimeout(() => this.#connect(run), RETRY[Math.min(this.#tries++, RETRY.length - 1)]);
    }
  }

  #create() {
    let name = '';
    try { name = localStorage.getItem('arena-name') ?? ''; } catch { /* 沒有就用預設名稱 */ }
    this.#token = null;
    return this.request('POST', '/players', { name });
  }

  #accept({ token, profile }) {
    if (token) this.#token = token;
    this.profile = profile;
    this.status = 'ready';
    this.#tries = 0;
    storage.set(this.key, { token: this.#token, profile });
    this.#emit();
  }

  /** @param {object|Uint8Array} [body] */
  async request(method, path, body) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT);
    try {
      const binary = body instanceof Uint8Array;
      const response = await fetch(this.url + path, {
        method, signal: abort.signal, body: binary ? body : body && JSON.stringify(body),
        headers: { ...(this.#token && { authorization: `Bearer ${this.#token}` }), ...(body && { 'content-type': binary ? 'application/octet-stream' : 'application/json' }) },
      });
      const answer = await response.json().catch(() => ({}));
      if (!response.ok) throw new RequestError(answer.message ?? '伺服器沒有回應', { status: response.status, code: answer.error });
      return answer;
    } catch (error) {
      if (error instanceof RequestError) throw error;
      throw new RequestError('連不上伺服器');
    } finally {
      clearTimeout(timer);
    }
  }

  /** 伺服器裁定後送回的最新資料 */
  update(profile) {
    this.#accept({ profile });
  }

  /** 存設定或選角：先反映在畫面，稍後一起送出；失敗時下次連線以伺服器為準 */
  save(change) {
    if (this.status !== 'ready') return;
    Object.assign(this.#pending, change, change.settings && { settings: { ...this.#pending.settings, ...change.settings } });
    clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => this.flush().catch(() => {}), SAVE_DELAY);
  }

  async flush() {
    clearTimeout(this.#saveTimer);
    const change = this.#pending;
    this.#pending = {};
    if (Object.keys(change).length) this.#accept(await this.request('PATCH', '/me', change));
  }

  async createRecovery() {
    const { code } = await this.request('POST', '/me/recovery');
    this.#accept(await this.request('GET', '/me'));
    return code;
  }

  /** 以恢復碼換成那個玩家；目前的訪客留在伺服器，沒有被覆蓋 */
  async recover(code) {
    this.#accept(await this.request('POST', '/recover', { code }));
    this.notice = '';
  }

  /** 登出這個裝置並建立新的訪客 */
  async logout() {
    await this.request('POST', '/logout');
    this.#token = null;
    this.#accept(await this.#create());
  }

  // —— 角色擁有權 ——
  /** 沒有伺服器或伺服器沒有資料庫時不限制 */
  get locks() {
    if (this.status === 'none') return false;
    return this.profile?.locks ?? true;
  }

  owns(character) {
    return !this.locks || BASE_CHARACTERS.includes(character) || this.collected(character);
  }

  /** 真的取得過（不受「不限制」影響），收藏進度以此計算 */
  collected(character) {
    return BASE_CHARACTERS.includes(character) || !!this.profile?.unlocked.some((u) => u.character === character);
  }

  records(stage) {
    return this.profile?.records.filter((r) => r.stage === stage) ?? [];
  }

  isCleared(stage) {
    return this.records(stage).some((r) => r.clears > 0);
  }

  /** 進度目前的保存狀態，一句話 */
  get saveStatus() {
    if (this.status === 'none') return '這個版本沒有連線伺服器，進度不會保存。';
    if (this.status === 'connecting') return '正在連線到伺服器，閒置後喚醒約需一分鐘…';
    if (this.status === 'offline') return '連不上伺服器，會繼續重試。';
    return this.profile.persistent ? '進度已保存在雲端。' : '伺服器還沒有設定資料庫：現在可以遊玩，但伺服器重新啟動後進度會清空，所有角色暫時開放。';
  }
}
