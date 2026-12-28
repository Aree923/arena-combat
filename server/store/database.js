/**
 * 連線到 Postgres，只露出 query／exec／transaction／close。
 *   postgres://…  真正的資料庫（正式環境）
 *   file:資料夾    嵌在程式裡的 Postgres（PGlite），資料放在資料夾；自己架設或開發時使用
 *   memory:       同上，但只在記憶體；測試使用
 */
export async function openDatabase(url) {
  if (/^postgres(ql)?:\/\//.test(url)) return openPostgres(url);
  if (url === 'memory:' || url.startsWith('file:')) return openEmbedded(url === 'memory:' ? undefined : url.slice(5));
  throw new Error('DATABASE_URL 的格式不正確，應該以 postgres:// 開頭');
}

async function openPostgres(url) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000 });
  pool.on('error', () => {}); // 免費資料庫閒置時會主動斷線，下次查詢會自動重連
  const wrap = (client) => ({ query: (text, params) => client.query(text, params), exec: (text) => client.query(text) });
  return {
    ...wrap(pool),
    async transaction(work) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await work(wrap(client));
        await client.query('COMMIT');
        client.release();
        return result;
      } catch (error) {
        const broken = await client.query('ROLLBACK').then(() => false, () => true);
        client.release(broken);
        throw error;
      }
    },
    close: () => pool.end(),
  };
}

async function openEmbedded(directory) {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create(directory);
  return {
    query: (text, params) => db.query(text, params),
    exec: (text) => db.exec(text),
    transaction: (work) => db.transaction((tx) => work({ query: (t, p) => tx.query(t, p), exec: (t) => tx.exec(t) })),
    close: () => db.close(),
  };
}
