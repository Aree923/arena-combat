/**
 * 從貼上的內容取出連線字串。從網頁複製時常會多帶東西：psql 指令、引號、變數名稱、
 * 看不見的零寬字元、全形冒號或斜線。能確定意思的就直接修正，不能的說明貼到了什麼（不顯示內容，裡面有密碼）。
 */
export function cleanUrl(text) {
  const value = String(text ?? '').replace(/[\p{Cf}\p{Cc}]/gu, '').replace(/：/g, ':').replace(/／/g, '/').trim();
  if (value === 'memory:' || value.startsWith('file:')) return value;
  const found = /postgres(?:ql)?\s*:\s*\/{1,2}\s*([^\s'"`<>]+@[^\s'"`<>]+)/i.exec(value);
  if (found) return `postgresql://${found[1]}`;
  const what = !value ? '內容是空白的'
    : /^https?:/i.test(value) ? '貼到的是網址，不是連線字串'
      : /^napi_/i.test(value) ? '貼到的是 Neon 的 API 金鑰，不是連線字串'
        : /postgres(ql)?\s*:/i.test(value) ? `開頭正確，但後面不完整（總共只有 ${value.length} 個字，缺少「使用者:密碼@主機」）`
          : `收到 ${value.length} 個字，裡面沒有 postgresql://`;
  throw new Error(`DATABASE_URL 的格式不正確：${what}。應該像 postgresql://使用者:密碼@主機/資料庫`);
}

/**
 * 連線到 Postgres，只露出 query／exec／transaction／close。
 *   postgres://…  真正的資料庫（正式環境）
 *   file:資料夾    嵌在程式裡的 Postgres（PGlite），資料放在資料夾；自己架設或開發時使用
 *   memory:       同上，但只在記憶體；測試使用
 */
export async function openDatabase(text) {
  const url = cleanUrl(text);
  if (url.startsWith('postgresql://')) return openPostgres(url);
  return openEmbedded(url === 'memory:' ? undefined : url.slice(5));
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
