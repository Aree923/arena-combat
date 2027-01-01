import { getSound } from './soundDefinitions.js';
import { playRecipe } from './synth.js';

const STORAGE_KEY = 'arena-combat.volume';
const MIN_GAP = 0.035; // 同一音效的最短間隔，避免多段命中疊成爆音
const RANGED_SHOT = Object.freeze({ bow: 'shot_bow', pistol: 'shot_pistol' });

/** 音效播放與戰鬥事件對應。瀏覽器要求在使用者手勢後才能發聲，因此延後建立 AudioContext。 */
export class AudioManager {
  #context = null;
  #master = null;
  #last = new Map();

  constructor() {
    this.volume = this.#load();
  }

  #load() {
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY) ?? 0.6);
      return Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : 0.6;
    } catch {
      return 0.6; // 儲存空間不可用時使用預設音量
    }
  }

  /** 必須在點擊或按鍵的處理中呼叫 */
  unlock() {
    if (!this.#context) {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      this.#context = new Context();
      const limiter = this.#context.createDynamicsCompressor();
      this.#master = this.#context.createGain();
      this.#master.gain.value = this.volume;
      this.#master.connect(limiter).connect(this.#context.destination);
    }
    if (this.#context.state === 'suspended') this.#context.resume().catch(() => {});
  }

  /** 音樂與音效共用；第一次點擊前為 null */
  get context() {
    return this.#context;
  }

  /** 切到背景分頁時全部停住，回來從原處繼續 */
  setHidden(hidden) {
    if (this.#context) (hidden ? this.#context.suspend() : this.#context.resume()).catch(() => {});
  }

  setVolume(value) {
    this.volume = value;
    if (this.#master) this.#master.gain.value = value;
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // 無法儲存時，音量只在本次有效
    }
  }

  play(name, options) {
    const recipe = getSound(name);
    if (!this.#context || this.volume === 0) return;
    const now = this.#context.currentTime;
    if (now - (this.#last.get(name) ?? -1) < MIN_GAP) return;
    this.#last.set(name, now);
    playRecipe(this.#context, this.#master, recipe, options);
  }

  /** 訂閱一場戰鬥的事件；事件匯流排隨戰鬥一起釋放，不需手動取消 */
  bind({ events, viewer: player }) {
    events.on('attackStarted', ({ character, attack }) => {
      const { def } = attack;
      const shot = RANGED_SHOT[character.weapon.id];
      const weight = def.windup > 0.24 || def.heavy ? 'swing_heavy' : 'swing_light';
      if (!def.heavy) this.play(shot ?? weight, { pitch: 0.94 + Math.random() * 0.12, volume: 0.8 });
    });
    events.on('heavyReleased', ({ character }) => this.play(RANGED_SHOT[character.weapon.id] ?? 'swing_heavy', { pitch: 0.85 }));
    events.on('charged', ({ character }) => character === player && this.play('charge_full'));
    events.on('burst', () => this.play('burst'));
    events.on('skillStarted', ({ skill }) => this.play(skill.sound.cast, { pitch: skill.sound.pitch }));
    events.on('skillReleased', ({ skill }) => skill.sound && this.play(skill.sound.impact, { pitch: skill.sound.pitch, volume: 0.7 }));
    events.on('strikeLanded', ({ strike }) => this.play(strike.def.sound.impact, { pitch: strike.def.sound.pitch, volume: 0.6 }));
    events.on('hit', ({ attacker, target, attack }) => {
      if (target === player) this.play('hurt');
      this.play(`${attacker.config.element}_hit`, { pitch: 0.92 + Math.random() * 0.16, volume: attack.reaction === 'knockback' ? 0.9 : 0.55 }); // 元素的質地疊在共用的打擊聲上
      this.play(attack.reaction === 'light' || attack.reaction === 'flinch' ? 'hit_light' : 'hit_heavy', { pitch: 0.92 + Math.random() * 0.16 });
    });
    events.on('zoneShown', ({ zone }) => this.play(`${zone.owner.config.element}_sustain`, { volume: 0.55 }));
    events.on('dodged', ({ character }) => this.play('dodge', { pitch: 0.42 / character.dodge.duration }));
    events.on('evaded', ({ target }) => target === player && this.play('evade'));
    events.on('escaped', () => this.play('escape'));
    events.on('staggered', () => this.play('stagger'));
    events.on('battleEnded', () => this.play(player.isAlive ? 'victory' : 'defeat'));
  }
}
