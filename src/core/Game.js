import { DEFAULT_DIFFICULTY } from '../ai/difficultyProfiles.js';
import { OUTCOME } from '../combat/BattleSimulation.js';
import { DEFAULT_CHOICE, createCharacterConfig, randomChoice } from '../characters/characterFactory.js';
import { AudioManager } from '../audio/AudioManager.js';
import { CameraController } from '../controllers/CameraController.js';
import { OnlineMode } from '../net/OnlineMode.js';
import { InputController } from '../controllers/InputController.js';
import { initPhysics } from '../physics/PhysicsWorld.js';
import { SceneManager } from '../scene/SceneManager.js';
import { RANDOM } from '../ui/CharacterSelect.js';
import { TouchControls } from '../ui/TouchControls.js';
import { UIManager } from '../ui/UIManager.js';
import { BattleSession } from './BattleSession.js';
import { FixedStepAccumulator, GameLoop } from './GameLoop.js';
import { GAME_STATE as G, GameState } from './GameState.js';

const RESULT_DELAY = 2.1; // 分出勝負到結算畫面的時間
const FINISH_SLOWDOWN = { duration: 0.7, scale: 0.35 };
const RESUME_GUARD = 250; // 毫秒；避免同一次 Esc 觸發暫停又立刻繼續
const NO_LOOK = Object.freeze({ x: 0, y: 0 });

/** 組合根：連接各系統並依 GameState 決定每幀要更新什麼。 */
export class Game {
  #pausedAt = 0;
  #finishTimer = 0;
  #menuTime = 0;
  #names = null; // 真人對戰的雙方名稱

  constructor({ canvas, ui }) {
    this.state = new GameState();
    this.difficulty = DEFAULT_DIFFICULTY;
    this.choice = { ...DEFAULT_CHOICE };
    this.rival = { ...DEFAULT_CHOICE };
    this.scene = new SceneManager(canvas);
    this.camera = new CameraController(this.scene.camera);
    this.input = new InputController(canvas, { onPause: (o) => this.#onPauseRequest(o) });
    this.touch = new TouchControls(this.input, canvas);
    this.audio = new AudioManager();
    this.accumulator = new FixedStepAccumulator();
    this.loop = new GameLoop((delta) => this.#frame(delta));
    this.ui = new UIManager(ui, {
      onSelect: () => this.openSelect(),
      onOnline: () => this.online.enter(),
      onQuick: () => this.online.quick(),
      onCancelQuick: () => this.online.cancelQuick(),
      onCreateRoom: () => this.online.createRoom(),
      onJoinRoom: (code) => this.online.joinRoom(code),
      onLeaveOnline: () => this.quitToMenu(),
      onName: (name) => this.online.setName(name),
      onServer: (text) => this.online.setServer(text),
      onReady: (on) => {
        if (on) this.goLandscape(); // 開戰不在點擊當下，趁按下準備時要求全螢幕
        this.online.setReady(on);
      },
      onLeaveRoom: () => this.online.leaveRoom(),
      onCloseMenu: () => this.online.closeMenu(),
      onSurrender: () => this.online.surrender(),
      onLobby: () => this.online.returnToLobby(),
      onBack: () => this.quitToMenu(),
      onChoice: (choice) => this.#changeChoice(choice),
      onStart: ({ rival }) => {
        this.#drawRival(rival);
        this.startBattle();
      },
      onRestart: () => this.startBattle(),
      onResume: () => this.resume(),
      onDifficulty: (id) => (this.difficulty = id),
      onQuit: () => this.quitToMenu(),
      volume: this.audio.volume,
      onVolume: (value) => {
        this.audio.setVolume(value);
        this.audio.play('ui_click');
      },
      onSensitivity: (value) => (this.input.sensitivity = value),
      onMenu: () => this.#onPauseRequest(),
    }, this.touch);
    this.#watchInputMethod(ui);
    this.online = new OnlineMode(this);
    // 所有按鈕共用點擊音；同時藉由使用者手勢解鎖音效
    ui.addEventListener('click', (e) => {
      if (!e.target.closest('button, label')) return;
      this.audio.unlock();
      this.audio.play('ui_click');
    }, { capture: true });
    this.state.onChange((next) => {
      this.input.setEnabled(next === G.BATTLE);
      if (next !== G.BATTLE) this.touch.reset();
      if (next !== G.BATTLE && next !== G.LOADING) this.input.releaseLock();
      this.ui.show(next);
    });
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

  /** 手機進入戰鬥時盡量全螢幕並鎖定橫向；瀏覽器不支援（例如 iPhone）就維持原樣 */
  async goLandscape() {
    if (!this.input.touch) return;
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await window.screen.orientation.lock('landscape');
    } catch {
      // 不支援時由「請轉橫向」提示處理
    }
  }

  async init() {
    await initPhysics();
    this.#createSession();
    this.ui.show(G.MENU);
    this.loop.start();
    this.online.resumeIfNeeded();
  }

  #soloFighters() {
    return {
      playerConfig: createCharacterConfig(this.choice),
      enemyConfig: createCharacterConfig({ ...this.rival, rival: true, mirror: this.rival.element === this.choice.element, twin: ['gender', 'element', 'weapon'].every((k) => this.rival[k] === this.choice[k]) }),
    };
  }

  #createSession(fighters = this.#soloFighters()) {
    this.session?.dispose();
    this.session = new BattleSession({ scene: this.scene.scene, input: this.input, camera: this.camera, difficulty: this.difficulty, ...fighters });
    this.accumulator.reset();
    this.#finishTimer = 0;
  }

  /** @param {'solo'|'online'} [mode] */
  openSelect(mode = 'solo') {
    if (!this.state.change(G.CHARACTER_SELECT)) return;
    this.ui.select.setMode(mode);
    this.#createSession();
    this.ui.select.setCharacter(this.session.local.config);
  }

  #changeChoice(choice) {
    this.choice = choice;
    if (this.online.room) this.online.pick(choice);
    this.#createSession();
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
    return this.state.is(G.MENU) || this.state.is(G.CHARACTER_SELECT) || this.state.is(G.ONLINE);
  }

  startBattle() {
    if (!this.state.change(G.LOADING)) return;
    this.input.requestLock(); // 必須在按鈕點擊的手勢內呼叫
    this.goLandscape();
    this.#createSession();
    this.session.start();
    this.#enterBattle();
  }

  /** 真人對戰：雙方角色由伺服器告知，操作與推進交給 OnlineMode */
  startOnline(fighters, names, prepare) {
    if (!this.state.change(G.LOADING)) return;
    this.input.requestLock();
    this.#createSession(fighters);
    prepare(this.session);
    this.#enterBattle(names);
  }

  #enterBattle(names = null) {
    this.#names = names;
    const { simulation, local, foe } = this.session;
    simulation.events.on('hit', ({ target, attack }) => {
      const heavy = attack.slot === 'ultimate' ? 2.5 : attack.reaction === 'knockback' ? 2 : 1;
      this.camera.shake((target === local ? 0.09 : 0.05) * heavy);
    });
    // 自己的大招：起手時稍微拉近，施放瞬間拉遠
    simulation.events.on('skillStarted', ({ character, skill }) => character === local && skill.slot === 'ultimate' && this.camera.punch(7, 5));
    simulation.events.on('skillReleased', ({ character, skill }) => character === local && skill.slot === 'ultimate' && this.camera.punch(-6, 24));
    this.ui.hud.bind(this.session, names);
    this.audio.bind(simulation);
    this.camera.snap(local.position, foe.position);
    this.scene.prepare();
    this.state.change(G.BATTLE);
    this.ui.hud.announce('開戰');
    this.audio.play('battle_start');
  }

  /** 離開真人對戰後，大廳背景換回自己的角色，不留著剛結束的戰場 */
  resetStage() {
    this.#createSession();
  }

  resume() {
    if (this.state.change(G.BATTLE)) this.input.requestLock();
  }

  quitToMenu() {
    if (!this.state.change(G.MENU)) return;
    if (this.online.active) this.online.leave();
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
      const alpha = this.online.playback
        ? this.online.advance(dt, delta, this.camera.yaw)
        : this.accumulator.advance(dt, (step) => session.simulation.step(step));
      session.updateViews(dt, alpha);
      this.#updateCamera(dt);
      session.vfx.update(dt, this.scene.camera, this.scene.renderer);
      this.scene.arena.update(dt);
      this.scene.arena.trackCharacters(session.views[0].position, session.views[1].position);
      this.#checkFinish(dt);
    }
    if (state.is(G.BATTLE)) {
      if (this.online.playback) {
        this.ui.hud.connection = this.online.trouble;
        this.ui.hud.latency = this.online.client.latency;
      }
      this.scene.camera.updateMatrixWorld(); // HUD 投影需使用本幀的鏡頭，否則準星會慢一幀
      this.ui.hud.update(dt, { ...session, camera: this.scene.camera });
    }
    this.scene.render(delta, session.views[0].position);
  }

  #timeScale() {
    const finishing = (this.online.playback ? this.online.playback.isOver : this.session.simulation.outcome) && this.#finishTimer < FINISH_SLOWDOWN.duration;
    return finishing && !this.#isShowcase ? FINISH_SLOWDOWN.scale : 1;
  }

  #updateCamera(dt) {
    if (this.session.local.attack?.def.slot !== 'ultimate') this.camera.punch(0); // 大招被中斷或已結束時回到原本的視角
    const [player] = this.session.views;
    if (this.#isShowcase) {
      this.#updateMenuCamera(dt, player.position);
      return;
    }
    const target = this.session.lockOn.target;
    this.camera.update(dt, {
      player: player.position,
      target: target && this.session.views[1].position,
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
    const shift = !wide ? 0 : this.state.is(G.CHARACTER_SELECT) ? -0.3 : -0.85;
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
