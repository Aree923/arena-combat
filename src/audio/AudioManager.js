import { getSound } from './soundDefinitions.js';
import { playRecipe } from './synth.js';
import { SampleBank, packsFor } from './sampleBank.js';

const STORAGE_KEY = 'arena-combat.volume';
const MIN_GAP = 0.035; // 同一音效的最短間隔，避免多段命中疊成爆音
const SAMPLE_LEVEL = 1; // 音效檔相對於音樂的音量
const MAX_VOICES = 24; // 同時播放的音效檔上限，超過時停掉最早的
const FOE = 0.75; // 對手的動作稍微小聲，自己的手感優先
const CROWD = { within: 0.3, gain: 0.7 }; // 連續落下的打擊，後面的小聲一點才不會糊成一片
const FINALE_GAP = 0.6; // 大招收尾的重音最短間隔
const RANGED_SHOT = Object.freeze({ bow: 'shot_bow', pistol: 'shot_pistol' });

/** 音效播放與戰鬥事件對應。瀏覽器要求在使用者手勢後才能發聲，因此延後建立 AudioContext。 */
export class AudioManager {
  #context = null;
  #master = null;
  #last = new Map();
  #samples = null; // 音效檔的輸出；與合成音效分開限幅
  #voices = new Set();
  #swings = new Map(); // 角色 -> 已排定但還沒出手的揮擊聲或技能聲

  constructor({ bank = new SampleBank() } = {}) {
    this.bank = bank;
    bank.use([]);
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
      this.#samples = this.#context.createGain();
      this.#samples.gain.value = this.volume * SAMPLE_LEVEL;
      const peak = this.#context.createDynamicsCompressor();
      for (const [key, value] of Object.entries({ threshold: -12, knee: 8, ratio: 5, attack: 0.002, release: 0.12 })) peak[key].value = value;
      this.#samples.connect(peak).connect(this.#context.destination);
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
    if (this.#samples) this.#samples.gain.value = value * SAMPLE_LEVEL;
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // 無法儲存時，音量只在本次有效
    }
  }

  play(name, options) {
    const recipe = getSound(name);
    if (!this.#ready(name)) return;
    if (!this.#sample(name, options)) playRecipe(this.#context, this.#master, recipe, options);
  }

  /** 只有音效檔版本才有的聲音；沒有就回傳 null，由呼叫端決定替代 */
  #extra(name, options) {
    return this.bank.has(name) && this.#ready(name) ? this.#sample(name, options) : null;
  }

  #ready(name) {
    if (!this.#context || this.volume === 0) return false;
    const now = this.#context.currentTime;
    if (now - (this.#last.get(name) ?? -1) < MIN_GAP) return false;
    this.#last.set(name, now);
    return true;
  }

  /** at：聲音最重的一點要落在幾秒後；角色專屬的聲音已經調好音高，不再套用技能的倍率 */
  #sample(name, { pitch = 1, gain = 1, at = 0 } = {}) {
    const take = this.bank.take(name);
    if (!take) return null;
    const rate = take.own ? 0.98 + Math.random() * 0.04 : pitch;
    const source = this.#context.createBufferSource();
    source.buffer = take.buffer;
    source.playbackRate.value = rate;
    const level = this.#context.createGain();
    level.gain.value = gain;
    source.connect(level).connect(this.#samples);
    const wait = at - take.lead / rate;
    const skip = Math.max(0, -wait) * rate; // 來不及從頭播時，跳過開頭讓重點準時
    source.start(this.#context.currentTime + Math.max(0, wait), take.at + (at > 0 ? skip : 0), take.length);
    this.#voices.add(source);
    source.onended = () => {
      this.#voices.delete(source);
      level.disconnect();
    };
    if (this.#voices.size > MAX_VOICES) {
      const [oldest] = this.#voices;
      this.#voices.delete(oldest);
      oldest.stop();
    }
    return source;
  }

  /** 揮擊聲對準出手瞬間，不是按下的瞬間；揮出前被打斷就不出聲 */
  #swing(character, attack, options) {
    const name = `swing_${character.weapon.id}`;
    if (!this.bank.has(name)) return false;
    const at = Math.max(0.001, (attack.def.windup - attack.elapsed) / attack.speed);
    const source = this.#extra(name, { ...options, at });
    if (source) this.#swings.set(character, { source, attack, due: this.#context.currentTime + at });
    return true;
  }

  #cancelSwing(character) {
    const swing = this.#swings.get(character);
    if (!swing || character.attack === swing.attack) return;
    this.#swings.delete(character);
    if (this.#context.currentTime < swing.due) swing.source.stop();
  }

  /** 大招最後一擊的重音；同一次收尾可能同時有落地與命中，只響一次 */
  #finale({ config }, def, gain) {
    if (def.slot !== 'ultimate' || def.reaction !== 'knockback' || this.bank.has(`land:${def.id}`)) return false;
    const name = `${config.element}_finale`;
    if (!this.bank.has(name)) return false;
    if (this.#context.currentTime - (this.#last.get(name) ?? -1) < FINALE_GAP) return false;
    return !!this.#extra(name, { gain });
  }

  /** 訂閱一場戰鬥的事件；事件匯流排隨戰鬥一起釋放，不需手動取消 */
  bind({ events, viewer: player, characters }) {
    this.bank.use(characters.flatMap((c) => packsFor(c.config)));
    this.#swings.clear();
    const vary = (spread = 0.06) => 1 + (Math.random() * 2 - 1) * spread;
    const near = (character) => (character === player ? 1 : FOE);

    events.on('attackStarted', ({ character, attack }) => {
      const { def } = attack;
      if (def.heavy) return; // 蓄力放開時才出聲
      if (this.#swing(character, attack, { pitch: vary(), gain: near(character) })) return;
      const shot = RANGED_SHOT[character.weapon.id];
      this.play(shot ?? (def.windup > 0.24 ? 'swing_heavy' : 'swing_light'), { pitch: vary(), volume: 0.8 });
    });
    events.on('heavyReleased', ({ character }) => {
      if (this.#swing(character, character.attack, { pitch: 0.88, gain: 1.25 * near(character) })) return;
      this.play(RANGED_SHOT[character.weapon.id] ?? 'swing_heavy', { pitch: 0.85 });
    });
    events.on('charged', ({ character }) => character === player && this.play('charge_full'));
    events.on('burst', () => this.play('burst'));
    events.on('skillStarted', ({ character, skill }) => {
      const options = { pitch: skill.sound.pitch, gain: near(character) };
      if (!this.bank.owns(skill.sound.cast)) return this.play(skill.sound.cast, options);
      const source = this.#extra(skill.sound.cast, options);
      if (source) this.#swings.set(character, { source, attack: character.attack, due: this.#context.currentTime + skill.windup });
    });
    events.on('skillReleased', ({ character, skill }) => {
      // 專屬音效已經包含第一下出手；多段範圍技能之後的每一段仍各自有衝擊聲
      const owned = skill.sound && this.bank.owns(skill.sound.cast);
      if (skill.sound && !(owned && !character.attack?.round)) this.play(skill.sound.impact, { pitch: skill.sound.pitch, volume: 0.7, gain: owned ? 0.55 : 0.8 });
    });
    events.on('strikeLanded', ({ strike: { def, owner } }) => {
      const options = { gain: near(owner) };
      const last = def.waves && def.reaction === 'knockback' && this.bank.has(`final:${def.id}`); // 多段的最後一擊
      if (this.bank.has(`land:${def.id}`)) this.#extra(`${last ? 'final' : 'land'}:${def.id}`, options);
      else if (!this.#finale(owner, def, near(owner))) {
        const crowded = this.#context && this.#context.currentTime - (this.#last.get(def.sound.impact) ?? -1) < CROWD.within;
        this.play(def.sound.impact, { pitch: def.sound.pitch, volume: 0.6, gain: 0.7 * near(owner) * (crowded ? CROWD.gain : 1) });
      }
    });
    events.on('hit', ({ attacker, target, attack }) => {
      if (target === player) this.play('hurt');
      this.#cancelSwing(target);
      if (this.#extra(`hit:${attack.id}`)) return;
      this.#finale(attacker, attack, near(attacker));
      const big = attack.reaction === 'knockback';
      const light = attack.reaction === 'light' || attack.reaction === 'flinch';
      this.play(`${attacker.config.element}_hit`, { pitch: vary(0.08), volume: big ? 0.9 : 0.55, gain: big ? 1 : 0.65 }); // 元素的質地疊在打擊聲上
      const weapon = attacker.weapon.id;
      const own = attack.slot ? null : big && this.bank.has(`slam_${weapon}`) ? `slam_${weapon}` : `hit_${weapon}`;
      if (own && this.bank.has(own)) this.#extra(own, { pitch: vary() * (big ? 0.92 : 1), gain: big ? 1.2 : 1 });
      else this.play(light ? 'hit_light' : 'hit_heavy', { pitch: vary(0.08) });
    });
    // 分身的攻擊又多又密，只留一點輕的打擊聲
    events.on('cloneHit', ({ attacker }) => this.play('hit_light', { pitch: 1.25 * vary(0.1), volume: 0.5, gain: 0.35 * near(attacker) }));
    events.on('cloneHurt', () => this.play('hit_light', { pitch: vary(0.1), volume: 0.6, gain: 0.5 }));
    events.on('zoneShown', ({ zone }) => this.play(`${zone.owner.config.element}_sustain`, { volume: 0.55 }));
    events.on('dodged', ({ character }) => {
      this.#cancelSwing(character);
      this.play('dodge', { pitch: 0.42 / character.dodge.duration, gain: near(character) });
    });
    events.on('evaded', ({ target }) => target === player && this.play('evade'));
    events.on('escaped', () => this.play('escape'));
    events.on('staggered', () => this.play('stagger'));
    events.on('battleEnded', () => this.play(player.isAlive ? 'victory' : 'defeat'));
  }
}
