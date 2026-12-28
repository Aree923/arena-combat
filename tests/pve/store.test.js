import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MemoryStore } from '../../server/store/MemoryStore.js';
import { PostgresStore } from '../../server/store/PostgresStore.js';
import { cleanUrl, openDatabase } from '../../server/store/database.js';
import { MIGRATIONS, migrate } from '../../server/store/migrations.js';

/** 兩種保存方式要有一樣的行為。CI 另外用真正的 Postgres 伺服器跑（TEST_DATABASE_URL） */
const KINDS = [['記憶體', async () => new MemoryStore()], ['嵌入式 Postgres', () => PostgresStore.open('memory:')]];
if (process.env.TEST_DATABASE_URL) KINDS.push(['Postgres 伺服器', () => PostgresStore.open(process.env.TEST_DATABASE_URL)]);
let n = 0;
const unique = () => `T${process.pid}-${Date.now()}-${n++}`;

describe.each(KINDS)('玩家資料保存：%s', (_, open) => {
  let store;
  beforeAll(async () => { store = await open(); }, 60_000);
  afterAll(() => store.close());
  const guest = async () => { const id = unique(); expect(await store.createPlayer({ id, name: '甲', hash: `h-${id}`, base: ['fire_sword_male', 'thunder_bow_male'] })).toBe(true); return id; };
  const attempt = async (playerId, extra = {}) => { const id = unique(); await store.startAttempt({ id, playerId, stage: 'fire_bow_male', difficulty: 'normal', character: 'fire_sword_male', seed: 4294967295, version: 'v', ...extra }); return id; };

  it('建立玩家：初始角色、編號不可重複', async () => {
    const id = await guest();
    expect(await store.load(id)).toMatchObject({ id, name: '甲', accountType: 'guest', selectedCharacter: null, settings: {}, records: [], battles: {}, hasRecovery: false });
    expect((await store.load(id)).unlocked.map((u) => u.character).sort()).toEqual(['fire_sword_male', 'thunder_bow_male']);
    expect(await store.createPlayer({ id, name: '乙', hash: 'other', base: [] })).toBe(false);
    expect((await store.load(id)).name).toBe('甲');
    expect(await store.load('nobody')).toBe(null);
  });
  it('憑證分種類；恢復碼只有最新一組有效；可以登出', async () => {
    const id = await guest();
    expect(await store.findPlayer(`h-${id}`, 'device')).toBe(id);
    expect(await store.findPlayer(`h-${id}`, 'recovery')).toBe(null);
    await store.addCredential(id, 'recovery', `r1-${id}`);
    await store.addCredential(id, 'recovery', `r2-${id}`);
    expect(await store.findPlayer(`r1-${id}`, 'recovery')).toBe(null);
    expect(await store.findPlayer(`r2-${id}`, 'recovery')).toBe(id);
    expect((await store.load(id)).hasRecovery).toBe(true);
    await store.removeCredential(`h-${id}`);
    expect(await store.findPlayer(`h-${id}`, 'device')).toBe(null);
  });
  it('更新只改有給的欄位，設定逐項合併', async () => {
    const id = await guest();
    await store.update(id, { settings: { volume: 0.3 } });
    await store.update(id, { name: '新名字', settings: { sensitivity: 2 } });
    await store.update(id, { selectedCharacter: 'thunder_bow_male' });
    expect(await store.load(id)).toMatchObject({ name: '新名字', settings: { volume: 0.3, sensitivity: 2 }, selectedCharacter: 'thunder_bow_male' });
  });
  it('首勝解鎖並記錄；重複勝利與重送都不會重複發放；最佳成績只在更快時更新', async () => {
    const id = await guest();
    const lost = await attempt(id);
    expect(await store.getAttempt(lost)).toMatchObject({ playerId: id, seed: 4294967295, outcome: null });
    expect(await store.finishAttempt(lost, { outcome: 'defeat', steps: 500 })).toEqual({ unlocked: false, firstClear: false, best: false });
    expect(await store.owns(id, 'fire_bow_male')).toBe(false);
    const first = await attempt(id);
    expect(await store.finishAttempt(first, { outcome: 'victory', steps: 4000 })).toEqual({ unlocked: true, firstClear: true, best: true });
    expect(await store.finishAttempt(first, { outcome: 'victory', steps: 10 })).toEqual({ unlocked: false, firstClear: false, best: false });
    expect(await store.finishAttempt(await attempt(id, { character: 'thunder_bow_male' }), { outcome: 'victory', steps: 5000 })).toEqual({ unlocked: false, firstClear: false, best: false });
    expect(await store.finishAttempt(await attempt(id, { character: 'thunder_bow_male' }), { outcome: 'victory', steps: 3000 })).toEqual({ unlocked: false, firstClear: false, best: true });
    const p = await store.load(id);
    expect(p.unlocked.filter((u) => u.character === 'fire_bow_male')).toHaveLength(1);
    expect(p.records).toHaveLength(1);
    expect(p.records[0]).toMatchObject({ stage: 'fire_bow_male', difficulty: 'normal', attempts: 4, clears: 3, firstCharacter: 'fire_sword_male', bestSteps: 3000, bestCharacter: 'thunder_bow_male' });
    expect(p.records[0].firstClearedAt).toMatch(/^\d{4}-/);
  });
  it('不給角色的難度：留下紀錄但不解鎖；原本已有的角色不受影響', async () => {
    const id = await guest();
    expect(await store.finishAttempt(await attempt(id), { outcome: 'victory', steps: 900, unlock: false })).toEqual({ unlocked: false, firstClear: true, best: true });
    expect(await store.owns(id, 'fire_bow_male')).toBe(false);
    expect((await store.load(id)).records[0]).toMatchObject({ clears: 1, bestSteps: 900 });
    await store.finishAttempt(await attempt(id, { difficulty: 'hard' }), { outcome: 'victory', steps: 900 });
    await store.finishAttempt(await attempt(id), { outcome: 'victory', steps: 800, unlock: false });
    expect(await store.owns(id, 'fire_bow_male')).toBe(true);
  });
  it('同時送出兩次結果，只有一次算數', async () => {
    const id = await guest();
    const a = await attempt(id);
    const gains = await Promise.all([1, 2, 3].map(() => store.finishAttempt(a, { outcome: 'victory', steps: 100 })));
    expect(gains.filter((g) => g.unlocked)).toHaveLength(1);
    expect((await store.load(id)).records[0].clears).toBe(1);
  });
  it('玩家之間互相隔離', async () => {
    const [a, b] = [await guest(), await guest()];
    await store.finishAttempt(await attempt(a), { outcome: 'victory', steps: 100 });
    await store.addBattle(a, 'versus', 'victory');
    await store.addBattle(a, 'versus', 'draw');
    expect(await store.load(b)).toMatchObject({ records: [], battles: {} });
    expect(await store.owns(b, 'fire_bow_male')).toBe(false);
    expect((await store.load(a)).battles).toEqual({ versus: { wins: 1, losses: 0, draws: 1 } });
  });
});

describe('存檔版本管理', () => {
  it('升級時保留既有的角色與紀錄；重複啟動不會重跑；失敗會完整還原', async () => {
    const dir = join(tmpdir(), `arena-db-${process.pid}`);
    try {
      let store = await PostgresStore.open(`file:${dir}`);
      await store.createPlayer({ id: 'OLD', name: '老玩家', hash: 'x', base: ['fire_sword_male'] });
      await store.startAttempt({ id: 'a', playerId: 'OLD', stage: 'fire_bow_male', difficulty: 'hard', character: 'fire_sword_male', seed: 1, version: 'v' });
      await store.finishAttempt('a', { outcome: 'victory', steps: 777 });
      await store.close();
      const next = [...MIGRATIONS, { version: 2, name: '測試用：新增稱號', sql: "ALTER TABLE players ADD COLUMN title text NOT NULL DEFAULT '新人'; UPDATE players SET title = '老手'" }];
      let db = await openDatabase(`file:${dir}`);
      expect(await migrate(db, next)).toBe(2);
      expect(await migrate(db, next)).toBe(2);
      await expect(migrate(db, [...next, { version: 3, name: '壞掉的升級', sql: 'DELETE FROM unlocks; SELECT * FROM no_such_table' }])).rejects.toThrow();
      expect((await db.query('SELECT max(version) AS v FROM schema_migrations')).rows[0].v).toBe(2);
      expect((await db.query('SELECT title FROM players')).rows).toEqual([{ title: '老手' }]);
      await db.close();
      store = await PostgresStore.open(`file:${dir}`);
      const p = await store.load('OLD');
      expect(p.unlocked.map((u) => u.character).sort()).toEqual(['fire_bow_male', 'fire_sword_male']);
      expect(p.records[0]).toMatchObject({ bestSteps: 777, clears: 1 });
      await store.close();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 60_000);
  it('連線字串格式錯誤會明確報錯，而且不洩漏內容', async () => {
    await expect(openDatabase('mysql://user:secret@host/db')).rejects.toThrow(/postgresql:\/\//);
    await openDatabase('mysql://user:secret@host/db').catch((e) => expect(e.message).not.toContain('secret'));
  });
});

describe('連線字串', () => {
  const good = 'postgresql://neon:p%40w@ep-x-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
  it.each([
    ['正確', good], ['postgres:// 開頭', good.replace('postgresql', 'postgres')], ['psql 指令', `psql '${good}'`], ['引號', `"${good}"`], ['連變數名稱', `DATABASE_URL=${good}`],
    ['前後空白與換行', `\n  ${good} \r\n`], ['零寬字元', `\u200b${good}\u200b`], ['BOM', `\ufeff${good}`], ['中間夾零寬字元', good.replace('//', '\u200b//')],
    ['全形冒號', good.replace('://', '：//')], ['冒號後多空格', good.replace('://', ': //')], ['少一個斜線', good.replace('://', ':/')], ['大寫開頭', good.replace('p', 'P')],
  ])('可以辨認：%s', (_, text) => expect(cleanUrl(text)).toBe(good));
  it.each([['', '空白'], ['https://console.neon.tech/app/SECRET', '網址'], ['napi_SECRET', 'API 金鑰'], ['postgresql:', '不完整'], ['postgresql://SECRET', '不完整'], ['SECRET', '6 個字']])('說明貼錯了什麼，但不顯示內容：%s', (text, hint) => {
    let message = '';
    try { cleanUrl(text); } catch (e) { message = e.message; }
    expect(message).toContain(hint);
    expect(message).not.toContain('SECRET');
  });
});

describe('備份與還原', () => {
  it('匯出後匯入另一個資料庫，玩家、憑證、解鎖與紀錄完全相同；不會蓋掉已有玩家的資料庫', async () => {
    const { save, load } = await import('../../tools/backup.mjs');
    const from = await PostgresStore.open('memory:');
    await from.createPlayer({ id: 'P1', name: '甲「引號"', hash: 'h1', base: ['fire_sword_male'] });
    await from.update('P1', { settings: { volume: 0.4 } });
    await from.startAttempt({ id: 'a', playerId: 'P1', stage: 'fire_bow_male', difficulty: 'hard', character: 'fire_sword_male', seed: 5, version: 'v' });
    await from.finishAttempt('a', { outcome: 'victory', steps: 777 });
    await from.addBattle('P1', 'versus', 'defeat');
    const backup = JSON.parse(JSON.stringify(await save(from.db)));
    const to = await PostgresStore.open('memory:');
    await load(to.db, backup);
    expect(await to.load('P1')).toEqual(await from.load('P1'));
    expect(await to.findPlayer('h1', 'device')).toBe('P1');
    await expect(load(to.db, backup)).rejects.toThrow('已經有玩家');
    await from.close();
    await to.close();
  }, 60_000);
});
