import { randomInt, randomUUID } from 'node:crypto';
import { BattleSimulation, OUTCOME } from '../src/combat/BattleSimulation.js';
import { INPUT_BYTES } from '../src/net/protocol.js';
import { BOSS_DIFFICULTY } from '../src/pve/bossProfiles.js';
import { MAX_STEPS, StageBattle, stageFighters } from '../src/pve/StageBattle.js';
import { getStage, grantsCharacter } from '../src/pve/stages.js';
import { ApiError } from './Accounts.js';

export const TRIAL_RULES = Object.freeze({
  maxRuns: 40, // 同時重打的場數；每場約占一個小型物理世界
  idleSeconds: 60, // 這麼久沒收到操作就先釋放，之後客戶端會從頭補送
  lifetimeSeconds: 3 * 3600,
  slack: 300, // 容許比實際經過的時間多幾步（計時誤差）
});

/**
 * Boss 戰的裁定。客戶端只能送「我按了什麼」，伺服器用自己發的亂數種子把整場重打一遍，
 * 由重打的結果決定勝負與解鎖；沒有任何介面可以直接宣告勝利。
 */
export class Trials {
  #runs = new Map();
  #turn = 0;

  constructor({ accounts, version, rules = {}, now = () => Date.now(), log = () => {} }) {
    Object.assign(this, { accounts, store: accounts.store, version, now, log, rules: { ...TRIAL_RULES, ...rules } });
  }

  get active() {
    return this.#runs.size;
  }

  async start(playerId, { stage, difficulty, character, version }) {
    if (version !== this.version) throw new ApiError(409, 'version', '遊戲已經更新，請重新整理頁面');
    if (!getStage(stage)) throw new ApiError(400, 'no_stage', '沒有這個關卡');
    if (!Object.hasOwn(BOSS_DIFFICULTY, String(difficulty))) throw new ApiError(400, 'no_difficulty', '沒有這個難度');
    if (!(await this.accounts.canUse(playerId, character))) throw new ApiError(403, 'locked', '還沒有解鎖這名角色');
    const attempt = { id: randomUUID(), playerId, stage, difficulty, character, seed: randomInt(2 ** 32), version };
    for (const run of this.#runs.values()) if (run.attempt.playerId === playerId) this.#release(run, new ApiError(409, 'replaced', '已經開始另一場挑戰'));
    await this.store.startAttempt(attempt);
    return { attempt: attempt.id, seed: attempt.seed };
  }

  /**
   * 收下第 from 步起的操作。已經收過或中間有缺就回報目前有幾步，由客戶端從那裡補送。
   * @returns {Promise<{have:number, verdict?:object}>}
   */
  async receive(playerId, attemptId, from, bytes) {
    let run = this.#runs.get(attemptId);
    if (!run) {
      const attempt = await this.store.getAttempt(attemptId);
      if (!attempt || attempt.playerId !== playerId) throw new ApiError(404, 'no_attempt', '找不到這場挑戰');
      if (attempt.outcome) return { have: attempt.steps, verdict: { outcome: attempt.outcome, steps: attempt.steps, repeated: true } };
      if (attempt.version !== this.version) throw new ApiError(409, 'version', '挑戰途中遊戲更新了，這一場無法計入，請重新整理頁面');
      if (this.now() - attempt.startedAt > this.rules.lifetimeSeconds * 1000) throw new ApiError(410, 'expired', '這場挑戰已經過期');
      run = this.#runs.get(attemptId) ?? this.#open(attempt);
    }
    if (run.attempt.playerId !== playerId) throw new ApiError(404, 'no_attempt', '找不到這場挑戰');
    if (bytes.length % INPUT_BYTES) throw new ApiError(400, 'bad_record', '操作紀錄格式不正確');
    run.heard = this.now();
    if (from !== run.received) return { have: run.received };
    const received = run.received + bytes.length / INPUT_BYTES;
    // 遊戲每秒最多 60 步，紀錄不可能比實際經過的時間還長
    if (received > ((this.now() - run.attempt.startedAt) / 1000) * 60 + this.rules.slack) throw new ApiError(409, 'too_fast', '操作紀錄的時間不合理');
    if (received > MAX_STEPS) throw new ApiError(409, 'too_long', '這場挑戰太久了，不再計入');
    run.received = received;
    if (bytes.length) run.chunks.push(new DataView(bytes.buffer, bytes.byteOffset, bytes.length));
    return new Promise((resolve, reject) => run.waiting.push({ resolve, reject }));
  }

  #open(attempt) {
    if (this.#runs.size >= this.rules.maxRuns) throw new ApiError(503, 'busy', '伺服器忙碌中，稍後會自動重送');
    const simulation = new BattleSimulation(stageFighters(attempt.stage, attempt.character));
    const run = { attempt, simulation, battle: new StageBattle(simulation, { stageId: attempt.stage, difficulty: attempt.difficulty, seed: attempt.seed }), received: 0, chunks: [], offset: 0, waiting: [], heard: this.now(), judging: false };
    this.#runs.set(attempt.id, run);
    return run;
  }

  #release(run, error) {
    this.#runs.delete(run.attempt.id);
    run.simulation?.dispose();
    run.simulation = null;
    for (const w of run.waiting.splice(0)) w.reject(error);
  }

  /** 分批重打，每次最多用 budget 毫秒，不影響同時進行的真人對戰 */
  advance(budget = 2) {
    const runs = [...this.#runs.values()];
    const end = performance.now() + budget;
    for (let i = 0; i < runs.length; i++) {
      const run = runs[(i + this.#turn) % runs.length];
      if (run.judging || !run.simulation) continue;
      try {
        this.#replay(run, end);
      } catch (error) {
        this.log(`挑戰 ${run.attempt.id} 重打失敗：${error.stack}`);
        this.#release(run, new ApiError(500, 'server', '伺服器無法驗證這場挑戰'));
      }
      if (performance.now() >= end) break;
    }
    this.#turn += 1;
  }

  #replay(run, end) {
    const { battle, simulation } = run;
    while (run.chunks.length && !simulation.outcome) {
      const [chunk] = run.chunks;
      battle.step(chunk, run.offset);
      run.offset += INPUT_BYTES;
      if (run.offset >= chunk.byteLength) {
        run.chunks.shift();
        run.offset = 0;
      }
      if (battle.steps % 8 === 0 && performance.now() >= end) return;
    }
    if (simulation.outcome) this.#judge(run);
    else if (run.waiting.length) for (const w of run.waiting.splice(0)) w.resolve({ have: run.received });
    else if (this.now() - run.heard > this.rules.idleSeconds * 1000) this.#release(run);
  }

  async #judge(run) {
    run.judging = true;
    const { attempt, simulation, battle } = run;
    const outcome = simulation.outcome === OUTCOME.VICTORY ? 'victory' : 'defeat';
    const { steps } = battle;
    try {
      const gain = await this.store.finishAttempt(attempt.id, { outcome, steps, unlock: grantsCharacter(attempt.difficulty) });
      if (gain.unlocked) this.accounts.announceUnlock(attempt.playerId, attempt.stage);
      const verdict = { outcome, steps, ...gain };
      for (const w of run.waiting.splice(0)) w.resolve({ have: steps, verdict });
      this.#release(run);
    } catch (error) {
      this.log(`挑戰 ${attempt.id} 無法存檔：${error.message}`);
      this.#release(run, new ApiError(503, 'storage', '存檔暫時失敗，會自動重試')); // 客戶端會從頭補送，重新裁定
    }
  }

  dispose() {
    for (const run of [...this.#runs.values()]) this.#release(run, new ApiError(503, 'closing', '伺服器正在重新啟動'));
  }
}
