/**
 * 資料庫版本。只能往後新增，已經上線的項目不可修改：
 * 啟動時依序執行還沒執行過的版本，每個版本在一個交易內完成，失敗就整個還原，舊資料不會遺失。
 */
export const MIGRATIONS = Object.freeze([
  {
    version: 1, name: '玩家、憑證、解鎖、關卡紀錄、挑戰、對戰紀錄',
    sql: `
      CREATE TABLE players (
        id text PRIMARY KEY,
        name text NOT NULL,
        account_type text NOT NULL DEFAULT 'guest' CHECK (account_type IN ('guest', 'formal')),
        selected_character text,
        settings jsonb NOT NULL DEFAULT '{}',
        created_at timestamptz NOT NULL DEFAULT now(),
        last_seen_at timestamptz NOT NULL DEFAULT now()
      );
      -- 只存雜湊，資料庫外洩也拿不到可以登入的內容
      CREATE TABLE credentials (
        hash text PRIMARY KEY,
        player_id text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        kind text NOT NULL CHECK (kind IN ('device', 'recovery')),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX credentials_player ON credentials(player_id, kind);
      -- 主鍵保證同一名角色不會重複發放
      CREATE TABLE unlocks (
        player_id text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        character_id text NOT NULL,
        source text NOT NULL CHECK (source IN ('base', 'boss')),
        unlocked_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (player_id, character_id)
      );
      CREATE TABLE stage_records (
        player_id text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        stage_id text NOT NULL,
        difficulty text NOT NULL,
        attempts integer NOT NULL DEFAULT 0,
        clears integer NOT NULL DEFAULT 0,
        first_cleared_at timestamptz,
        first_character text,
        best_steps integer,
        best_character text,
        best_at timestamptz,
        PRIMARY KEY (player_id, stage_id, difficulty)
      );
      CREATE TABLE attempts (
        id text PRIMARY KEY,
        player_id text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        stage_id text NOT NULL,
        difficulty text NOT NULL,
        character_id text NOT NULL,
        seed bigint NOT NULL,
        version text NOT NULL,
        started_at timestamptz NOT NULL DEFAULT now(),
        outcome text CHECK (outcome IN ('victory', 'defeat')),
        steps integer,
        finished_at timestamptz
      );
      CREATE INDEX attempts_player ON attempts(player_id, started_at);
      CREATE TABLE battle_records (
        player_id text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        mode text NOT NULL,
        wins integer NOT NULL DEFAULT 0,
        losses integer NOT NULL DEFAULT 0,
        draws integer NOT NULL DEFAULT 0,
        PRIMARY KEY (player_id, mode)
      );`,
  },
]);

/** @returns {Promise<number>} 目前的資料庫版本 */
export async function migrate(db, migrations = MIGRATIONS) {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
  await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(20261228)'); // 兩個伺服器同時啟動時，一個先做完
    const done = new Set((await tx.query('SELECT version FROM schema_migrations')).rows.map((r) => r.version));
    for (const { version, name, sql } of migrations) {
      if (done.has(version)) continue;
      await tx.exec(sql);
      await tx.query('INSERT INTO schema_migrations (version, name) VALUES ($1, $2)', [version, name]);
    }
  });
  return (await db.query('SELECT max(version) AS v FROM schema_migrations')).rows[0].v;
}
