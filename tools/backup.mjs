import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { openDatabase } from '../server/store/database.js';
import { migrate } from '../server/store/migrations.js';

/**
 * 玩家資料的備份與還原。連線字串從環境變數 DATABASE_URL 讀取。
 *   npm run backup -- 檔名.json.gz    匯出全部玩家資料
 *   npm run restore -- 檔名.json.gz   匯入到「空的」資料庫；已經有玩家時會拒絕，避免覆蓋
 * 備份檔裡只有憑證的雜湊，但仍包含玩家紀錄，請當作私人檔案保存。
 */
const TABLES = ['players', 'credentials', 'unlocks', 'stage_records', 'attempts', 'battle_records']; // 先後順序符合外部鍵

export async function save(db) {
  return db.transaction(async (tx) => {
    await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ'); // 各資料表是同一個時間點
    const { rows: [{ v: version }] } = await tx.query('SELECT max(version) AS v FROM schema_migrations');
    const tables = {};
    for (const t of TABLES) tables[t] = (await tx.query(`SELECT to_jsonb(t) AS r FROM ${t} t`)).rows.map(({ r }) => r);
    return { version, at: new Date().toISOString(), tables };
  });
}

export async function load(db, backup) {
  const version = await migrate(db);
  if (backup.version > version) throw new Error(`備份的版本（${backup.version}）比程式（${version}）新，請先更新程式`);
  await db.transaction(async (tx) => {
    if ((await tx.query('SELECT 1 FROM players LIMIT 1')).rows.length) throw new Error('這個資料庫已經有玩家，為了避免覆蓋，不會匯入');
    for (const t of TABLES) {
      for (const row of backup.tables[t]) {
        // 只寫備份裡有的欄位，之後新增的欄位使用預設值
        const columns = Object.keys(row).map((c) => `"${c.replaceAll('"', '')}"`).join(', ');
        await tx.query(`INSERT INTO ${t} (${columns}) SELECT ${columns} FROM jsonb_populate_record(NULL::${t}, $1::jsonb)`, [JSON.stringify(row)]);
      }
    }
  });
}

if (process.argv[1]?.endsWith('backup.mjs')) {
  const [action, file] = process.argv.slice(2);
  if (!['save', 'load'].includes(action) || !file || !process.env.DATABASE_URL) {
    console.error('用法：DATABASE_URL=postgres://… npm run backup -- 檔名.json.gz（還原用 npm run restore）');
    process.exit(1);
  }
  const db = await openDatabase(process.env.DATABASE_URL);
  try {
    if (action === 'save') {
      const data = await save(db);
      await writeFile(file, gzipSync(JSON.stringify(data)));
      console.log(`已匯出 ${data.tables.players.length} 名玩家到 ${file}`);
    } else {
      const data = JSON.parse(gunzipSync(await readFile(file)));
      await load(db, data);
      console.log(`已匯入 ${data.tables.players.length} 名玩家`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}
