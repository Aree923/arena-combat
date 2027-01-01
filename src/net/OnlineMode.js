import { createCharacterConfig } from '../characters/characterFactory.js';
import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { GAME_STATE as G } from '../core/GameState.js';
import { OnlineClient } from './OnlineClient.js';
import { InputSampler, OnlinePlayback } from './OnlinePlayback.js';
import { cleanName } from './protocol.js';
import { normalizeServer, saveServer, serverUrl, wakeServer } from './serverUrl.js';

const NAME_KEY = 'arena-name';
const MATCH_KEY = 'arena-match'; // 對戰中重新整理頁面，自動接回
const GIVE_UP_AFTER = 3; // 還沒進大廳就連續失敗幾次，先告知玩家
const WARMUP_FRAMES = 3; // 戰場畫過幾幀後才告訴伺服器「載入完成」
const WARMUP_LIMIT = 2500; // 毫秒；分頁在背景、沒有畫面時最多等多久
const UNSTABLE = 0.35; // 沒有資料超過幾秒就顯示網路不穩

const parse = (id) => { const [element, weapon, gender] = id.split('_'); return { element, weapon, gender }; };
const store = (area, key, value) => { try { if (value === null) window[area].removeItem(key); else window[area].setItem(key, value); } catch { /* 不能儲存也能玩 */ } };
const load = (area, key) => { try { return window[area].getItem(key); } catch { return null; } };

/** 真人對戰的流程：大廳 → 房間 → 對戰 → 結果。只協調連線、畫面與 Game，不含任何戰鬥規則。 */
export class OnlineMode {
  #matchId = null;
  #foe = { status: 'here', until: 0 };
  #status = 'closed';
  #notice = '';
  #searching = false;
  #warmup = 0; // 還要畫幾幀才回報載入完成
  #warmupTimer = 0;
  #resumeSearch = false; // 尋找對手時斷線：重新連上後要自動繼續

  /** @param {import('../core/Game.js').Game} game */
  constructor(game) {
    this.game = game;
    this.active = false;
    this.room = null;
    /** @type {OnlinePlayback|null} */
    this.playback = null;
    this.sampler = null;
    this.menuOpen = false;
    this.client = new OnlineClient({
      onMessage: (m) => this.#receive(m),
      onTicks: (entries) => this.playback?.push(entries) === false && this.client.resync(),
      onStatus: (status, detail) => this.#setStatus(status, detail),
    });
  }

  /** 上次在對戰中重新整理或關掉分頁：直接回到對戰 */
  resumeIfNeeded() {
    wakeServer();
    if (load('sessionStorage', MATCH_KEY)) this.enter();
  }

  /** @param {'versus'|'rooms'} [mode] */
  enter(mode = 'versus') {
    if (!this.game.state.change(G.ONLINE)) return;
    this.game.ui.lobby.setMode(mode);
    this.active = true;
    this.#notice = '';
    const { lobby } = this.game.ui;
    lobby.name.value = load('localStorage', NAME_KEY) ?? '';
    const url = serverUrl();
    lobby.server.value = url;
    lobby.settings.open = !url;
    if (!this.client.connected || this.client.url !== url) this.#connect(url);
    else this.#show();
  }

  #connect(url) {
    this.#searching = false;
    if (url) this.client.connect(url, cleanName(this.game.ui.lobby.name.value), () => this.game.account.token);
    else {
      this.#status = 'closed';
      this.#notice = '這個網站還沒有設定對戰伺服器。請輸入伺服器位置，或先玩單人模式。';
      this.#show();
    }
  }

  setServer(text) {
    const url = normalizeServer(text);
    if (text.trim() && !url) {
      this.#notice = '伺服器位置的格式不正確';
      this.#show();
      return;
    }
    saveServer(url);
    this.#notice = '';
    this.game.ui.lobby.server.value = serverUrl();
    this.game.account.start(); // 每台伺服器各有自己的玩家資料
    this.#connect(serverUrl());
  }

  setName(text) {
    const name = cleanName(text, '');
    store('localStorage', NAME_KEY, name);
    this.client.name = name;
    if (name) this.client.send({ t: 'name', name });
  }

  leave() {
    this.active = false;
    this.#resumeSearch = false;
    this.#searching = false;
    this.client.close();
    this.#endBattle();
    this.room = null;
    store('sessionStorage', MATCH_KEY, null);
  }

  // —— 大廳與房間 ——
  quick() { this.#sendName(); this.client.send({ t: 'quick' }); }
  cancelQuick() { this.client.send({ t: 'cancel' }); }
  createRoom() { this.#sendName(); this.client.send({ t: 'create' }); }
  joinRoom(code) { this.#sendName(); this.client.send({ t: 'join', code }); }
  leaveRoom() { this.client.send({ t: 'leave' }); }
  setReady(on) { this.client.send({ t: 'ready', on }); }
  pick({ element, weapon, gender }) { this.client.send({ t: 'pick', id: `${element}_${weapon}_${gender}` }); }

  #sendName() {
    this.#notice = '';
    this.setName(this.game.ui.lobby.name.value);
  }

  #setStatus(status, detail) {
    this.#status = status;
    if (status === 'closed') {
      this.#notice = detail ?? '';
      this.#searching = false;
      if (this.active && !this.game.state.is(G.ONLINE)) this.#backToLobby(this.#notice);
    }
    if (status === 'lost') {
      this.#holdCountdown();
      this.#resumeSearch ||= this.#searching;
      this.#searching = false;
    }
    this.#show();
  }

  #show() {
    const failing = this.#status !== 'online' && this.client.failures >= GIVE_UP_AFTER;
    const text = { connecting: '連線中…', lost: '連線中斷，重新連線中…' }[this.#status] ?? '';
    this.game.ui.lobby.update({
      ready: this.#status === 'online', searching: this.#searching,
      status: failing ? '連不上對戰伺服器，會繼續嘗試。閒置中的伺服器喚醒約需一分鐘；一直連不上時請確認網路與伺服器位置。' : text || this.#notice,
    });
    if (this.room && this.#status !== 'online') this.game.ui.select.room.setMessage(text);
  }

  #receive(m) {
    const { game } = this;
    switch (m.t) {
      case 'welcome':
        if (!m.inRoom && this.room) this.#backToLobby('房間已經關閉');
        if (!m.inRoom) store('sessionStorage', MATCH_KEY, null);
        if (!m.inRoom && this.#resumeSearch) this.client.send({ t: 'quick' });
        this.#resumeSearch = false;
        break;
      case 'queue':
        this.#searching = true;
        break;
      case 'left':
        this.#searching = false;
        this.#backToLobby(m.reason ?? '');
        break;
      case 'room':
        this.#enterRoom(m);
        break;
      case 'start':
        this.#start(m);
        break;
      case 'foe':
        this.#foe = { status: m.status, until: performance.now() + m.seconds * 1000 };
        if (m.status !== 'here') this.#holdCountdown();
        break;
      case 'countdown':
        if (this.playback?.tick === 0) this.game.countdown.start(m.seconds, { hold: true });
        break;
      case 'end':
        this.#finish(m);
        break;
      case 'error':
        if (this.room) game.ui.select.room.setMessage(m.message);
        else this.#notice = m.message;
        break;
      default:
    }
    this.#show();
  }

  #enterRoom(room) {
    const { game } = this;
    const joined = !this.room;
    this.#searching = false;
    this.room = room;
    if (!game.state.is(G.CHARACTER_SELECT)) {
      this.#endBattle();
      if (!game.state.is(G.ONLINE)) game.state.change(G.ONLINE);
      game.openSelect('online');
    }
    game.ui.select.room.update(room, (id) => CHARACTER_DATABASE[id]?.name ?? '');
    if ((joined || !room.players[room.you].pick) && game.account.owns(`${game.choice.element}_${game.choice.weapon}_${game.choice.gender}`)) this.pick(game.choice);
  }

  #backToLobby(notice) {
    this.#notice = notice;
    this.room = null;
    const fought = !!this.playback;
    this.#endBattle();
    if (fought) this.game.resetStage();
    store('sessionStorage', MATCH_KEY, null);
    if (this.active && !this.game.state.is(G.ONLINE)) this.game.state.change(G.ONLINE);
  }

  // —— 對戰 ——
  #start(m) {
    const { game } = this;
    // 斷線重連且畫面還在：接著播，缺的部分由伺服器補上
    if (this.#matchId === m.match && this.playback && !this.playback.result) {
      this.#reportLoaded();
      return;
    }
    const mine = m.side === 'player' ? 0 : 1;
    const picks = m.picks.map(parse);
    const same = (key) => picks[0][key] === picks[1][key];
    // 外觀依各自的視角區分，能力與技能完全由角色決定
    const configs = picks.map((pick, i) => createCharacterConfig(i === mine ? pick : { ...pick, rival: true, mirror: same('element'), twin: ['gender', 'element', 'weapon'].every(same) }));
    this.#matchId = m.match;
    this.#foe = { status: 'loading', until: 0 };
    game.startOnline({ playerConfig: configs[0], enemyConfig: configs[1], side: m.side }, { local: m.names[mine], foe: m.names[1 - mine] }, (session) => {
      this.playback = new OnlinePlayback(session.simulation);
      session.lockOn = this.playback.streams.lockOns[mine];
      this.sampler = new InputSampler(game.input, (input) => this.client.sendInput(input));
    });
    store('sessionStorage', MATCH_KEY, '1');
    // 第一次畫出戰場會卡一下；畫過幾幀才回報載入完成，倒數才不會被卡頓吃掉。分頁在背景時沒有下一幀，改由計時器回報
    this.#warmup = WARMUP_FRAMES;
    this.#warmupTimer = setTimeout(() => this.#reportLoaded(), WARMUP_LIMIT);
  }

  #reportLoaded() {
    clearTimeout(this.#warmupTimer);
    this.#warmup = 0;
    this.client.send({ t: 'loaded' });
  }

  /** 倒數中有人斷線：收起數字，等伺服器重新開始數 */
  #holdCountdown() {
    if (this.playback && this.game.countdown.active) this.game.countdown.wait();
  }

  #finish(result) {
    this.game.countdown.cancel();
    store('sessionStorage', MATCH_KEY, null);
    this.room = null;
    if (this.playback) this.playback.finish(result);
    else {
      const why = { left: '對手離開了', disconnect: '斷線太久', abandoned: '雙方都離線' }[result.reason] ?? '對戰已結束';
      this.#notice = `上一場：${{ victory: '勝利', defeat: '落敗', draw: '平手' }[result.outcome]}（${why}）`;
    }
    this.closeMenu();
  }

  #endBattle() {
    clearTimeout(this.#warmupTimer);
    this.#warmup = 0;
    this.playback = null;
    this.sampler = null;
    this.#matchId = null;
    this.menuOpen = false;
    this.game.ui.onlineMenu.root.hidden = true;
  }

  /** 每幀：送出操作並推進重現。@returns {number} 內插係數 */
  advance(dt, delta, cameraYaw) {
    if (this.#warmup > 0 && --this.#warmup === 0) this.#reportLoaded();
    if (!this.playback.result) this.sampler.update(delta, cameraYaw);
    // 對戰中用真實經過的時間：畫面很慢的裝置也要跟得上伺服器；結束後才套用慢動作
    return this.playback.advance(this.playback.isOver ? dt : Math.min(delta, 1));
  }

  /** 狀態列文字；沒有問題時為空字串 */
  get trouble() {
    const { playback } = this;
    if (!playback || playback.result) return '';
    if (this.#status !== 'online') return '連線中斷，重新連線中…';
    if (this.#foe.status === 'loading') return '等待對手載入…';
    if (this.#foe.status === 'lost') return `對手斷線，等待重連 ${Math.max(0, Math.ceil((this.#foe.until - performance.now()) / 1000))} 秒`;
    if (this.game.countdown.active) return ''; // 倒數中本來就還沒有資料
    if (playback.isCatchingUp) return '同步戰鬥中…';
    return playback.starving > UNSTABLE ? '網路不穩' : '';
  }

  openMenu() {
    if (!this.playback || this.playback.result) return;
    this.menuOpen = true;
    this.game.input.setEnabled(false);
    this.game.touch.reset();
    this.game.input.releaseLock();
    this.game.ui.onlineMenu.root.hidden = false;
    this.sampler.release(); // 切到別的分頁時不會再有下一幀，必須現在就告訴伺服器已放開
  }

  closeMenu() {
    if (!this.menuOpen) return;
    this.menuOpen = false;
    this.game.ui.onlineMenu.root.hidden = true;
    this.game.input.setEnabled(this.game.state.is(G.BATTLE));
    this.game.input.requestLock();
  }

  surrender() {
    this.client.send({ t: 'leave' });
    if (this.#status !== 'online') this.#backToLobby('已離開對戰');
  }

  returnToLobby() {
    this.#backToLobby('');
    this.#show();
  }
}
