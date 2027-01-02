import { COMBAT_STATE } from '../combat/CombatState.js';
import { DEFAULT_DIFFICULTY } from '../ai/difficultyProfiles.js';
import { OUTCOME } from '../combat/BattleSimulation.js';
import { DEFAULT_CHOICE, createCharacterConfig, randomChoice } from '../characters/characterFactory.js';
import { AudioManager } from '../audio/AudioManager.js';
import { MusicPlayer, musicFor } from '../audio/MusicPlayer.js';
import { CameraController } from '../controllers/CameraController.js';
import { AccountClient } from '../net/AccountClient.js';
import { OnlineMode } from '../net/OnlineMode.js';
import { bossProfile } from '../pve/bossProfiles.js';
import { TrialMode } from '../pve/TrialMode.js';
import { parseId } from '../pve/stages.js';
import { InputController } from '../controllers/InputController.js';
import { initPhysics } from '../physics/PhysicsWorld.js';
import { DEFAULT_QUALITY, isQuality } from '../scene/ResolutionScaler.js';
import { Backdrop } from '../scene/Backdrop.js';
import { SceneManager } from '../scene/SceneManager.js';
import { RANDOM } from '../ui/CharacterSelect.js';
import { progressOf } from '../ui/CollectionScreen.js';
import { TouchControls } from '../ui/TouchControls.js';
import { UIManager } from '../ui/UIManager.js';
import { BattleSession } from './BattleSession.js';
import { BATTLE_COUNTDOWN, Countdown } from './Countdown.js';
import { Fullscreen } from './Fullscreen.js';
import { FixedStepAccumulator, GameLoop } from './GameLoop.js';
import { GAME_STATE as G, GameState } from './GameState.js';

const RESULT_DELAY = 2.1; // 分出勝負到結算畫面的時間
const FINISH_SLOWDOWN = { duration: 0.7, scale: 0.35 };
const RESUME_GUARD = 250; // 毫秒；避免同一次 Esc 觸發暫停又立刻繼續
const SENSITIVITY_KEY = 'arena-combat.sensitivity';
const QUALITY_KEY = 'arena-combat.quality'; // 每個裝置的效能不同，所以只存在裝置上，不跟著帳號
const ENTRANCE = Object.freeze({ delay: 0.9, slot: 'skill1' }); // 解鎖演出：站定後施放自己的第一技能
const toId = ({ element, weapon, gender }) => `${element}_${weapon}_${gender}`;
const DODGE_KICK = 5; // 閃避時視野張開的角度
const NO_LOOK = Object.freeze({ x: 0, y: 0 });

/** 組合根：連接各系統並依 GameState 決定每幀要更新什麼。 */
export class Game {
  #pausedAt = 0;
  #finishTimer = 0;
  #menuTime = 0;
  #names = null; // 真人對戰的雙方名稱
  #entrance = 0;
  #usable = { ...DEFAULT_CHOICE }; // 最近一次選到的可用角色；看過未解鎖的角色後離開時退回這名
  #settingsLoaded = '';

  constructor({ canvas, ui }) {
    this.state = new GameState();
    this.difficulty = DEFAULT_DIFFICULTY;
    this.choice = { ...DEFAULT_CHOICE };
    this.rival = { ...DEFAULT_CHOICE };
    this.scene = new SceneManager(canvas);
    this.backdrop = new Backdrop(this.scene);
    this.fullscreen = new Fullscreen();
    this.camera = new CameraController(this.scene.camera);
    this.input = new InputController(canvas, { onPause: (o) => this.#onPauseRequest(o) });
    this.touch = new TouchControls(this.input, canvas);
    this.audio = new AudioManager();
    this.music = new MusicPlayer(this.audio);
    this.accumulator = new FixedStepAccumulator();
    this.loop = new GameLoop((delta) => this.#frame(delta));
    this.account = new AccountClient();
    this.trials = new TrialMode(this);
    this.input.sensitivity = this.#loadSensitivity();
    this.ui = new UIManager(ui, {
      fullscreen: this.fullscreen,
      onQuality: (id) => this.#setQuality(id),
      onSelect: () => this.openSelect(),
      onTrials: () => this.openTrials(),
      onBoss: (id) => this.#selectBoss(id),
      onDifficulty: (id) => this.#setDifficulty(id),
      onChallenge: () => this.startTrial(),
      onChangeCharacter: () => this.openSelect('trial'),
      onTrialCharacter: () => this.openTrials(this.trials.selection.stageId),
      onRetryConnection: () => this.account.retry(),
      onUnlockDone: () => this.#endUnlock(),
      onCollection: () => this.openCollection(),
      onInspect: (id) => this.#inspect(id),
      onUse: (id) => { this.#useCharacter(parseId(id)); this.#updateScreens(); },
      onGoToBoss: (id) => this.openTrials(id),
      onProfile: () => this.state.change(G.PROFILE) && this.ui.profile.open(),
      onSettings: () => this.state.change(G.SETTINGS),
      onRename: (name) => this.account.save({ name }),
      onCreateRecovery: () => this.#accountTask(async () => this.ui.profile.showCode(await this.account.createRecovery())),
      onRecover: (code) => this.#accountTask(async () => { await this.account.recover(code); this.ui.profile.open(); this.ui.profile.setMessage('已找回進度。'); }),
      onLogout: () => this.#accountTask(async () => { await this.account.logout(); this.ui.profile.open(); this.ui.profile.setMessage('已登出，現在是新的訪客。'); }),
      onOnline: () => this.online.enter(),
      onRooms: () => this.online.enter('rooms'),
      onQuick: () => this.online.quick(),
      onCancelQuick: () => this.online.cancelQuick(),
      onCreateRoom: () => this.online.createRoom(),
      onJoinRoom: (code) => this.online.joinRoom(code),
      onLeaveOnline: () => this.quitToMenu(),
      onName: (name) => this.online.setName(name),
      onServer: (text) => this.online.setServer(text),
      onReady: (on) => {
        this.online.setReady(on);
      },
      onLeaveRoom: () => this.online.leaveRoom(),
      onCloseMenu: () => this.online.closeMenu(),
      onSurrender: () => this.online.surrender(),
      onLobby: () => this.online.returnToLobby(),
      onBack: () => (this.ui.select.mode === 'trial' ? this.openTrials(this.trials.selection.stageId) : this.quitToMenu()),
      onChoice: (choice) => this.#changeChoice(choice),
      onStart: ({ rival }) => {
        this.#drawRival(rival);
        this.startBattle();
      },
      onRestart: () => (this.trials.current ? this.startTrial() : this.startBattle()),
      onResume: () => this.resume(),
      onQuit: () => this.quitToMenu(),
      onVolume: (volume) => {
        this.audio.setVolume(volume);
        this.audio.play('ui_click');
        this.#saveSettings({ volume });
      },
      onMusicVolume: (volume) => {
        this.music.setVolume(volume);
        this.ui.syncSettings(this.#settings);
      },
      onMusic: (on) => {
        this.music.setOn(on);
        this.ui.syncSettings(this.#settings);
      },
      onSensitivity: (sensitivity) => {
        this.input.sensitivity = sensitivity;
        this.#saveSettings({ sensitivity });
      },
      onMenu: () => this.#onPauseRequest(),
    }, this.touch);
    this.#watchInputMethod(ui);
    this.countdown = new Countdown({
      onCount: (n) => {
        this.ui.hud.showCount(n);
        if (n > 0) this.audio.play('count_tick');
      },
      onGo: () => {
        this.ui.hud.announce('開戰');
        this.audio.play('battle_start');
      },
    });
    this.online = new OnlineMode(this);
    // 所有按鈕共用點擊音；同時藉由使用者手勢解鎖音效
    ui.addEventListener('click', (e) => {
      const pressed = e.target.closest('button, label');
      if (!pressed) return;
      this.audio.unlock();
      this.music.start();
      this.audio.play(pressed.matches('.primary') ? 'ui_confirm' : /^(返回|離開|取消)/.test(pressed.textContent) ? 'ui_back' : 'ui_click');
      if (this.input.touch && !e.target.closest('.fullscreen-toggle')) this.fullscreen.enterAutomatically();
    }, { capture: true });
    this.account.onChange(() => this.#onAccount());
    this.ui.syncSettings(this.#settings);
    this.#setQuality(this.#loadQuality());
    this.state.onChange((next, previous) => {
      if (previous === G.CHARACTER_SELECT) this.choice = { ...this.#usable };
      this.input.setEnabled(next === G.BATTLE);
      if (next !== G.BATTLE) this.touch.reset();
      if (next !== G.BATTLE && next !== G.PAUSED) this.countdown.cancel();
      if (next !== G.BATTLE && next !== G.LOADING) this.input.releaseLock();
      this.ui.show(next);
      this.music.cue(...musicFor(next));
    });
    this.music.cue('menu'); // 還沒有點擊時只記住，第一次點擊後才開始
    setInterval(() => this.music.update(), 1000);
    document.addEventListener('visibilitychange', () => this.audio.setHidden(document.hidden));
  }

  /** 最近用手指就切到觸控版面，用滑鼠或鍵盤就切回來；同一台裝置可隨時互換 */
  #watchInputMethod(ui) {
    const use = (touch) => {
      if (touch === this.input.touch && ui.dataset.input) return;
      this.input.touch = touch;
      ui.dataset.input = touch ? 'touch' : 'mouse';
      if (touch) this.input.releaseLock();
      else this.touch.reset();
    };
    use(window.matchMedia('(pointer: coarse)').matches);
    window.addEventListener('pointerdown', (e) => use(e.pointerType !== 'mouse'), { capture: true });
    window.addEventListener('keydown', (e) => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyQ', 'KeyE'].includes(e.code) && e.target.tagName !== 'INPUT' && use(false), { capture: true });
    // 手機直拿時會蓋上「請轉橫向」，單人對戰同時暫停
    window.matchMedia('(orientation: portrait)').addEventListener('change', (e) => e.matches && this.input.touch && this.#onPauseRequest());
  }

  async init() {
    await initPhysics();
    this.#createSession();
    this.ui.show(G.MENU);
    this.loop.start();
    this.account.start();
    this.online.resumeIfNeeded();
  }

  #soloFighters() {
    return {
      playerConfig: createCharacterConfig(this.choice),
      enemyConfig: createCharacterConfig({ ...this.rival, rival: true, mirror: this.rival.element === this.choice.element, twin: ['gender', 'element', 'weapon'].every((k) => this.rival[k] === this.choice[k]) }),
    };
  }

  #createSession(fighters = this.#soloFighters(), region = this.backdrop.region) {
    this.session?.dispose();
    this.trials.end();
    this.scene.setRegion(region);
    this.session = new BattleSession({ scene: this.scene.scene, input: this.input, camera: this.camera, difficulty: this.difficulty, ...fighters });
    this.accumulator.reset();
    this.#finishTimer = 0;
  }

  // —— 玩家資料與設定 ——
  get #settings() {
    return { volume: this.audio.volume, music: this.music.audible ? this.music.volume : 0, sensitivity: this.input.sensitivity };
  }

  #setQuality(id) {
    if (id !== this.scene.quality) {
      this.scene.setQuality(id);
      try { localStorage.setItem(QUALITY_KEY, id); } catch { /* 只在這次有效 */ }
    }
    this.ui.syncQuality(id);
  }

  #loadQuality() {
    try {
      const id = localStorage.getItem(QUALITY_KEY);
      return isQuality(id) ? id : DEFAULT_QUALITY;
    } catch {
      return DEFAULT_QUALITY;
    }
  }

  #loadSensitivity() {
    try {
      const value = Number(localStorage.getItem(SENSITIVITY_KEY) ?? 1);
      return value >= 0.3 && value <= 2.5 ? value : 1;
    } catch {
      return 1;
    }
  }

  #saveSettings(change) {
    if (change.sensitivity) try { localStorage.setItem(SENSITIVITY_KEY, String(change.sensitivity)); } catch { /* 只在這次有效 */ }
    this.account.save({ settings: change });
    this.ui.syncSettings(this.#settings);
  }

  #onAccount() {
    const { status, profile } = this.account;
    // 每位玩家只在第一次收到資料時套用，之後以這個裝置上的操作為準
    if (status === 'ready' && this.#settingsLoaded !== profile.id) {
      this.#settingsLoaded = profile.id;
      const { volume, sensitivity } = profile.settings;
      if (volume !== undefined) this.audio.setVolume(volume);
      if (sensitivity !== undefined) this.input.sensitivity = sensitivity;
      this.ui.syncSettings(this.#settings);
      if (profile.selectedCharacter && this.account.owns(profile.selectedCharacter)) this.#restoreCharacter(parseId(profile.selectedCharacter));
    }
    if (!this.account.owns(toId(this.#usable))) this.#restoreCharacter({ ...DEFAULT_CHOICE });
    this.#updateScreens();
  }

  /** 換成存檔裡的出戰角色；正在選角或戰鬥時不打斷 */
  #restoreCharacter(choice) {
    this.#usable = { ...choice };
    if (this.state.is(G.CHARACTER_SELECT)) return;
    this.choice = { ...choice };
    if (this.state.is(G.MENU) || this.state.is(G.PROFILE)) this.#createSession();
  }

  #useCharacter(choice) {
    this.#usable = { ...choice };
    this.choice = { ...choice };
    this.account.save({ selectedCharacter: toId(choice) });
  }

  async #accountTask(work) {
    this.ui.profile.setMessage('處理中…');
    try {
      await work();
    } catch (error) {
      this.ui.profile.setMessage(error.message);
    }
  }

  #updateScreens() {
    const { account, trials } = this;
    this.ui.updateAccount(account);
    if (this.state.is(G.TRIALS)) this.ui.trials.update({ account, character: toId(this.choice), message: this.trialMessage, ...trials.selection });
    if (this.state.is(G.COLLECTION)) this.ui.collection.update({ account, character: this.inspected, using: toId(this.choice) });
  }

  /** 中間的 3D 角色：一次只有一名，切換時釋放上一名 */
  #showcase(id) {
    if (this.session.local.config.id !== id) this.#createSession({ playerConfig: createCharacterConfig(parseId(id)), enemyConfig: createCharacterConfig({ ...this.choice, rival: true }) });
    else return;
    this.session.introduce();
  }

  // —— 試煉與收藏 ——
  /** @param {string} [stageId] 直接打開這名 Boss */
  openTrials(stageId) {
    if (!this.state.change(G.TRIALS)) return;
    this.trialMessage = '';
    if (this.session.simulation.controllers.length) this.#createSession();
    this.#updateScreens();
    if (stageId) this.ui.trials.openRegion(parseId(stageId).element, stageId);
    else if (this.trials.selection.stageId) this.ui.trials.openRegion(parseId(this.trials.selection.stageId).element, this.trials.selection.stageId);
    else this.ui.trials.openMap();
  }

  #selectBoss(stageId) {
    this.trials.selection.stageId = stageId;
    this.trialMessage = '';
    this.#showcase(stageId);
    this.#updateScreens();
  }

  #setDifficulty(id) {
    if (this.state.is(G.TRIALS)) {
      this.trials.selection.difficulty = id;
      this.#updateScreens();
    } else this.difficulty = id;
  }

  openCollection() {
    if (!this.state.change(G.COLLECTION)) return;
    const mine = toId(this.choice);
    this.ui.collection.open(this.choice.element, mine);
  }

  #inspect(id) {
    this.inspected = id;
    this.#showcase(id);
    this.#updateScreens();
  }

  /** 向伺服器開始一場挑戰；拿到亂數種子後才進入戰鬥 */
  async startTrial() {
    if (!this.state.change(G.LOADING)) return;
    this.input.requestLock(); // 必須在按鈕點擊的手勢內呼叫
    const { selection } = this.trials;
    try {
      const { fighters, begin } = await this.trials.prepare(toId(this.choice));
      if (!this.state.is(G.LOADING)) return;
      this.#createSession({ ...fighters, difficulty: bossProfile(selection.stageId, selection.difficulty) }, parseId(selection.stageId).element);
      begin(this.session);
      this.#enterBattle();
      this.ui.hud.showBriefing(this.trials.current.briefing);
    } catch (error) {
      if (!this.state.change(G.TRIALS)) throw error;
      this.trialMessage = error.message;
      this.#createSession();
      this.ui.trials.openRegion(parseId(selection.stageId).element, selection.stageId);
      this.trialMessage = error.message;
      this.#updateScreens();
      if (error.code === undefined) console.error(error);
    }
  }

  /** 伺服器的裁定到了，可能在結算畫面之前或之後 */
  onTrialVerdict(attempt) {
    if (this.state.is(G.VICTORY) || this.state.is(G.DEFEAT)) {
      this.ui.result.updateVerdict(attempt);
      if (attempt.verdict?.unlocked) this.#playUnlock();
    }
  }

  #playUnlock() {
    const { stageId } = this.trials.current.options;
    const { current } = this.trials;
    if (!this.state.change(G.UNLOCK)) return;
    this.trials.current = null; // 建立展示場景時不可關閉這一場
    this.#createSession({ playerConfig: createCharacterConfig(parseId(stageId)), enemyConfig: createCharacterConfig({ ...this.choice, rival: true }) }, null);
    this.trials.current = current;
    this.scene.prepare();
    this.#entrance = ENTRANCE.delay;
    this.ui.unlock.show(stageId, progressOf(this.account));
    this.audio.bind(this.session.simulation);
    this.audio.play('battle_start');
  }

  #endUnlock() {
    this.state.change(G.VICTORY);
  }

  /** @param {'solo'|'online'|'trial'} [mode] */
  openSelect(mode = 'solo') {
    if (!this.state.change(G.CHARACTER_SELECT)) return;
    this.ui.select.setMode(mode);
    this.ui.select.setAccess(this.account);
    this.#createSession();
    this.ui.select.setCharacter(this.session.local.config);
  }

  #changeChoice(choice) {
    this.choice = choice;
    if (this.account.owns(toId(choice))) {
      this.#useCharacter(choice);
      if (this.online.room) this.online.pick(choice);
    }
    this.#createSession();
    this.session.introduce();
    this.ui.select.setCharacter(this.session.local.config);
  }

  /** 開戰時才抽選隨機項目；再戰一場會保留同一個對手 */
  #drawRival({ element, weapon }) {
    const drawn = randomChoice();
    this.rival = {
      gender: drawn.gender,
      element: element === RANDOM ? drawn.element : element,
      weapon: weapon === RANDOM ? drawn.weapon : weapon,
    };
  }

  /** 主選單與角色選擇共用的展示鏡頭 */
  get #isShowcase() {
    const afterUnlock = this.state.is(G.VICTORY) && this.session.simulation.controllers.length === 0; // 看完解鎖演出回到結算
    return afterUnlock || [G.MENU, G.CHARACTER_SELECT, G.ONLINE, G.TRIALS, G.COLLECTION, G.PROFILE, G.SETTINGS, G.UNLOCK].some((s) => this.state.is(s));
  }

  startBattle() {
    if (!this.state.change(G.LOADING)) return;
    this.input.requestLock(); // 必須在按鈕點擊的手勢內呼叫
    this.#createSession(this.#soloFighters(), null); // AI 練習在雲上神殿
    this.session.start();
    this.#enterBattle();
  }

  /** 真人對戰：雙方角色由伺服器告知，操作與推進交給 OnlineMode */
  startOnline(fighters, names, prepare) {
    if (!this.state.change(G.LOADING)) return;
    this.input.requestLock();
    this.#createSession(fighters, 'duel');
    prepare(this.session);
    this.#enterBattle(names);
  }

  #enterBattle(names = null) {
    this.#names = names;
    this.ui.pause.setTrial(!!this.trials.current);
    const { simulation, local, foe } = this.session;
    simulation.events.on('hit', ({ target, attack }) => {
      const heavy = attack.slot === 'ultimate' ? 2.5 : attack.reaction === 'knockback' ? 2 : 1;
      this.camera.shake((target === local ? 0.09 : 0.05) * heavy);
    });
    // 自己的大招：起手時稍微拉近，施放瞬間拉遠
    simulation.events.on('skillStarted', ({ character, skill }) => character === local && skill.slot === 'ultimate' && this.camera.punch(7, 5));
    simulation.events.on('skillReleased', ({ character, skill }) => character === local && skill.slot === 'ultimate' && this.camera.punch(-6, 24));
    simulation.events.on('dodged', ({ character }) => character === local && this.scene.look && this.camera.punch(-DODGE_KICK, 15)); // 新畫面試用：閃避時視野瞬間張開，再收回來
    this.ui.hud.bind(this.session, names);
    this.audio.bind(simulation);
    this.camera.snap(local.position, foe.position);
    this.scene.prepare();
    this.state.change(G.BATTLE);
    if (this.online.playback) this.countdown.wait(); // 雙方都載入後，由伺服器通知開始數
    else this.countdown.start(BATTLE_COUNTDOWN);
  }

  /** 離開真人對戰後，大廳背景換回自己的角色，不留著剛結束的戰場 */
  resetStage() {
    this.#createSession();
  }

  resume() {
    if (this.state.change(G.BATTLE)) this.input.requestLock();
  }

  quitToMenu() {
    const fought = this.session.simulation.controllers.length > 0 || this.online.playback;
    if (!this.state.change(G.MENU)) return;
    if (this.online.active) this.online.leave();
    if (fought) this.backdrop.advance();
    this.#createSession();
  }

  #onPauseRequest({ toggle = false } = {}) {
    const now = performance.now();
    if (this.state.is(G.BATTLE) && this.online.playback) {
      // 真人對戰不能暫停，只開選單
      if (!this.online.menuOpen) {
        this.online.openMenu();
        this.#pausedAt = now;
      } else if (toggle && now - this.#pausedAt > RESUME_GUARD) this.online.closeMenu();
    } else if (this.state.is(G.BATTLE)) {
      this.state.change(G.PAUSED);
      this.#pausedAt = now;
    } else if (toggle && this.state.is(G.PAUSED) && now - this.#pausedAt > RESUME_GUARD) this.resume();
  }

  #frame(delta) {
    const { session, state } = this;
    const paused = state.is(G.PAUSED);
    const dt = paused ? 0 : Math.min(delta, 0.1) * this.#timeScale(delta);

    if (!paused) {
      if (this.countdown.active) {
        this.input.dropPresses(); // 倒數時按的攻擊不算，也不會留到開戰後才出手；按住的方向鍵照常有效
        this.countdown.update(delta);
      }
      const alpha = this.online.playback
        ? this.online.advance(dt, delta, this.camera.yaw)
        : this.countdown.active
        ? 1
        : this.accumulator.advance(dt, (step) => (this.trials.current?.simulation === session.simulation ? this.trials.current.step(this.input, this.camera.yaw) : session.simulation.step(step)));
      this.#playEntrance(dt);
      session.updateViews(dt, alpha);
      this.#updateCamera(dt);
      session.vfx.update(dt, this.scene.camera, this.scene.renderer);
      this.scene.arena.update(dt);
      this.scene.arena.trackCharacters(session.views[0].position, session.views[1].position);
      this.#checkFinish(dt);
    }
    if (state.is(G.BATTLE)) {
      if (this.online.playback) {
        if (this.online.playback.tick > 0) this.countdown.finish();
        this.ui.hud.connection = this.online.trouble;
        this.ui.hud.latency = this.online.client.latency;
      }
      this.scene.camera.updateMatrixWorld(); // HUD 投影需使用本幀的鏡頭，否則準星會慢一幀
      this.ui.hud.preparing = this.countdown.active;
      this.ui.hud.update(dt, { ...session, camera: this.scene.camera });
    }
    this.backdrop.update(delta, state.is(G.MENU));
    this.scene.render(delta, session.views[0].position);
    this.backdrop.afterRender();
  }

  #playEntrance(dt) {
    if (this.#entrance <= 0) return;
    const { local } = this.session;
    this.#entrance -= dt;
    if (this.#entrance > 0 || !this.state.is(G.UNLOCK)) return;
    local.command[ENTRANCE.slot] = true;
    this.session.simulation.step(this.accumulator.step);
    local.command[ENTRANCE.slot] = false;
  }

  #timeScale() {
    const finishing = (this.online.playback ? this.online.playback.isOver : this.session.simulation.outcome) && this.#finishTimer < FINISH_SLOWDOWN.duration;
    return finishing && !this.#isShowcase ? FINISH_SLOWDOWN.scale : 1;
  }

  #updateCamera(dt) {
    const dodging = this.scene.look && this.session.local.state.is(COMBAT_STATE.DODGING);
    if (this.session.local.attack?.def.slot !== 'ultimate' && !dodging) this.camera.punch(0); // 大招被中斷或已結束時回到原本的視角
    const [player] = this.session.views;
    if (this.#isShowcase) {
      this.#updateMenuCamera(dt, player.position);
      return;
    }
    const target = this.session.lockOn.target;
    const rushing = ({ attack }) => !!attack?.def.rush && attack.releases > 0;
    const { local, foe } = this.session;
    this.camera.update(dt, {
      player: rushing(local) ? this.session.viewOf(foe).position : player.position, // 自己繞著對手連續瞬身時，鏡頭停在對手身上
      steady: rushing(local) || rushing(foe),
      target: this.session.viewOf(target)?.position,
      look: this.state.is(G.BATTLE) ? this.input.takeLook() : NO_LOOK,
    });
  }

  /** 主選單：以玩家角色為主體的緩慢環繞鏡頭 */
  #updateMenuCamera(dt, focus) {
    this.#menuTime += dt;
    const { camera } = this.scene;
    const angle = 0.42 + Math.sin(this.#menuTime * 0.25) * 0.22;
    const wide = camera.aspect > 1.1;
    camera.position.set(focus.x + Math.sin(angle) * 3.3, 1.25, focus.z + Math.cos(angle) * 3.3);
    // 寬螢幕時讓角色偏右，避開左側選單
    const shift = !wide || this.state.is(G.UNLOCK) ? 0 : [G.CHARACTER_SELECT, G.TRIALS, G.COLLECTION].some((s) => this.state.is(s)) ? -0.3 : -0.85;
    camera.lookAt(focus.x + Math.cos(angle) * shift, 0.98, focus.z - Math.sin(angle) * shift);
  }

  #checkFinish(dt) {
    if (this.online.playback) {
      this.#checkOnlineFinish(dt);
      return;
    }
    const { outcome } = this.session.simulation;
    if (!outcome || !this.state.is(G.BATTLE)) return;
    this.#finishTimer += dt;
    if (this.#finishTimer < RESULT_DELAY) return;
    const { simulation: { elapsed, report }, local: player, foe: enemy } = this.session;
    const victory = outcome === OUTCOME.VICTORY;
    const attempt = this.trials.current;
    if (attempt) {
      this.ui.result.showTrial({ victory, player: player.config, enemy: enemy.config, steps: attempt.recorder.steps, report, difficulty: this.session.difficulty, attempt });
      if (this.state.change(victory ? G.VICTORY : G.DEFEAT) && attempt.verdict?.unlocked) this.#playUnlock();
      return;
    }
    this.ui.result.show({ victory, player: player.config, enemy: enemy.config, elapsed, report, difficulty: this.session.difficulty });
    this.state.change(victory ? G.VICTORY : G.DEFEAT);
  }

  /** 勝負以伺服器的裁定為準，不看本機模擬 */
  #checkOnlineFinish(dt) {
    const { isOver, result } = this.online.playback;
    if (!isOver || !this.state.is(G.BATTLE)) return;
    this.#finishTimer += dt;
    if (this.#finishTimer < (result.reason === 'ko' ? RESULT_DELAY : 0.4)) return;
    const { simulation: { elapsed, report }, local, foe } = this.session;
    this.ui.result.showOnline({ ...result, names: this.#names, player: local.config, enemy: foe.config, elapsed, report });
    this.state.change({ victory: G.VICTORY, defeat: G.DEFEAT, draw: G.DRAW }[result.outcome]);
  }
}
