import { PROTOCOL_VERSION, TICK_MESSAGE, decodeTicks, encodeInput } from './protocol.js';

/* global __SIM_HASH__ */
const RETRY_DELAYS = [300, 700, 1500, 2500, 4000]; // 毫秒；之後每 4 秒試一次
const SILENCE_LIMIT = 7000; // 這麼久沒收到任何訊息就當作斷線
const PING_EVERY = 1500;
const CONNECT_LIMIT = 10000; // 連線要求這麼久沒有回應就放棄，重新試一次

/** 同一分頁重新整理後仍是同一人；另開分頁則是另一人 */
const storage = {
  get: (key) => { try { return sessionStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch { /* 隱私模式：只是無法在重新整理後接回 */ } },
};

/** 只負責連線、重試與收發。畫面與流程由訂閱者決定。 */
export class OnlineClient {
  #socket = null;
  #retry = 0;
  #timer = 0;
  #pinger = 0;
  #heard = 0;
  #wanted = false;

  /** @param {{onMessage:(m:object)=>void, onTicks:(entries:object[])=>void, onStatus:(status:'connecting'|'online'|'lost'|'closed', detail?:string)=>void}} handlers */
  constructor(handlers) {
    this.handlers = handlers;
    this.url = '';
    this.name = '';
    /** 來回延遲（毫秒） */
    this.latency = null;
  }

  get connected() {
    return this.#socket?.readyState === WebSocket.OPEN;
  }

  /** @param {()=>string|null} [account] 帳號憑證；伺服器用來確認有哪些角色與記錄戰績 */
  connect(url, name, account = () => null) {
    this.close();
    this.account = account;
    this.url = url;
    this.name = name;
    this.#wanted = true;
    this.#retry = 0;
    this.#open();
  }

  #open() {
    this.handlers.onStatus('connecting');
    let socket;
    try {
      socket = new WebSocket(this.url);
    } catch (error) {
      this.#wanted = false;
      this.handlers.onStatus('closed', error.name === 'SecurityError' ? '安全連線的網頁只能連到 wss:// 開頭的伺服器' : '伺服器網址不正確');
      return;
    }
    socket.binaryType = 'arraybuffer';
    this.#socket = socket;
    const giveUp = setTimeout(() => this.#socket === socket && this.#lost(), CONNECT_LIMIT); // 瀏覽器自己要等好幾分鐘才會放棄
    socket.onopen = () => {
      clearTimeout(giveUp);
      this.#heard = performance.now();
      const token = storage.get(`arena-token:${this.url}`);
      this.send({ t: 'hello', v: PROTOCOL_VERSION, hash: __SIM_HASH__, name: this.name, ...(token && { token }), ...(this.account() && { account: this.account() }) });
      clearInterval(this.#pinger);
      this.#pinger = setInterval(() => this.#beat(), PING_EVERY);
    };
    socket.onmessage = ({ data }) => {
      if (this.#socket !== socket) return;
      this.#heard = performance.now();
      if (typeof data !== 'string') {
        if (new DataView(data).getUint8(0) === TICK_MESSAGE) this.handlers.onTicks(decodeTicks(data));
        return;
      }
      this.#handle(JSON.parse(data));
    };
    socket.onclose = () => {
      clearTimeout(giveUp);
      if (this.#socket === socket) this.#lost();
    };
  }

  #handle(message) {
    if (message.t === 'pong') {
      this.latency = Math.round(performance.now() - message.n);
      return;
    }
    if (message.t === 'welcome') {
      storage.set(`arena-token:${this.url}`, message.token);
      this.#retry = 0;
      this.handlers.onStatus('online');
    }
    if (message.fatal) {
      this.close();
      this.handlers.onStatus('closed', message.message);
    }
    this.handlers.onMessage(message);
  }

  #beat() {
    if (performance.now() - this.#heard > SILENCE_LIMIT) this.#lost(); // 網路無聲中斷時瀏覽器不會通知
    else this.send({ t: 'ping', n: performance.now() });
  }

  #lost() {
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
    clearInterval(this.#pinger);
    if (!this.#wanted) return;
    this.handlers.onStatus('lost');
    const delay = RETRY_DELAYS[Math.min(this.#retry, RETRY_DELAYS.length - 1)];
    this.#retry += 1;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#wanted && this.#open(), delay);
  }

  /** 主動斷開再連回來，讓伺服器補上完整紀錄 */
  resync() {
    this.#lost();
  }

  /** 連續失敗幾次了；用來在一開始就連不上時提早告知 */
  get failures() {
    return this.#retry;
  }

  send(message) {
    if (this.connected) this.#socket.send(JSON.stringify(message));
  }

  sendInput(input) {
    if (this.connected) this.#socket.send(encodeInput(input));
  }

  close() {
    this.#wanted = false;
    clearTimeout(this.#timer);
    clearInterval(this.#pinger);
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
  }
}
