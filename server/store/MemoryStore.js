const LIMIT = 2000; // 免費主機記憶體有限，超過就忘掉最久沒出現的人

/** 沒有設定資料庫時使用：功能相同，但伺服器重新啟動就會清空（persistent 為 false，畫面會寫明） */
export class MemoryStore {
  persistent = false;
  version = 0;
  #players = new Map();
  #credentials = new Map();
  #attempts = new Map();

  async createPlayer({ id, name, hash, base }) {
    if (this.#players.has(id)) return false;
    const now = new Date().toISOString();
    this.#players.set(id, { id, name, accountType: 'guest', createdAt: now, selectedCharacter: null, settings: {}, unlocked: base.map((character) => ({ character, at: now })), records: [], battles: {} });
    this.#credentials.set(hash, { playerId: id, kind: 'device' });
    if (this.#players.size > LIMIT) this.#forget(this.#players.keys().next().value);
    return true;
  }

  #forget(id) {
    this.#players.delete(id);
    for (const [hash, c] of this.#credentials) if (c.playerId === id) this.#credentials.delete(hash);
    for (const [key, a] of this.#attempts) if (a.playerId === id) this.#attempts.delete(key);
  }

  async findPlayer(hash, kind) {
    const c = this.#credentials.get(hash);
    return c?.kind === kind ? c.playerId : null;
  }

  async addCredential(playerId, kind, hash) {
    if (kind === 'recovery') for (const [key, c] of this.#credentials) if (c.playerId === playerId && c.kind === kind) this.#credentials.delete(key);
    this.#credentials.set(hash, { playerId, kind });
  }

  async removeCredential(hash) {
    this.#credentials.delete(hash);
  }

  async load(id) {
    const p = this.#players.get(id);
    if (!p) return null;
    this.#players.delete(id); // 移到最後面，代表最近出現過
    this.#players.set(id, p);
    return structuredClone({ ...p, hasRecovery: [...this.#credentials.values()].some((c) => c.playerId === id && c.kind === 'recovery') });
  }

  async update(id, { name, selectedCharacter, settings }) {
    const p = this.#players.get(id);
    if (!p) return;
    if (name) p.name = name;
    if (selectedCharacter) p.selectedCharacter = selectedCharacter;
    Object.assign(p.settings, settings);
  }

  async owns(id, character) {
    return !!this.#players.get(id)?.unlocked.some((u) => u.character === character);
  }

  #record(playerId, stage, difficulty) {
    const { records } = this.#players.get(playerId);
    let r = records.find((x) => x.stage === stage && x.difficulty === difficulty);
    if (!r) records.push(r = { stage, difficulty, attempts: 0, clears: 0, firstClearedAt: null, firstCharacter: null, bestSteps: null, bestCharacter: null, bestAt: null });
    return r;
  }

  async startAttempt({ id, ...attempt }) {
    for (const [key, a] of this.#attempts) if (a.playerId === attempt.playerId && a.outcome) this.#attempts.delete(key);
    this.#attempts.set(id, { id, ...attempt, startedAt: Date.now(), outcome: null, steps: null });
    this.#record(attempt.playerId, attempt.stage, attempt.difficulty).attempts += 1;
  }

  async getAttempt(id) {
    const a = this.#attempts.get(id);
    return a ? { ...a } : null;
  }

  async finishAttempt(id, { outcome, steps, unlock = true }) {
    const a = this.#attempts.get(id);
    const none = { unlocked: false, firstClear: false, best: false };
    if (!a || a.outcome) return none;
    Object.assign(a, { outcome, steps });
    if (outcome !== 'victory') return none;
    const now = new Date().toISOString();
    const r = this.#record(a.playerId, a.stage, a.difficulty);
    const best = r.bestSteps === null || steps < r.bestSteps;
    const firstClear = r.clears === 0;
    r.clears += 1;
    if (firstClear) Object.assign(r, { firstClearedAt: now, firstCharacter: a.character });
    if (best) Object.assign(r, { bestSteps: steps, bestCharacter: a.character, bestAt: now });
    const unlocked = unlock && !(await this.owns(a.playerId, a.stage));
    if (unlocked) this.#players.get(a.playerId).unlocked.push({ character: a.stage, at: now });
    return { unlocked, firstClear, best };
  }

  async addBattle(playerId, mode, outcome) {
    const p = this.#players.get(playerId);
    if (!p) return;
    const r = (p.battles[mode] ??= { wins: 0, losses: 0, draws: 0 });
    r[{ victory: 'wins', defeat: 'losses', draw: 'draws' }[outcome]] += 1;
  }

  async close() {}
}
