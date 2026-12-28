import { TIME } from '../config/gameConfig.js';
import { createInput } from '../net/protocol.js';
import { describeBoost } from './bossSkills.js';
import { formatValue } from './stageEffects.js';
import { MAX_STEPS, StageBattle, StageRecorder, sampleInput, stageFighters } from './StageBattle.js';

/* global __SIM_HASH__ */
const UPLOAD_EVERY = 4; // 秒；邊打邊送，打完時伺服器多半只剩最後幾秒要驗證
const UPLOAD_STEPS = 6000;
const RETRY = [1000, 2000, 4000, 8000, 15_000];
const TEMPORARY = new Set(['', 'busy', 'storage', 'server', 'closing', 'slow_down']);

/** 一場 Boss 挑戰：在本機進行並記錄操作，把紀錄交給伺服器裁定 */
class Attempt {
  #sent = 0;
  #busy = false;
  #tries = 0;
  #since = 0;
  #timer = 0;

  constructor({ account, options, session, onVerdict }) {
    Object.assign(this, { account, options, onVerdict, simulation: session.simulation });
    this.recorder = new StageRecorder(new StageBattle(session.simulation, options));
    session.lockOn = this.recorder.battle.lockOn;
    /** pending 等待裁定｜done 已裁定｜failed 無法計入 */
    this.status = 'pending';
    this.message = '';
    this.verdict = null;
    this.closed = false;
  }

  /** 每 1/60 秒一步 */
  step(input, yaw) {
    if (this.simulation.outcome || this.recorder.steps >= MAX_STEPS) {
      this.recorder.battle.stream.input.feed(createInput()); // 勝負已分：放開操作，讓倒地動作播完
      this.simulation.step(TIME.step);
      return;
    }
    this.recorder.step(sampleInput(input, yaw));
    this.#since += TIME.step;
    if (this.simulation.outcome || this.#since >= UPLOAD_EVERY) this.upload();
  }

  /** 開場提示：玩家身上真正生效的加成，以及 Boss 的技能強化 */
  get briefing() {
    const { player } = this.simulation;
    const { debuffs } = this.recorder.battle.effects;
    return [
      ...player.modifiers.active.map((e) => ({ kind: debuffs.includes(e) ? 'debuff' : 'buff', icon: e.icon, name: e.name, value: formatValue(e) })),
      ...(describeBoost(this.options.stageId, this.options.difficulty).length ? [{ kind: 'boss', icon: 'star', name: 'Boss', value: '技能強化' }] : []),
    ];
  }

  async upload() {
    if (this.#busy || this.status !== 'pending' || this.closed) return;
    this.#busy = true;
    this.#since = 0;
    clearTimeout(this.#timer);
    const from = this.#sent;
    const bytes = this.recorder.slice(from, UPLOAD_STEPS);
    let wait = 0;
    try {
      const answer = await this.account.request('POST', `/trials/${this.options.attempt}?from=${from}`, bytes);
      this.#tries = 0;
      this.message = '';
      this.#sent = answer.have; // 伺服器重新啟動過時會變小，下次就從那裡補送
      if (answer.verdict) this.#finish(answer);
    } catch (error) {
      if (TEMPORARY.has(error.code ?? '')) {
        wait = RETRY[Math.min(this.#tries++, RETRY.length - 1)];
        this.message = `${error.message}，重新送出中…`;
      } else {
        this.status = 'failed';
        this.message = error.message;
      }
      this.onVerdict(this);
    }
    this.#busy = false;
    if (this.status !== 'pending' || this.closed) return;
    // 打完就一直送到有裁定為止；還在打則等下一批
    if (this.simulation.outcome && !wait && this.#sent >= this.recorder.steps) {
      this.status = 'failed';
      this.message = '伺服器重打後沒有分出勝負，這一場無法計入';
      this.onVerdict(this);
    } else if (wait || this.simulation.outcome || this.recorder.steps - this.#sent >= UPLOAD_STEPS) this.#timer = setTimeout(() => this.upload(), wait);
  }

  #finish({ verdict, profile }) {
    // 回應遺失而重送時，伺服器只說「已經裁定」；和上次看到的收藏比較，才不會漏掉解鎖演出
    const has = (p) => p.unlocked.some((u) => u.character === this.options.stageId);
    const unlocked = has(profile) && !has(this.account.profile);
    this.verdict = { ...verdict, unlocked };
    this.status = 'done';
    this.account.update(profile);
    this.onVerdict(this);
  }

  close() {
    this.closed = true;
    clearTimeout(this.#timer);
  }
}

/** 試煉的流程：向伺服器開始 → 戰鬥 → 裁定 → 結果。只協調，不含戰鬥規則。 */
export class TrialMode {
  constructor(game) {
    this.game = game;
    /** @type {Attempt|null} */
    this.current = null;
    this.selection = { stageId: null, difficulty: 'normal' };
  }

  /** @returns {Promise<{fighters:object, begin:(session:object)=>void}>} */
  async prepare(character) {
    const { account } = this.game;
    const { stageId, difficulty } = this.selection;
    const { attempt, seed } = await account.request('POST', '/trials', { stage: stageId, difficulty, character, version: __SIM_HASH__ });
    const options = { attempt, seed, stageId, difficulty, character };
    return {
      fighters: stageFighters(stageId, character),
      begin: (session) => { this.current = new Attempt({ account, options, session, onVerdict: (a) => a === this.current && this.game.onTrialVerdict(a) }); },
    };
  }

  /** 離開戰鬥。還沒打完就離開等於放棄；已經打完的會在背景送完 */
  end() {
    if (this.current && !this.current.simulation.outcome) this.current.close();
    this.current = null;
  }
}
