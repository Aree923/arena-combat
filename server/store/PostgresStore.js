import { openDatabase } from './database.js';
import { migrate } from './migrations.js';

const time = (v) => (v === null || v === undefined ? null : new Date(v).toISOString());

/** 玩家資料的永久保存。只負責讀寫，規則在 Accounts 與 Trials。 */
export class PostgresStore {
  static async open(url) {
    const db = await openDatabase(url);
    try {
      const version = await migrate(db);
      return new PostgresStore(db, version);
    } catch (error) {
      await db.close();
      throw error;
    }
  }

  constructor(db, version) {
    this.db = db;
    this.version = version;
    this.persistent = true;
  }

  /** @returns {Promise<boolean>} 編號重複時為 false，由呼叫端換一個再試 */
  createPlayer({ id, name, hash, base }) {
    return this.db.transaction(async (tx) => {
      const { rows } = await tx.query('INSERT INTO players (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id', [id, name]);
      if (!rows.length) return false;
      await tx.query("INSERT INTO credentials (hash, player_id, kind) VALUES ($1, $2, 'device')", [hash, id]);
      for (const character of base) await tx.query("INSERT INTO unlocks (player_id, character_id, source) VALUES ($1, $2, 'base')", [id, character]);
      return true;
    });
  }

  async findPlayer(hash, kind) {
    const { rows } = await this.db.query('SELECT player_id FROM credentials WHERE hash = $1 AND kind = $2', [hash, kind]);
    return rows[0]?.player_id ?? null;
  }

  /** 恢復碼一人只有一組，產生新的就讓舊的失效 */
  addCredential(playerId, kind, hash) {
    return this.db.transaction(async (tx) => {
      if (kind === 'recovery') await tx.query("DELETE FROM credentials WHERE player_id = $1 AND kind = 'recovery'", [playerId]);
      await tx.query('INSERT INTO credentials (hash, player_id, kind) VALUES ($1, $2, $3)', [hash, playerId, kind]);
    });
  }

  async removeCredential(hash) {
    await this.db.query('DELETE FROM credentials WHERE hash = $1', [hash]);
  }

  async load(id) {
    const { rows: [p] } = await this.db.query('UPDATE players SET last_seen_at = now() WHERE id = $1 RETURNING *', [id]);
    if (!p) return null;
    const [unlocks, records, battles, recovery] = await Promise.all([
      this.db.query('SELECT character_id, unlocked_at FROM unlocks WHERE player_id = $1 ORDER BY unlocked_at', [id]),
      this.db.query('SELECT * FROM stage_records WHERE player_id = $1', [id]),
      this.db.query('SELECT mode, wins, losses, draws FROM battle_records WHERE player_id = $1', [id]),
      this.db.query("SELECT 1 FROM credentials WHERE player_id = $1 AND kind = 'recovery'", [id]),
    ]);
    return {
      id: p.id, name: p.name, accountType: p.account_type, createdAt: time(p.created_at), selectedCharacter: p.selected_character, settings: p.settings,
      hasRecovery: recovery.rows.length > 0,
      unlocked: unlocks.rows.map((r) => ({ character: r.character_id, at: time(r.unlocked_at) })),
      records: records.rows.map((r) => ({
        stage: r.stage_id, difficulty: r.difficulty, attempts: r.attempts, clears: r.clears,
        firstClearedAt: time(r.first_cleared_at), firstCharacter: r.first_character, bestSteps: r.best_steps, bestCharacter: r.best_character, bestAt: time(r.best_at),
      })),
      battles: Object.fromEntries(battles.rows.map(({ mode, ...r }) => [mode, r])),
    };
  }

  async update(id, { name, selectedCharacter, settings }) {
    await this.db.query('UPDATE players SET name = coalesce($2, name), selected_character = coalesce($3, selected_character), settings = settings || coalesce($4::jsonb, \'{}\') WHERE id = $1', [id, name ?? null, selectedCharacter ?? null, settings ? JSON.stringify(settings) : null]);
  }

  async owns(id, character) {
    return (await this.db.query('SELECT 1 FROM unlocks WHERE player_id = $1 AND character_id = $2', [id, character])).rows.length > 0;
  }

  /** 開始挑戰就算一次 */
  startAttempt({ id, playerId, stage, difficulty, character, seed, version }) {
    return this.db.transaction(async (tx) => {
      await tx.query('INSERT INTO attempts (id, player_id, stage_id, difficulty, character_id, seed, version) VALUES ($1, $2, $3, $4, $5, $6, $7)', [id, playerId, stage, difficulty, character, seed, version]);
      await tx.query('INSERT INTO stage_records (player_id, stage_id, difficulty, attempts) VALUES ($1, $2, $3, 1) ON CONFLICT (player_id, stage_id, difficulty) DO UPDATE SET attempts = stage_records.attempts + 1', [playerId, stage, difficulty]);
    });
  }

  async getAttempt(id) {
    const { rows: [a] } = await this.db.query('SELECT * FROM attempts WHERE id = $1', [id]);
    return a ? { id: a.id, playerId: a.player_id, stage: a.stage_id, difficulty: a.difficulty, character: a.character_id, seed: Number(a.seed), version: a.version, startedAt: new Date(a.started_at).getTime(), outcome: a.outcome, steps: a.steps } : null;
  }

  /**
   * unlock 為這個難度是否給角色（由 Trials 依關卡規則決定）。
   * 結果、紀錄與解鎖在同一個交易內完成，不會只寫一半；同一次挑戰重送也只算一次。
   * @returns {Promise<{unlocked:boolean, firstClear:boolean, best:boolean}>}
   */
  finishAttempt(id, { outcome, steps, unlock = true }) {
    return this.db.transaction(async (tx) => {
      const { rows: [a] } = await tx.query('UPDATE attempts SET outcome = $2, steps = $3, finished_at = now() WHERE id = $1 AND outcome IS NULL RETURNING *', [id, outcome, steps]);
      if (!a || outcome !== 'victory') return { unlocked: false, firstClear: false, best: false };
      const key = [a.player_id, a.stage_id, a.difficulty];
      const { rows: [before] } = await tx.query('SELECT clears, best_steps FROM stage_records WHERE player_id = $1 AND stage_id = $2 AND difficulty = $3 FOR UPDATE', key);
      const best = before.best_steps === null || steps < before.best_steps;
      await tx.query('UPDATE stage_records SET clears = clears + 1, first_cleared_at = coalesce(first_cleared_at, now()), first_character = coalesce(first_character, $4) WHERE player_id = $1 AND stage_id = $2 AND difficulty = $3', [...key, a.character_id]);
      if (best) await tx.query('UPDATE stage_records SET best_steps = $4, best_character = $5, best_at = now() WHERE player_id = $1 AND stage_id = $2 AND difficulty = $3', [...key, steps, a.character_id]);
      if (!unlock) return { unlocked: false, firstClear: before.clears === 0, best };
      const { rows } = await tx.query("INSERT INTO unlocks (player_id, character_id, source) VALUES ($1, $2, 'boss') ON CONFLICT DO NOTHING RETURNING character_id", [a.player_id, a.stage_id]);
      return { unlocked: rows.length > 0, firstClear: before.clears === 0, best };
    });
  }

  async addBattle(playerId, mode, outcome) {
    const [w, l, d] = ['victory', 'defeat', 'draw'].map((o) => Number(o === outcome));
    await this.db.query('INSERT INTO battle_records (player_id, mode, wins, losses, draws) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (player_id, mode) DO UPDATE SET wins = battle_records.wins + $3, losses = battle_records.losses + $4, draws = battle_records.draws + $5', [playerId, mode, w, l, d]);
  }

  close() {
    return this.db.close();
  }
}
