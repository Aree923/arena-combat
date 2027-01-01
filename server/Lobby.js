import { randomInt, randomUUID } from 'node:crypto';
import { CHARACTER_DATABASE } from '../src/characters/characterDatabase.js';
import { BATTLE_COUNTDOWN } from '../src/core/Countdown.js';
import { CODE_ALPHABET, CODE_LENGTH, INPUT_BYTES, INPUT_MESSAGE, PROTOCOL_VERSION, SIDES, cleanName, readInput } from '../src/net/protocol.js';
import { BASE_CHARACTERS } from '../src/pve/stages.js';
import { Match } from './Match.js';

const IDENTIFY_LIMIT = 5000; // 毫秒；免費資料庫剛醒來時會慢一點

export const DEFAULT_RULES = Object.freeze({
  reconnectSeconds: 30, // 對戰中斷線可以等多久
  reconnectBudget: 90, // 同一人整場累計最多等多久，避免反覆斷線拖延
  roomGraceSeconds: 20, // 還沒開打時斷線，保留座位多久
  loadSeconds: 40, // 開戰後等雙方載入多久
  countdownSeconds: BATTLE_COUNTDOWN, // 雙方都載入後數幾秒才開打
  sessionSeconds: 300, // 離線多久後忘記這個人
  heartbeatSeconds: 5,
  messagesPerSecond: 130,
  joinTriesPerMinute: 12,
  maxPlayers: 200,
});

const PHASE = Object.freeze({ SELECT: 'select', PLAYING: 'playing', DONE: 'done' });

/** 一名連線中的玩家。連線會斷，但身分（token）與座位會保留一段時間。 */
class Session {
  constructor(name) {
    this.token = randomUUID();
    this.name = name;
    this.socket = null;
    this.room = null;
    this.queued = false;
    this.lostAt = null;
    this.lastResult = null;
    this.tries = [];
    /** 帳號與可用角色；owned 為 null 代表不限制 */
    this.playerId = null;
    this.owned = null;
  }

  get connected() {
    return this.socket !== null;
  }

  send(message) {
    if (this.socket?.readyState === 1) this.socket.send(typeof message === 'string' || message instanceof Uint8Array ? message : JSON.stringify(message));
  }

  error(code, message) {
    this.send({ t: 'error', code, message });
  }
}

/** 兩人房。選角 → 雙方準備 → 對戰 → 結果；開戰前倒數三秒；沒有回合、沒有累積擊殺。 */
class Room {
  constructor(lobby, code, isPrivate) {
    Object.assign(this, { lobby, code, isPrivate, phase: PHASE.SELECT, match: null });
    /** @type {({session:Session, pick:string|null, ready:boolean, loaded:boolean, waited:number}|null)[]} */
    this.seats = [null, null];
  }

  get players() {
    return this.seats.filter(Boolean);
  }

  indexOf(session) {
    return this.seats.findIndex((s) => s?.session === session);
  }

  join(session) {
    const free = this.seats.indexOf(null);
    this.seats[free] = { session, pick: null, ready: false, loaded: false, waited: 0 };
    session.room = this;
    session.lastResult = null;
    this.broadcast();
  }

  /** 對手選了誰，等對方準備好才公開 */
  broadcast() {
    this.seats.forEach((seat, me) => seat?.session.send({
      t: 'room', code: this.code, private: this.isPrivate, phase: this.phase, you: me,
      players: this.seats.map((s, i) => s && { name: s.session.name, connected: s.session.connected, ready: s.ready, pick: i === me || s.ready ? s.pick : null }),
    }));
  }

  pick(session, id) {
    const seat = this.seats[this.indexOf(session)];
    if (this.phase !== PHASE.SELECT) return;
    if (!Object.hasOwn(CHARACTER_DATABASE, id)) return void session.error('bad_pick', '沒有這名角色');
    if (session.owned && !session.owned.has(id)) return void session.error('locked', '還沒有解鎖這名角色');
    seat.pick = id;
    seat.ready = false; // 換角色就要重新確認
    this.broadcast();
  }

  ready(session, on) {
    const seat = this.seats[this.indexOf(session)];
    if (this.phase !== PHASE.SELECT) return;
    if (on && !seat.pick) return void session.error('no_pick', '請先選擇角色');
    seat.ready = on === true;
    this.broadcast();
    if (this.seats.every((s) => s?.ready && s.session.connected)) this.#start();
  }

  #start() {
    this.phase = PHASE.PLAYING;
    this.startedAt = this.lobby.now();
    this.matchId = randomUUID();
    this.match = new Match({
      picks: this.seats.map((s) => s.pick),
      onTick: (message) => this.players.forEach((s) => s.loaded && s.session.send(message)),
      onEnd: (result) => this.#finish(result),
    });
    for (const seat of this.seats) this.#sendStart(seat.session);
  }

  #sendStart(session) {
    session.send({ t: 'start', match: this.matchId, side: SIDES[this.indexOf(session)], picks: this.seats.map((s) => s.pick), names: this.seats.map((s) => s.session.name), resumeFrom: this.match.tick });
  }

  /** 瀏覽器建立好競技場才開始；重新連線的人在這時收到整場紀錄 */
  loaded(session) {
    const seat = this.seats[this.indexOf(session)];
    if (this.phase !== PHASE.PLAYING || seat.loaded) return;
    if (this.match.tick > 0) session.send(this.match.replay());
    seat.loaded = true;
    this.#updateRunning();
  }

  /** 任何一方不在就暫停，雙方都在才繼續，斷線的人不會被趁機打 */
  #updateRunning() {
    if (!this.match) return;
    this.match.running = this.seats.every((s) => s.loaded && s.session.connected);
    this.seats.forEach((s, i) => {
      const foe = this.seats[1 - i];
      const status = !foe.session.connected ? 'lost' : foe.loaded ? 'here' : 'loading';
      s.session.send({ t: 'foe', status, seconds: status === 'lost' ? Math.ceil(this.#patience(foe)) : 0 });
    });
    // 倒數中有人斷線，回來後重新數；已經開打的就直接繼續
    if (this.match.running && this.match.tick === 0 && this.lobby.rules.countdownSeconds > 0) {
      this.match.countdown = this.lobby.rules.countdownSeconds;
      for (const { session } of this.seats) session.send({ t: 'countdown', seconds: this.match.countdown });
    }
  }

  #patience(seat) {
    const { reconnectSeconds, reconnectBudget } = this.lobby.rules;
    return Math.max(0, Math.min(reconnectSeconds, reconnectBudget - seat.waited));
  }

  input(session, input) {
    if (this.match?.running) this.match.setInput(this.indexOf(session), input);
  }

  disconnected(session) {
    const index = this.indexOf(session);
    const seat = this.seats[index];
    if (this.phase === PHASE.PLAYING) {
      seat.loaded = false;
      seat.deadline = this.lobby.now() + this.#patience(seat);
      seat.leftAt = this.lobby.now();
      this.match.releaseInput(index);
      this.#updateRunning();
    } else {
      seat.ready = false;
      this.broadcast();
    }
  }

  reconnected(session) {
    const seat = this.seats[this.indexOf(session)];
    if (this.phase === PHASE.PLAYING) {
      if (seat.leftAt) seat.waited += this.lobby.now() - seat.leftAt;
      seat.leftAt = null;
      seat.deadline = this.lobby.now() + this.lobby.rules.loadSeconds;
      this.#sendStart(session);
    } else this.broadcast();
  }

  leave(session) {
    const index = this.indexOf(session);
    if (index < 0) return;
    if (this.phase === PHASE.PLAYING) this.#finish({ tick: this.match.tick, winner: 1 - index, reason: 'left' });
    else {
      this.seats[index] = null;
      session.room = null;
      session.send({ t: 'left' });
      for (const s of this.players) s.ready = false;
      // 公開配對的人走了，另一人回去重新排隊
      if (!this.isPrivate && this.players.length === 1) {
        const [{ session: other }] = this.players;
        this.seats = [null, null];
        other.room = null;
        other.send({ t: 'left', reason: '對手離開了' });
      } else this.broadcast();
      if (this.players.length === 0) this.lobby.close(this);
    }
  }

  tick() {
    const now = this.lobby.now();
    if (this.phase === PHASE.SELECT) {
      for (const { session } of this.players) if (!session.connected && now - session.lostAt > this.lobby.rules.roomGraceSeconds) this.leave(session);
      return;
    }
    if (this.phase !== PHASE.PLAYING) return;
    // 逾時沒有回來或沒有載入完成
    const late = this.seats.map((s) => !s.loaded && now > (s.deadline ?? this.startedAt + this.lobby.rules.loadSeconds));
    if (late[0] && late[1]) this.#finish({ tick: this.match.tick, winner: null, reason: 'abandoned' });
    else if (late[0] || late[1]) this.#finish({ tick: this.match.tick, winner: late[0] ? 1 : 0, reason: 'disconnect' });
  }

  #finish({ tick, winner, reason }) {
    if (this.phase !== PHASE.PLAYING) return;
    this.phase = PHASE.DONE;
    this.match.ended = true;
    this.seats.forEach(({ session, pick }, i) => {
      const result = { t: 'end', tick, reason, outcome: winner === null ? 'draw' : winner === i ? 'victory' : 'defeat', names: this.seats.map((s) => s.session.name), you: i, pick };
      session.lastResult = result;
      session.send(result);
      session.room = null;
    });
    if (reason !== 'abandoned') this.lobby.recordResult(this.seats.map((s) => s.session), winner);
    this.lobby.close(this);
  }
}

/** 所有連線、配對與房間。不直接碰網路函式庫，方便測試。 */
export class Lobby {
  constructor({ rules = {}, hash = '', now = () => performance.now() / 1000, log = () => {}, accounts = null } = {}) {
    this.rules = { ...DEFAULT_RULES, ...rules };
    this.hash = hash;
    this.now = now;
    this.log = log;
    this.accounts = accounts;
    accounts?.onUnlock((playerId, character) => {
      for (const s of this.sessions.values()) if (s.playerId === playerId) s.owned?.add(character);
    });
    this.sessions = new Map(); // token → Session
    this.rooms = new Map(); // code → Room
    this.queue = [];
    this.closing = new Set();
    this.stats = { matches: 0 };
  }

  get online() {
    return [...this.sessions.values()].filter((s) => s.connected).length;
  }

  /** @param {{send:Function, close:Function, readyState:number}} socket */
  connect(socket) {
    const link = { session: null, budget: this.rules.messagesPerSecond, at: this.now() };
    return {
      message: (data, isBinary) => this.#receive(socket, link, data, isBinary),
      close: () => link.session?.socket === socket && this.#drop(link.session),
    };
  }

  #receive(socket, link, data, isBinary) {
    // 流量限制：正常遊玩每秒約 60 份操作
    const now = this.now();
    link.budget = Math.min(this.rules.messagesPerSecond * 2, link.budget + (now - link.at) * this.rules.messagesPerSecond);
    link.at = now;
    link.budget -= 1;
    if (link.budget < 0) return void socket.close(1008, 'too many messages');
    if (link.session && link.session.socket !== socket) return; // 已被同一人的新連線取代
    if (isBinary) {
      if (data.length !== 1 + INPUT_BYTES || data[0] !== INPUT_MESSAGE) return;
      link.session?.room?.input(link.session, readInput(new DataView(data.buffer, data.byteOffset, data.length), 1));
      return;
    }
    let message;
    try {
      message = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (message === null || typeof message !== 'object') return;
    if (message.t === 'hello') this.#hello(socket, link, message);
    else if (link.session) this.#command(link.session, message);
  }

  /** 查出帳號與可用角色。沒有資料庫就不限制；資料庫暫時有問題時也不擋真人對戰 */
  async #identify(session, account) {
    if (!this.accounts) return;
    try {
      const lookup = (async () => {
        const id = await this.accounts.identify(account);
        return { id, owned: this.accounts.locks ? new Set(id ? (await this.accounts.profile(id)).unlocked.map((u) => u.character) : BASE_CHARACTERS) : null };
      })();
      const timeout = new Promise((_, reject) => { setTimeout(() => reject(new Error('查詢逾時')), IDENTIFY_LIMIT).unref?.(); });
      const { id, owned } = await Promise.race([lookup, timeout]);
      session.playerId = id;
      session.owned = owned;
    } catch (error) {
      this.log(`無法查詢帳號，這次不限制角色：${error.message}`);
    }
  }

  #hello(socket, link, { v, hash, name, token, account }) {
    const reject = (code, text) => {
      socket.send(JSON.stringify({ t: 'error', code, message: text, fatal: true }));
      socket.close(1008, code);
    };
    if (v !== PROTOCOL_VERSION || (this.hash && hash !== this.hash)) return reject('version', '遊戲版本和伺服器不同，請重新整理頁面');
    if (link.session || link.greeting) return undefined;
    let session = typeof token === 'string' ? this.sessions.get(token) : undefined;
    if (!session) {
      if (this.online >= this.rules.maxPlayers) return reject('full', '伺服器人數已滿，請稍後再試');
      session = new Session(cleanName(name));
      this.sessions.set(session.token, session);
      session.lostAt = this.now();
    } else if (session.connected) {
      // 同一人重複連線（例如複製分頁）：只保留最新的，不會同時佔兩個位置
      const old = session.socket;
      session.socket = null;
      old.send(JSON.stringify({ t: 'error', code: 'replaced', message: '已在其他分頁連線', fatal: true }));
      old.close(4001, 'replaced');
      if (session.room) session.room.disconnected(session);
    }
    // 先知道這個人有哪些角色，才進大廳；對戰中重新連線不必再等
    link.greeting = true;
    session.greeter = link; // 等待期間又連了一次時，以最新的為準
    if (session.room || !this.accounts) this.#welcome(socket, link, session, name);
    else this.#identify(session, account).then(() => socket.readyState === 1 && session.greeter === link && this.#welcome(socket, link, session, name));
    return undefined;
  }

  #welcome(socket, link, session, name) {
    session.socket = socket;
    session.lostAt = null;
    link.session = session;
    if (!session.room) session.name = cleanName(name, session.name);
    session.send({ t: 'welcome', token: session.token, name: session.name, online: this.online, inRoom: !!session.room });
    if (session.room) session.room.reconnected(session);
    else if (session.lastResult) session.send(session.lastResult);
  }

  #command(session, m) {
    const { room } = session;
    switch (m.t) {
      case 'ping': return session.send({ t: 'pong', n: Number(m.n) || 0 });
      case 'name': return void (!room && (session.name = cleanName(m.name, session.name)));
      case 'quick': return this.#enqueue(session);
      case 'cancel': return this.#dequeue(session);
      case 'create': return this.#create(session);
      case 'join': return this.#join(session, m.code);
      case 'pick': return room?.pick(session, String(m.id));
      case 'ready': return room?.ready(session, m.on);
      case 'loaded': return room?.loaded(session);
      case 'leave': return room?.leave(session);
      default: return undefined;
    }
  }

  /** 已經在房間或對戰中就不能再加入別場 */
  #isBusy(session) {
    if (!session.room) return false;
    session.error('busy', '你已經在房間裡，請先離開');
    return true;
  }

  #enqueue(session) {
    if (this.#isBusy(session) || session.queued) return;
    const rival = this.queue.shift();
    if (!rival) {
      session.queued = true;
      this.queue.push(session);
      session.send({ t: 'queue' });
      return;
    }
    rival.queued = false;
    const room = this.#open(false);
    room.join(rival);
    room.join(session);
  }

  #dequeue(session) {
    if (!session.queued) return;
    session.queued = false;
    this.queue = this.queue.filter((s) => s !== session);
    session.send({ t: 'left' });
  }

  #create(session) {
    if (this.#isBusy(session)) return;
    this.#dequeue(session);
    this.#open(true).join(session);
  }

  #join(session, code) {
    if (this.#isBusy(session)) return;
    const now = this.now();
    session.tries = session.tries.filter((t) => now - t < 60);
    if (session.tries.length >= this.rules.joinTriesPerMinute) return void session.error('slow_down', '嘗試太多次，請一分鐘後再試');
    session.tries.push(now);
    const room = this.rooms.get(String(code ?? '').trim().toUpperCase());
    if (!room || !room.isPrivate) return void session.error('no_room', '找不到這個房間，請確認代碼');
    if (room.players.length >= 2 || room.phase !== PHASE.SELECT) return void session.error('room_full', '房間已滿');
    this.#dequeue(session);
    room.join(session);
  }

  #open(isPrivate) {
    let code;
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    while (this.rooms.has(code));
    const room = new Room(this, code, isPrivate);
    this.rooms.set(code, room);
    return room;
  }

  close(room) {
    if (this.rooms.get(room.code) !== room) return;
    this.rooms.delete(room.code);
    if (room.match) {
      this.stats.matches += 1;
      this.closing.add(room.match);
    }
  }

  /** 戰績由伺服器裁定的結果記錄；自己和自己打不算 */
  recordResult(sessions, winner) {
    if (!this.accounts || (sessions[0].playerId && sessions[0].playerId === sessions[1].playerId)) return;
    sessions.forEach(({ playerId }, i) => {
      if (playerId) this.accounts.store.addBattle(playerId, 'versus', winner === null ? 'draw' : winner === i ? 'victory' : 'defeat').catch((error) => this.log(`無法記錄戰績：${error.message}`));
    });
  }

  #drop(session) {
    session.socket = null;
    session.lostAt = this.now();
    this.#dequeue(session);
    session.room?.disconnected(session);
  }

  /** 每次呼叫推進所有對戰；由伺服器的計時器驅動 */
  advance(seconds) {
    for (const room of [...this.rooms.values()]) {
      try {
        room.match?.advance(seconds);
        room.tick();
      } catch (error) {
        this.log(`房間 ${room.code} 發生錯誤：${error.stack}`);
        for (const { session } of room.players) {
          session.error('server', '這場對戰發生錯誤，已結束');
          session.send({ t: 'left' });
          session.room = null;
        }
        this.close(room);
      }
    }
    for (const match of this.closing) match.dispose();
    this.closing.clear();
    const now = this.now();
    for (const [token, s] of this.sessions) if (!s.connected && !s.room && now - s.lostAt > this.rules.sessionSeconds) this.sessions.delete(token);
  }
}
