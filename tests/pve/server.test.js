import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { startServer } from '../../server/index.js';
import { simulationHash } from '../../server/simHash.js';
import { PostgresStore } from '../../server/store/PostgresStore.js';
import { PROTOCOL_VERSION, createInput, encodeInput } from '../../src/net/protocol.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { BASE_CHARACTERS } from '../../src/pve/stages.js';
import { playStage } from './helpers.js';

/** 這裡的玩家是程式寫的客戶端，用真的 HTTP 與 WebSocket 連到真的伺服器；不是真人，也不是瀏覽器 */
const HASH = simulationHash();
let server;
const sockets = [];
beforeAll(initPhysics);
afterEach(async () => { sockets.splice(0).forEach((s) => s.terminate()); await server?.close(); server = null; });
const boot = async ({ database = true, ...options } = {}) => (server = await startServer({ port: 0, host: '127.0.0.1', trialRules: { slack: 1e9 }, limits: { guests: 1000 }, log: () => {}, ...options, ...(database && !options.store && { store: await PostgresStore.open('memory:') }) }));

async function call(method, path, { token, body, raw } = {}) {
  const res = await fetch(`http://127.0.0.1:${server.port}/api${path}`, { method, headers: { ...(token && { authorization: `Bearer ${token}` }) }, body: raw ?? (body ? JSON.stringify(body) : undefined) });
  return { status: res.status, headers: res.headers, ...(await res.json()) };
}
const guest = async (name) => { const r = await call('POST', '/players', { body: { name } }); return { token: r.token, id: r.profile.id, profile: r.profile }; };
/** 開始挑戰、照伺服器給的種子打完、分批上傳 */
async function challenge(token, { stage = 'fire_bow_male', difficulty = 'hard', character = 'fire_sword_male', want, chunk = 1200 } = {}) {
  // 這個程式玩家在困難難度約每 8 場贏 1 場（實測 7／60）；次數給太少會偶爾全輸而誤報失敗
  for (let i = 0; i < 150; i++) {
    const started = await call('POST', '/trials', { token, body: { stage, difficulty, character, version: HASH } });
    expect(started.status, started.message).toBe(200);
    const played = playStage({ stageId: stage, difficulty, character, seed: started.seed });
    if (want && played.outcome !== want) continue;
    return { ...started, played, answer: await upload(token, started.attempt, played.record, chunk) };
  }
  throw new Error('打了 150 場都沒有得到想要的結果');
}
async function upload(token, attempt, record, chunk = 1200) {
  let answer;
  for (let from = 0; from * 5 < record.length; from += chunk) answer = await call('POST', `/trials/${attempt}?from=${from}`, { token, raw: record.slice(from * 5, (from + chunk) * 5) });
  return answer;
}

describe('訪客帳號', () => {
  it('自動建立：編號唯一、六名基礎角色、不需要任何個人資料', async () => {
    await boot();
    const players = await Promise.all(Array.from({ length: 20 }, () => guest()));
    expect(new Set(players.map((p) => p.id)).size).toBe(20);
    expect(new Set(players.map((p) => p.token)).size).toBe(20);
    expect(players[0].profile).toMatchObject({ accountType: 'guest', persistent: true, locks: true, records: [] });
    expect(players[0].profile.unlocked.map((u) => u.character).sort()).toEqual([...BASE_CHARACTERS].sort());
    expect(players[0].id).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  });
  it('只能用自己的憑證讀寫自己的資料；知道編號沒有用', async () => {
    await boot();
    const [a, b] = [await guest('甲'), await guest('乙')];
    expect((await call('PATCH', '/me', { token: a.token, body: { id: b.id, name: '改名' } })).profile).toMatchObject({ id: a.id, name: '改名' });
    expect((await call('GET', '/me', { token: b.token })).profile.name).toBe('乙');
    for (const token of [undefined, 'x', b.id, `${a.token}x`]) expect((await call('GET', '/me', { token })).status).toBe(401);
    expect((await call('GET', `/players/${b.id}`, { token: a.token })).status).toBe(404);
  });
  it('設定與選角會保存；未解鎖角色、範圍外的值與空白名稱會被拒絕', async () => {
    await boot();
    const { token } = await guest();
    expect((await call('PATCH', '/me', { token, body: { settings: { volume: 0.2, sensitivity: 99, admin: true }, selectedCharacter: 'thunder_bow_male' } })).profile).toMatchObject({ settings: { volume: 0.2 }, selectedCharacter: 'thunder_bow_male' });
    expect((await call('GET', '/me', { token })).profile.settings).toEqual({ volume: 0.2 });
    expect((await call('PATCH', '/me', { token, body: { selectedCharacter: 'fire_bow_male' } })).error).toBe('locked');
    expect((await call('PATCH', '/me', { token, body: { name: '   ' } })).error).toBe('bad_name');
    expect((await call('PATCH', '/me', { token, raw: '{壞掉' })).status).toBe(400);
  });
  it('恢復碼：在另一個裝置找回同一個玩家；重新產生後舊的失效；登出只影響這個裝置', async () => {
    await boot();
    const a = await guest('甲');
    const { code: first } = await call('POST', '/me/recovery', { token: a.token });
    const { code } = await call('POST', '/me/recovery', { token: a.token });
    expect((await call('POST', '/recover', { body: { code: first } })).error).toBe('bad_code');
    const phone = await call('POST', '/recover', { body: { code: code.toLowerCase().replaceAll('-', ' ') } });
    expect(phone.profile.id).toBe(a.id);
    expect(phone.token).not.toBe(a.token);
    await call('POST', '/logout', { token: a.token });
    expect((await call('GET', '/me', { token: a.token })).status).toBe(401);
    expect((await call('GET', '/me', { token: phone.token })).profile.id).toBe(a.id);
  });
  it('大量建立帳號與猜恢復碼會被限制', async () => {
    await boot({ database: false, limits: { guests: 3, recoveries: 2 } });
    for (let i = 0; i < 3; i++) await guest();
    expect((await call('POST', '/players')).status).toBe(429);
    for (let i = 0; i < 2; i++) await call('POST', '/recover', { body: { code: 'A' } });
    expect((await call('POST', '/recover', { body: { code: 'A' } })).status).toBe(429);
  });
  it('跨網站：只有允許的來源可以使用', async () => {
    await boot({ database: false, origins: ['https://game.example'] });
    const from = (origin) => fetch(`http://127.0.0.1:${server.port}/api/players`, { method: 'POST', headers: { origin } });
    const ok = await from('https://game.example');
    expect([ok.status, ok.headers.get('access-control-allow-origin')]).toEqual([200, 'https://game.example']);
    const bad = await from('https://evil.example');
    expect([bad.status, bad.headers.get('access-control-allow-origin')]).toEqual([403, null]);
  });
});

describe('Boss 挑戰由伺服器裁定', () => {
  it('打贏：伺服器重打得到相同結果，解鎖同一名角色，紀錄保存；重複挑戰不重複發放', async () => {
    await boot();
    const { token } = await guest();
    const win = await challenge(token, { want: 'victory' });
    expect(win.answer.verdict).toEqual({ outcome: 'victory', steps: win.played.steps, unlocked: true, firstClear: true, best: true });
    expect(win.answer.profile.unlocked.map((u) => u.character)).toContain('fire_bow_male');
    // 重送同一場
    const again = await call('POST', `/trials/${win.attempt}?from=0`, { token, raw: win.played.record.slice(0, 500) });
    expect(again.verdict).toMatchObject({ outcome: 'victory', repeated: true });
    // 用剛解鎖的角色再打一次
    const second = await challenge(token, { want: 'victory', character: 'fire_bow_male' });
    expect(second.answer.verdict.unlocked).toBe(false);
    const { profile } = await call('GET', '/me', { token });
    expect(profile.unlocked).toHaveLength(7);
    expect(profile.records.find((r) => r.difficulty === 'hard')).toMatchObject({ stage: 'fire_bow_male', clears: 2, firstCharacter: 'fire_sword_male' });
    expect(server.trials.active).toBe(0);
  }, 90_000);
  it('普通難度打贏只留紀錄，不給角色；困難才給', async () => {
    await boot();
    const { token } = await guest();
    const easy = await challenge(token, { want: 'victory', difficulty: 'normal' });
    expect(easy.answer.verdict).toMatchObject({ outcome: 'victory', unlocked: false, firstClear: true, best: true });
    expect(easy.answer.profile.unlocked).toHaveLength(6);
    expect(easy.answer.profile.records[0]).toMatchObject({ difficulty: 'normal', clears: 1 });
    expect((await call('PATCH', '/me', { token, body: { selectedCharacter: 'fire_bow_male' } })).error).toBe('locked');
    expect((await challenge(token, { want: 'victory' })).answer.verdict.unlocked).toBe(true);
  }, 90_000);
  it('打輸不解鎖，可以重新挑戰，次數會累計', async () => {
    await boot();
    const { token } = await guest();
    const lazy = () => () => createInput(); // 站著不動
    for (let i = 1; i <= 2; i++) {
      const { attempt, seed } = await call('POST', '/trials', { token, body: { stage: 'water_axe_male', difficulty: 'hard', character: 'fire_sword_male', version: HASH } });
      const played = playStage({ stageId: 'water_axe_male', difficulty: 'hard', character: 'fire_sword_male', seed, bot: lazy });
      expect((await upload(token, attempt, played.record)).verdict).toMatchObject({ outcome: 'defeat', unlocked: false });
      const { profile } = await call('GET', '/me', { token });
      expect(profile.unlocked).toHaveLength(6);
      expect(profile.records[0]).toMatchObject({ attempts: i, clears: 0, bestSteps: null });
    }
  }, 90_000);
  it('偽造：別場的紀錄、宣稱勝利、換種子、送別人的挑戰都無效', async () => {
    await boot();
    const [a, b] = [await guest(), await guest()];
    const start = (token, extra) => call('POST', '/trials', { token, body: { stage: 'wind_axe_male', difficulty: 'extreme', character: 'fire_sword_male', version: HASH, ...extra } });
    const mine = await start(a.token, { seed: 1, outcome: 'victory', verdict: { outcome: 'victory' } });
    expect(mine.seed).not.toBe(1);
    expect((await call('POST', `/trials/${mine.attempt}?from=0`, { token: b.token, raw: new Uint8Array(5) })).status).toBe(404);
    const claim = await call('POST', `/trials/${mine.attempt}?from=0`, { token: a.token, raw: JSON.stringify({ outcome: 'victory' }).padEnd(25) });
    expect(claim.verdict).toBeUndefined();
    // 在別的種子上打贏的紀錄，搬到這一場不會成立
    let borrowed;
    for (let seed = 1; !borrowed; seed++) { const r = playStage({ stageId: 'wind_axe_male', difficulty: 'normal', character: 'fire_sword_male', seed }); if (r.outcome === 'victory') borrowed = r; }
    const fresh = await start(a.token);
    const answer = await upload(a.token, fresh.attempt, borrowed.record);
    expect(answer.verdict?.outcome).not.toBe('victory');
    expect((await call('GET', '/me', { token: a.token })).profile.unlocked).toHaveLength(6);
  }, 90_000);
  it('紀錄比實際經過的時間長會被拒絕（不能快轉或事先算好）', async () => {
    await boot({ trialRules: {} });
    const { token } = await guest();
    const { attempt } = await call('POST', '/trials', { token, body: { stage: 'wind_axe_male', difficulty: 'normal', character: 'fire_sword_male', version: HASH } });
    expect((await call('POST', `/trials/${attempt}?from=0`, { token, raw: new Uint8Array(3000 * 5) })).error).toBe('too_fast');
  });
  it('不合法的關卡、難度、角色與版本都不能開始', async () => {
    await boot();
    const { token } = await guest();
    const base = { stage: 'fire_bow_male', difficulty: 'normal', character: 'fire_sword_male', version: HASH };
    for (const [change, error] of [[{ stage: 'fire_sword_male' }, 'no_stage'], [{ stage: '__proto__' }, 'no_stage'], [{ difficulty: 'easy' }, 'no_difficulty'], [{ difficulty: 'constructor' }, 'no_difficulty'], [{ character: 'fire_bow_male' }, 'locked'], [{ character: 'nobody' }, 'locked'], [{ version: 'old' }, 'version']]) {
      expect((await call('POST', '/trials', { token, body: { ...base, ...change } })).error, JSON.stringify(change)).toBe(error);
    }
    expect((await call('POST', '/trials', { body: base })).status).toBe(401);
  });
  it('斷線補送：漏掉或重複的部分會回報目前進度；伺服器重新啟動後從頭補送也能裁定', async () => {
    await boot();
    const { token } = await guest();
    const { attempt, seed } = await call('POST', '/trials', { token, body: { stage: 'fire_bow_male', difficulty: 'normal', character: 'fire_sword_male', version: HASH } });
    const played = playStage({ stageId: 'fire_bow_male', character: 'fire_sword_male', seed });
    const send = (from, to) => call('POST', `/trials/${attempt}?from=${from}`, { token, raw: played.record.slice(from * 5, to * 5) });
    expect(await send(0, 600)).toMatchObject({ have: 600 });
    expect(await send(900, 1200)).toMatchObject({ have: 600 });
    expect(await send(0, 600)).toMatchObject({ have: 600 });
    server.trials.dispose(); // 等同伺服器忘記進行中的重打，資料庫仍在
    expect(await send(600, 1200)).toMatchObject({ have: 0 });
    expect((await upload(token, attempt, played.record)).verdict).toMatchObject({ outcome: played.outcome, steps: played.steps });
  }, 90_000);
  it('資料庫存檔失敗時不會假裝成功，重送後才算數', async () => {
    await boot();
    const { token } = await guest();
    const { store } = server.accounts;
    const real = store.finishAttempt.bind(store);
    store.finishAttempt = () => Promise.reject(new Error('資料庫斷線'));
    const { attempt, played, answer } = await challenge(token, { want: 'victory' });
    expect([answer.status, answer.error]).toEqual([503, 'storage']);
    store.finishAttempt = real;
    expect((await call('GET', '/me', { token })).profile.unlocked).toHaveLength(6);
    expect((await upload(token, attempt, played.record)).verdict).toMatchObject({ outcome: 'victory', unlocked: true });
  }, 90_000);
});

describe('與真人對戰的關係', () => {
  const join = async (account) => {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
    sockets.push(socket);
    const log = [];
    socket.on('message', (d, binary) => !binary && log.push(JSON.parse(d.toString())));
    await new Promise((r) => socket.on('open', r));
    const c = { log, send: (m) => socket.send(JSON.stringify(m)), input: (i) => socket.send(encodeInput(i)), last: (t) => log.filter((m) => m.t === t).at(-1), wait: async (check) => { for (let i = 0; i < 1000; i++) { const r = check(); if (r) return r; await new Promise((ok) => setTimeout(ok, 5)); } throw new Error(`等不到 ${check}；${JSON.stringify(log.slice(-3))}`); } };
    c.send({ t: 'hello', v: PROTOCOL_VERSION, hash: HASH, name: '玩家', account });
    await c.wait(() => c.last('welcome'));
    return c;
  };
  it('有資料庫：未解鎖的角色不能選，解鎖後立刻可以；沒有帳號的人能用基礎角色；結果記入戰績', async () => {
    await boot();
    const { token } = await guest();
    const [a, b] = [await join(token), await join()];
    a.send({ t: 'create' });
    b.send({ t: 'join', code: (await a.wait(() => a.last('room'))).code });
    await a.wait(() => a.last('room').players[1]);
    a.send({ t: 'pick', id: 'fire_bow_male' });
    expect((await a.wait(() => a.last('error'))).code).toBe('locked');
    b.send({ t: 'pick', id: 'fire_bow_male' });
    expect((await b.wait(() => b.last('error'))).code).toBe('locked');
    expect((await challenge(token, { want: 'victory' })).answer.verdict.unlocked).toBe(true);
    a.send({ t: 'pick', id: 'fire_bow_male' });
    a.send({ t: 'ready', on: true });
    b.send({ t: 'pick', id: 'water_pistol_female' });
    b.send({ t: 'ready', on: true });
    expect((await a.wait(() => a.last('start'))).picks).toEqual(['fire_bow_male', 'water_pistol_female']);
    b.send({ t: 'leave' });
    await a.wait(() => a.last('end'));
    await expect.poll(async () => (await call('GET', '/me', { token })).profile.battles).toEqual({ versus: { wins: 1, losses: 0, draws: 0 } });
  }, 90_000);
  it('沒有資料庫：72 名都能選，並明確標示不會永久保存', async () => {
    await boot({ database: false });
    const { token, profile } = await guest();
    expect(profile).toMatchObject({ persistent: false, locks: false });
    const a = await join(token);
    a.send({ t: 'create' });
    await a.wait(() => a.last('room'));
    a.send({ t: 'pick', id: 'fire_bow_male' });
    await a.wait(() => a.last('room').players[0].pick === 'fire_bow_male');
  });
  it('資料庫故障時不擋真人對戰', async () => {
    await boot();
    const { token } = await guest();
    server.accounts.store.findPlayer = () => Promise.reject(new Error('資料庫斷線'));
    const a = await join(token);
    a.send({ t: 'create' });
    await a.wait(() => a.last('room'));
    a.send({ t: 'pick', id: 'fire_bow_male' });
    await a.wait(() => a.last('room').players[0].pick === 'fire_bow_male');
  });
});
