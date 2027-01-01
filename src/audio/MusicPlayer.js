import { LEAD, PLAYLISTS } from './tracks.js';

const KEY = 'arena-combat.music';
const LEVEL = 0.45; // 滑桿最大時的實際音量；讓打擊音效永遠在音樂前面
const LOOPS = 2; // 同一首播幾次後換下一首
const FADE = { scene: 1.2, next: 4, level: 0.4 }; // 秒
const QUIET = 0.35; // 暫停與結算時降到幾成
const LATE = 15; // 換歌前幾秒開始載入下一首

/**
 * 背景音樂。記憶體只留正在播的一首（交叉淡化時短暫兩首），關閉時完全不下載。
 * 曲目依播放清單輪流：每次換場面或播滿 LOOPS 次就換下一首。
 */
export class MusicPlayer {
  #audio;
  #load;
  #output = null;
  #playing = null; // { source, gain, list, endsAt }
  #list = null;
  #quiet = false;
  #request = 0; // 載入途中又換場面時，舊的結果作廢
  #pending = null; // 正在載入的清單
  #turn = {};

  /** @param {{ context: AudioContext | null }} audio 與音效共用同一個 AudioContext */
  constructor(audio, { load = fetchTrack } = {}) {
    this.#audio = audio;
    this.#load = load;
    const saved = read();
    this.on = saved.on !== false;
    this.volume = saved.volume >= 0 && saved.volume <= 1 ? saved.volume : 0.5;
    this.#turn = { ...saved.turn };
  }

  get audible() {
    return this.on && this.volume > 0;
  }

  /** 正在播放的曲目；沒有時為 null */
  get current() {
    return this.#playing?.track ?? null;
  }

  /** 換場面。@param {'menu'|'battle'} list @param {{ quiet?: boolean, restart?: boolean }} [options] restart：同一份清單也換下一首 */
  cue(list, { quiet = false, restart = false } = {}) {
    const change = restart || list !== this.#list;
    this.#list = list;
    this.#quiet = quiet;
    this.#applyLevel();
    if (change) this.#next(FADE.scene);
    else this.start();
  }

  /** 第一次點擊後（AudioContext 可用時）開始播；已經在播就不動作 */
  start() {
    if (!this.#playing && !this.#pending && this.#list) this.#next(FADE.scene);
  }

  setVolume(volume) {
    this.volume = volume;
    if (volume > 0) this.on = true; // 拉滑桿就是想聽到
    this.#settingChanged();
  }

  setOn(on) {
    this.on = on;
    if (on && this.volume === 0) this.volume = 0.5;
    this.#settingChanged();
  }

  /** 每隔一小段時間呼叫：播滿次數後接下一首 */
  update() {
    const p = this.#playing;
    if (p && !this.#pending && this.#audio.context.currentTime > p.endsAt - LATE) this.#next(FADE.next, p.endsAt);
  }

  #settingChanged() {
    this.#save();
    this.#applyLevel();
    if (this.audible) this.start();
    else this.#stop(FADE.level);
  }

  #applyLevel() {
    const { context } = this.#audio;
    if (!this.#output) return;
    const target = this.audible ? this.volume * LEVEL * (this.#quiet ? QUIET : 1) : 0;
    this.#output.gain.setTargetAtTime(target, context.currentTime, FADE.level / 3);
  }

  async #next(fade, at = 0) {
    const { context } = this.#audio;
    if (!context || !this.audible) return;
    if (!this.#output) {
      this.#output = context.createGain();
      this.#output.gain.value = 0;
      this.#output.connect(context.destination);
      this.#applyLevel();
    }
    const request = ++this.#request;
    const list = this.#list;
    const tracks = PLAYLISTS[list];
    const turn = (this.#turn[list] ?? 0) % tracks.length;
    const track = tracks[turn];
    this.#pending = list;
    let buffer = null;
    try {
      buffer = await this.#load(context, track.url);
    } catch {
      // 下載失敗不影響遊戲；正在播的繼續，下次換場面再試
    }
    if (request !== this.#request) return;
    this.#pending = null;
    if (!buffer) {
      if (this.#playing) this.#playing.list === list ? (this.#playing.endsAt = context.currentTime + this.#playing.track.length) : this.#stop(fade);
      return;
    }
    this.#turn[list] = (turn + 1) % tracks.length;
    this.#save();
    const start = Math.max(context.currentTime, at - fade);
    this.#stop(fade, start);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = LEAD;
    source.loopEnd = LEAD + track.length;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(1, start + Math.min(fade, FADE.scene));
    source.connect(gain).connect(this.#output);
    source.start(start, LEAD);
    this.#playing = { source, gain, track, list, endsAt: start + track.length * LOOPS };
  }

  #stop(fade, at = this.#audio.context?.currentTime) {
    if (this.#pending && !this.audible) {
      this.#request++;
      this.#pending = null;
    }
    const p = this.#playing;
    if (!p) return;
    this.#playing = null;
    p.gain.gain.cancelScheduledValues(at);
    p.gain.gain.setTargetAtTime(0, at, fade / 4);
    p.source.onended = () => { // 斷開後瀏覽器才能收回整首的記憶體
      p.source.disconnect();
      p.gain.disconnect();
    };
    p.source.stop(at + fade * 1.5);
  }

  #save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ on: this.on, volume: this.volume, turn: this.#turn }));
    } catch {
      // 無法儲存時，只在本次有效
    }
  }
}

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}

async function fetchTrack(context, url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`music ${response.status}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

/** 每個遊戲畫面該放什麼；沒列到的畫面放主畫面音樂 */
export function musicFor(next) {
  if (next === 'LOADING') return ['battle', { restart: true }]; // 趁載入與倒數時準備好
  if (next === 'BATTLE') return ['battle'];
  if (['PAUSED', 'VICTORY', 'DEFEAT', 'DRAW', 'UNLOCK'].includes(next)) return ['battle', { quiet: true }];
  return ['menu'];
}
