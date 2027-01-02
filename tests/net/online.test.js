import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { startServer } from '../../server/index.js';
import { DEFAULT_RULES } from '../../server/Lobby.js';
import { Match } from '../../server/Match.js';
import { simulationHash } from '../../server/simHash.js';
import { BattleSimulation } from '../../src/combat/BattleSimulation.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { OnlinePlayback } from '../../src/net/OnlinePlayback.js';
import { PROTOCOL_VERSION, SYNC_EVERY, captureState, cleanName, createInput, decodeTicks, encodeInput } from '../../src/net/protocol.js';
import { createRng } from '../../src/core/math.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';

/** 這裡的玩家是程式寫的客戶端，用真的 WebSocket 連到真的伺服器；不是真人，也不是瀏覽器 */
const HASH = simulationHash();
const IDS = Object.keys(CHARACTER_DATABASE);
const config = (id) => { const [element, weapon, gender] = id.split('_'); return createCharacterConfig({ element, weapon, gender }); };
const press = (...pressed) => ({ ...createInput(), pressed: new Set(pressed) });
let server;
const open = [];
beforeAll(initPhysics);
afterEach(async () => { open.splice(0).forEach((c) => c.socket.terminate()); await server?.close(); server = null; });
/** 預設不倒數，測試才不必每場多等三秒；倒數本身另外測 */
const boot = async (rules) => (server = await startServer({ port: 0, host: '127.0.0.1', rules: { countdownSeconds: 0, ...rules }, log: () => {} }));

async function client(name, { token, hash = HASH } = {}) {
  const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
  socket.binaryType = 'arraybuffer';
  const c = { socket, name, log: [], ticks: [], closed: null };
  open.push(c);
  socket.on('message', (data, binary) => { if (binary) c.ticks.push(...decodeTicks(data)); else c.log.push(JSON.parse(data.toString())); });
  socket.on('close', (code) => (c.closed = code));
  c.send = (m) => socket.send(JSON.stringify(m));
  c.input = (input) => socket.send(encodeInput(input));
  c.last = (t) => c.log.filter((m) => m.t === t).at(-1);
  c.wait = async (check, limit = 5000) => { const end = Date.now() + limit; for (;;) { const r = check(c); if (r) return r; if (Date.now() > end) throw new Error(`${name} 等不到：${check}；最後收到 ${JSON.stringify(c.log.slice(-3))}`); await new Promise((r2) => setTimeout(r2, 5)); } };
  await new Promise((r) => socket.on('open', r));
  c.send({ t: 'hello', v: PROTOCOL_VERSION, hash, name, token });
  await c.wait(() => c.last('welcome') || c.last('error') || c.closed);
  c.token = c.last('welcome')?.token;
  return c;
}
async function duel(a, b, picks = ['fire_sword_male', 'wind_daggers_female']) {
  const rooms = (c) => c.log.filter((m) => m.t === 'room');
  const [seenA, seenB] = [rooms(a).length, rooms(b).length];
  a.send({ t: 'create' });
  const { code } = await a.wait(() => rooms(a)[seenA]);
  b.send({ t: 'join', code });
  await b.wait(() => rooms(b)[seenB]);
  [a, b].forEach((c, i) => { c.send({ t: 'pick', id: picks[i] }); c.send({ t: 'ready', on: true }); });
  await Promise.all([a, b].map((c) => c.wait(() => c.last('start'))));
  return code;
}
const mirror = (c) => { const { picks, side } = c.last('start'); const [playerConfig, enemyConfig] = picks.map(config); return new OnlinePlayback(new BattleSimulation({ playerConfig, enemyConfig, viewpoint: side })); };

describe('房間與配對', () => {
  it('私人房間：代碼加入、狀態同步、滿員與錯誤代碼會被拒絕、離開後可再加入', async () => {
    await boot();
    const [a, b, c] = [await client('甲'), await client('乙'), await client('丙')];
    a.send({ t: 'create' });
    const { code, you } = await a.wait(() => a.last('room'));
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    expect(you).toBe(0);
    c.send({ t: 'join', code: 'ZZZZZ' });
    expect((await c.wait(() => c.last('error'))).code).toBe('no_room');
    b.send({ t: 'join', code: ` ${code.toLowerCase()} ` });
    await a.wait(() => a.last('room').players[1]?.name === '乙');
    c.send({ t: 'join', code });
    expect((await c.wait(() => c.log.filter((m) => m.t === 'error')[1])).code).toBe('room_full');
    // 對手選了誰，準備好之前看不到
    b.send({ t: 'pick', id: 'water_bow_male' });
    await b.wait(() => b.last('room').players[1].pick === 'water_bow_male');
    expect(a.last('room').players[1]).toMatchObject({ pick: null, ready: false });
    b.send({ t: 'ready', on: true });
    await a.wait(() => a.last('room').players[1].ready);
    expect(a.last('room').players[1].pick).toBe('water_bow_male');
    b.send({ t: 'leave' });
    await a.wait(() => a.last('room').players[1] === null);
    c.send({ t: 'join', code });
    await a.wait(() => a.last('room').players[1]?.name === '丙');
  });
  it('沒選角色不能準備；換角色會取消準備；雙方都準備才開始', async () => {
    await boot();
    const [a, b] = [await client('甲'), await client('乙')];
    a.send({ t: 'create' });
    b.send({ t: 'join', code: (await a.wait(() => a.last('room'))).code });
    await b.wait(() => b.last('room'));
    a.send({ t: 'ready', on: true });
    expect((await a.wait(() => a.last('error'))).code).toBe('no_pick');
    a.send({ t: 'pick', id: '不存在' });
    expect((await a.wait(() => a.log.filter((m) => m.t === 'error')[1])).code).toBe('bad_pick');
    a.send({ t: 'pick', id: IDS[0] });
    a.send({ t: 'ready', on: true });
    await a.wait(() => a.last('room').players[0].ready);
    a.send({ t: 'pick', id: IDS[1] });
    await a.wait(() => !a.last('room').players[0].ready);
    b.send({ t: 'pick', id: IDS[1] }); // 可以選同一名角色
    b.send({ t: 'ready', on: true });
    await b.wait(() => b.last('room').players[1].ready);
    expect(a.last('start')).toBeUndefined();
    a.send({ t: 'ready', on: true });
    await a.wait(() => a.last('start'));
    expect(a.last('start')).toMatchObject({ side: 'player', picks: [IDS[1], IDS[1]] });
    expect(b.last('start')?.side ?? (await b.wait(() => b.last('start'))).side).toBe('enemy');
  });
  it('公開配對兩人一組；取消後不會被配到；在房間裡不能再加入別場', async () => {
    await boot();
    const [a, b, c] = [await client('甲'), await client('乙'), await client('丙')];
    a.send({ t: 'quick' });
    await a.wait(() => a.last('queue'));
    a.send({ t: 'quick' }); // 重複按不會和自己配對
    a.send({ t: 'cancel' });
    await a.wait(() => a.last('left'));
    b.send({ t: 'quick' });
    await b.wait(() => b.last('queue'));
    c.send({ t: 'quick' });
    await Promise.all([b, c].map((x) => x.wait(() => x.last('room')?.players.every(Boolean))));
    expect(a.last('room')).toBeUndefined();
    b.send({ t: 'create' });
    expect((await b.wait(() => b.last('error'))).code).toBe('busy');
    expect(server.lobby.rooms.size).toBe(1);
    b.send({ t: 'leave' });
    await c.wait(() => c.last('left')?.reason);
    expect(server.lobby.rooms.size).toBe(0);
  });
  it('同一人重複連線只留最新的；版本不同會被拒絕；名稱會清理', async () => {
    await boot();
    const a = await client('甲');
    a.send({ t: 'create' });
    await a.wait(() => a.last('room'));
    const again = await client('甲', { token: a.token });
    await a.wait(() => a.closed === 4001);
    expect(again.last('welcome')).toMatchObject({ token: a.token, inRoom: true });
    expect(server.lobby.online).toBe(1);
    const old = await client('舊', { hash: 'other' });
    expect(old.log[0]).toMatchObject({ t: 'error', code: 'version' });
    expect(cleanName('  a\u0000b\u202e  <b>  一二三四五六七八九十')).toBe('ab <b> 一二三四五');
    expect(cleanName('   ')).toBe('玩家');
  });
  it('猜代碼與訊息量都有上限', async () => {
    await boot();
    const a = await client('甲');
    for (let i = 0; i < 13; i++) a.send({ t: 'join', code: 'AAAAA' });
    await a.wait(() => a.log.some((m) => m.code === 'slow_down'));
    for (let i = 0; i < 2000; i++) a.input(createInput());
    await a.wait(() => a.closed);
    expect(a.closed).toBe(1008);
  });
});

it('網頁與狀態：HEAD 與 GET 都正常，不能讀到 dist 以外的檔案', async () => {
  await boot();
  const at = (path, method = 'GET') => fetch(`http://127.0.0.1:${server.port}${path}`, { method });
  expect(await (await at('/health')).json()).toMatchObject({ ok: true, version: HASH });
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/..%2fserver/index.js', '/assets/', '/%']) expect((await at(path)).status).toBeGreaterThanOrEqual(400);
  expect((await at('/health', 'HEAD')).status).toBe(200);
});

describe('開戰倒數', () => {
  it('正式規則是三秒', () => expect(DEFAULT_RULES.countdownSeconds).toBe(3));

  it('雙方都載入才開始數；數完才走第一步；倒數時的按鍵不算', async () => {
    await boot({ countdownSeconds: 0.5 });
    const [a, b] = [await client('甲'), await client('乙')];
    await duel(a, b);
    a.send({ t: 'loaded' });
    await new Promise((r) => setTimeout(r, 100));
    expect(a.last('countdown')).toBeUndefined();
    b.send({ t: 'loaded' });
    await Promise.all([a, b].map((c) => c.wait(() => c.last('countdown'))));
    expect(a.last('countdown')).toEqual({ t: 'countdown', seconds: 0.5 });
    a.input(press('attack', 'dodge'));
    await new Promise((r) => setTimeout(r, 250));
    expect([a.ticks.length, b.ticks.length]).toEqual([0, 0]);
    await a.wait(() => a.ticks.length > 5);
    expect(a.ticks[0].tick).toBe(0);
    for (const t of a.ticks) expect([...t.inputs[0].pressed]).toEqual([]);
  });

  it('倒數中斷線：停住，回來後重新數；已經開打後重新連線就不再倒數', async () => {
    await boot({ countdownSeconds: 0.4 });
    const [a, b] = [await client('甲'), await client('乙')];
    await duel(a, b);
    [a, b].forEach((c) => c.send({ t: 'loaded' }));
    await a.wait(() => a.last('countdown'));
    b.socket.terminate();
    await a.wait(() => a.last('foe')?.status === 'lost');
    await new Promise((r) => setTimeout(r, 500));
    expect(a.ticks.length).toBe(0);
    const back = await client('乙', { token: b.token });
    await back.wait(() => back.last('start'));
    back.send({ t: 'loaded' });
    await back.wait(() => back.last('countdown'));
    expect(a.log.filter((m) => m.t === 'countdown')).toHaveLength(2);
    await back.wait(() => back.ticks.length > 5);
    back.socket.terminate();
    await a.wait(() => a.last('foe')?.status === 'lost');
    const again = await client('乙', { token: b.token });
    await again.wait(() => again.last('start'));
    again.send({ t: 'loaded' });
    await again.wait(() => again.ticks.length > 5);
    expect(again.last('countdown')).toBeUndefined();
  });
});

describe('對戰', () => {
  it('打到一方死亡立即結束；雙方收到一致的結果；雙方重現的戰鬥每一次同步都和伺服器相同', async () => {
    await boot();
    const [a, b] = [await client('甲'), await client('乙')];
    await duel(a, b);
    [a, b].forEach((c) => c.send({ t: 'loaded' }));
    server.lobby.rooms.values().next().value.match.simulation.enemy.hp = 700; // 縮短測試；對手 HP 由伺服器決定
    const loop = setInterval(() => { a.input({ ...press('attack', 'skill1'), y: 1 }); b.input({ ...createInput(), y: 0.4 }); }, 16);
    await Promise.all([a, b].map((c) => c.wait(() => c.last('end'), 15000)));
    clearInterval(loop);
    expect(a.last('end')).toMatchObject({ outcome: 'victory', reason: 'ko', names: ['甲', '乙'] });
    expect(b.last('end')).toMatchObject({ outcome: 'defeat', reason: 'ko', tick: a.last('end').tick });
    await new Promise((r) => setTimeout(r, 50));
    for (const c of [a, b]) {
      expect(c.ticks.map((t) => t.tick)).toEqual(c.ticks.map((_, i) => i)); // 一步不漏、順序正確
      expect(c.ticks.length).toBe(c.last('end').tick + 1); // 結束後不再有新的一步
      const view = mirror(c);
      view.simulation.enemy.hp = 700;
      view.finish(c.last('end'));
      view.push(c.ticks);
      while (!view.isOver) view.advance(1 / 60);
      expect(view.corrections).toBe(0);
      expect([view.simulation.player.isAlive, view.simulation.enemy.isAlive]).toEqual([true, false]);
      view.simulation.dispose();
    }
    expect(server.lobby.rooms.size).toBe(0);
    a.send({ t: 'create' }); // 回到大廳後可以再開
    await a.wait(() => a.log.filter((m) => m.t === 'room').at(-1)?.players[1] === null);
  }, 30000);

  it('客戶端改不了 HP、傷害與能量：多餘欄位、偽造訊息、能量不足的大招、打不到的距離都沒有作用', async () => {
    await boot();
    const [a, b] = [await client('甲'), await client('乙')];
    await duel(a, b);
    [a, b].forEach((c) => c.send({ t: 'loaded' }));
    const { match } = server.lobby.rooms.values().next().value;
    const { player, enemy } = match.simulation;
    await a.wait(() => match.tick > 5);
    for (const m of [{ t: 'hit', damage: 9999 }, { t: 'state', hp: 1 }, { t: 'end', winner: 0 }, { t: 'pick', id: IDS[3] }, { t: 'ready', on: true }, { t: 'loaded', hp: 0 }, null, 5, [], { t: 'constructor' }]) a.send(m);
    a.socket.send(new Uint8Array(200).fill(2)); // 冒充伺服器的逐步紀錄
    a.socket.send('不是 JSON');
    const casts = [];
    match.simulation.events.on('skillStarted', (e) => casts.push(e.skill.slot));
    for (let i = 0; i < 20; i++) { a.input({ ...press('attack', 'ultimate'), x: 99, y: -99 }); await new Promise((r) => setTimeout(r, 16)); }
    expect(casts).toEqual([]); // 沒有能量
    expect(enemy.hp).toBe(enemy.stats.maxHp); // 距離 12 公尺，揮空
    // 普攻本身會往前衝，比走路快；放開攻擊、等收招後再量移動速度，慢機器上才不會剛好量到前衝
    const speed = () => Math.hypot(player.velocity.x, player.velocity.z);
    for (let i = 0; i < 300 && (player.attack || speed() < 1); i++) { a.input({ ...press(), x: 99, y: -99 }); await new Promise((r) => setTimeout(r, 16)); }
    expect(player.attack).toBeFalsy();
    expect(speed()).toBeGreaterThan(1); // 確實在移動
    expect(speed()).toBeLessThanOrEqual(player.stats.moveSpeed + 0.01);
    expect(player.config.id).toBe('fire_sword_male');
    expect(match.ended).toBe(false);
    expect(a.closed).toBeNull();
  }, 20000);

  it('按住技能鍵不會無視冷卻', async () => {
    const match = new Match({ picks: ['fire_sword_male', 'wind_daggers_female'], onTick: () => {}, onEnd: () => {} });
    match.running = true;
    let casts = 0;
    match.simulation.events.on('skillStarted', (e) => (casts += e.skill.slot === 'skill2'));
    const { cooldown } = match.simulation.player.skills.skills.skill2;
    for (let i = 0; i < Math.floor(cooldown * 60) - 10; i++) { match.setInput(0, press('skill2')); match.advance(1 / 60 + 1e-9); }
    expect(casts).toBe(1);
    match.dispose();
  });

  it('沒有時間限制：雙方都不動 40 分鐘仍在進行', () => {
    const match = new Match({ picks: [IDS[0], IDS[40]], onTick: () => {}, onEnd: () => { throw new Error('不該結束'); } });
    match.running = true;
    for (let i = 0; i < 40 * 60 * 60; i++) match.advance(1 / 60 + 1e-9);
    expect(match.tick).toBeGreaterThan(143_000);
    expect(match.ended).toBe(false);
    match.dispose();
  }, 60000);

  it('同一步同時倒下是平手', () => {
    let end;
    const match = new Match({ picks: [IDS[0], IDS[1]], onTick: () => {}, onEnd: (r) => (end = r) });
    match.running = true;
    match.simulation.controllers.push({ update: () => match.simulation.characters.forEach((c) => c.receiveTick(1e9)) });
    match.advance(1 / 60 + 1e-9);
    expect(end).toMatchObject({ winner: null, reason: 'ko' });
    match.dispose();
  });
});

describe('斷線與重連', () => {
  it('斷線時暫停並通知對手；用同一身分回來會補上整場紀錄，狀態一致後繼續', async () => {
    await boot();
    const [a, b] = [await client('甲'), await client('乙')];
    await duel(a, b);
    [a, b].forEach((c) => c.send({ t: 'loaded' }));
    const loop = setInterval(() => { for (const c of [a, b]) if (c.socket.readyState === 1) c.input({ ...press('attack', 'skill1', 'skill2'), y: 1 }); }, 16);
    const { match } = server.lobby.rooms.values().next().value;
    await a.wait(() => match.tick > 200, 10000);
    b.socket.terminate();
    expect(await a.wait(() => a.last('foe')?.status === 'lost' && a.last('foe'))).toMatchObject({ seconds: 30 });
    const paused = match.tick;
    await new Promise((r) => setTimeout(r, 200));
    expect(match.tick).toBe(paused);
    const back = await client('乙', { token: b.token });
    expect(await back.wait(() => back.last('start'))).toMatchObject({ side: 'enemy', resumeFrom: paused });
    expect(match.tick).toBe(paused); // 載入完成前不繼續
    back.send({ t: 'loaded' });
    await back.wait(() => match.tick > paused + 60);
    clearInterval(loop);
    expect(back.ticks[0].tick).toBe(0);
    match.running = false;
    await new Promise((r) => setTimeout(r, 60));
    const view = mirror(back);
    view.push(back.ticks);
    while (view.buffered) view.advance(1 / 60);
    expect(view.corrections).toBe(0);
    expect(view.simulation.characters.map(captureState)).toEqual(match.simulation.characters.map(captureState));
    view.simulation.dispose();
  }, 30000);

  it('逾時沒回來判負；之後才連上的人也會知道結果；離開等於認輸', async () => {
    await boot({ reconnectSeconds: 0.3 });
    const [a, b] = [await client('甲'), await client('乙')];
    await duel(a, b);
    [a, b].forEach((c) => c.send({ t: 'loaded' }));
    b.socket.terminate();
    expect(await a.wait(() => a.last('end'))).toMatchObject({ outcome: 'victory', reason: 'disconnect' });
    const late = await client('乙', { token: b.token });
    expect(await late.wait(() => late.last('end'))).toMatchObject({ outcome: 'defeat', reason: 'disconnect' });
    await duel(a, late);
    await a.wait(() => a.log.filter((m) => m.t === 'start').length === 2);
    [a, late].forEach((c) => c.send({ t: 'loaded' }));
    a.send({ t: 'leave' });
    await late.wait(() => late.last('end').reason === 'left');
    expect(late.last('end').outcome).toBe('victory');
    expect(a.last('end').outcome).toBe('defeat');
  }, 20000);
});

describe('畫面端重現', () => {
  /** 兩名角色都亂按，產生一場涵蓋各種招式的紀錄 */
  const record = (picks, seconds, seed) => {
    const messages = [];
    let end = null;
    const match = new Match({ picks, onTick: (m) => messages.push(...decodeTicks(m.buffer.slice(m.byteOffset, m.byteOffset + m.length))), onEnd: (r) => (end = r) });
    match.running = true;
    const random = createRng(seed);
    const keys = ['attack', 'attack', 'attack', 'dodge', 'skill1', 'skill2', 'ultimate'];
    for (let i = 0; i < seconds * 60 && !end; i++) {
      for (const side of [0, 1]) if (random() < 0.3) match.setInput(side, { x: random() * 2 - 1, y: random() * 1.4 - 0.2, yaw: 0, pressed: new Set(random() < 0.5 ? [keys[Math.floor(random() * keys.length)]] : []), hold: random() < 0.1 });
      match.advance(1 / 60 + 1e-9);
    }
    const final = match.simulation.characters.map(captureState);
    match.dispose();
    return { messages, end, final };
  };
  const replay = (picks, { messages, end }, disturb) => {
    const [playerConfig, enemyConfig] = picks.map(config);
    const view = new OnlinePlayback(new BattleSimulation({ playerConfig, enemyConfig }));
    if (end) view.finish({ ...end, outcome: end.winner === null ? 'draw' : end.winner === 0 ? 'victory' : 'defeat', you: 0 });
    for (const m of messages) { view.push([m]); disturb?.(view, m.tick); view.advance(1 / 60 + 1e-6); }
    while (view.buffered) view.advance(1 / 60);
    return view;
  };

  it('72 名角色全部上場：雙方的重現都和伺服器完全相同，不需要任何修正', () => {
    for (let i = 0; i < 36; i++) {
      const picks = [IDS[i], IDS[36 + ((i * 5 + 1) % 36)]];
      const match = record(picks, 25, i + 1);
      const view = replay(picks, match);
      expect(view.corrections, picks.join(' vs ')).toBe(0);
      if (!match.end) expect(view.simulation.characters.map(captureState)).toEqual(match.final);
      view.simulation.dispose();
    }
  }, 120000);

  it('兩名艾莉絲對打：分身的數量、位置、血量與大招的隨機落點，雙方都和伺服器相同', () => {
    const picks = ['physical_sword_female', 'physical_sword_female'];
    const shape = (sim) => sim.clones.list.map(({ id, hp, position, age }) => ({ id, hp, age, ...position }));
    let most = 0;
    for (const seed of [3, 4, 5]) {
      const match = record(picks, 40, seed);
      const view = replay(picks, match, (v) => (most = Math.max(most, v.simulation.clones.list.length)));
      const again = replay(picks, match);
      expect(view.corrections).toBe(0);
      expect(shape(view.simulation)).toEqual(shape(again.simulation));
      if (!match.end) expect(view.simulation.characters.map(captureState)).toEqual(match.final);
      view.simulation.dispose();
      again.simulation.dispose();
    }
    expect(most).toBeGreaterThan(4);
  }, 60000);

  it('就算畫面端算出不同的數值（模擬不同瀏覽器的誤差），HP 與位置每 0.1 秒會被拉回伺服器的結果，且不會自行判定死亡', () => {
    const picks = ['earth_greatsword_male', 'thunder_daggers_female'];
    const match = record(picks, 60, 9);
    let worst = 0;
    const byTick = new Map(match.messages.filter((m) => m.states).map((m) => [m.tick, m.states]));
    const view = replay(picks, match, (v, tick) => {
      const truth = byTick.get(v.tick - 1);
      if (truth) worst = Math.max(worst, ...v.simulation.characters.map((c, i) => (c.isAlive && truth[i].values[6] > 0 ? Math.abs(c.hp - truth[i].values[6]) : 0)));
      if (tick % 50 === 7) { v.simulation.player.position.x += 0.2; v.simulation.enemy.hp = 1; v.simulation.player.skills.energy = 0; }
    });
    expect(view.corrections).toBeGreaterThan(20);
    expect(worst).toBeLessThan(0.01);
    if (!match.end) expect(view.simulation.characters.every((c) => c.isAlive)).toBe(true);
    view.simulation.dispose();
  }, 60000);

  it('紀錄有缺口時不會播下去；重複收到的會略過', () => {
    const picks = [IDS[2], IDS[50]];
    const { messages } = record(picks, 1, 4);
    const view = replay(picks, { messages: messages.slice(0, 20), end: null });
    expect(view.push([messages[21]])).toBe(false);
    expect(view.buffered).toBe(0);
    expect(view.push(messages.slice(0, 30))).toBe(true);
    expect(view.buffered).toBe(10);
    view.simulation.dispose();
  });

  it('封包忽快忽慢、一次來一整批，仍依序播完，不會跳步', () => {
    const picks = [IDS[5], IDS[60]];
    const { messages } = record(picks, 20, 3);
    const [playerConfig, enemyConfig] = picks.map(config);
    const view = new OnlinePlayback(new BattleSimulation({ playerConfig, enemyConfig }));
    const random = createRng(8);
    let sent = 0;
    let time = 0;
    let previous = null;
    let jump = 0;
    let frozen = 0;
    while (view.tick < messages.length) {
      time += 1 / 60;
      if (random() < 0.55 || sent < time * 60 - 8) while (sent < Math.min(messages.length, time * 60)) view.push([messages[sent++]]);
      const alpha = view.advance(1 / 60);
      const { previousPosition: p, position: q } = view.simulation.player;
      const x = p.x + (q.x - p.x) * alpha;
      const z = p.z + (q.z - p.z) * alpha;
      if (previous) jump = Math.max(jump, Math.hypot(x - previous.x, z - previous.z));
      if (view.starving) frozen += 1;
      previous = { x, z };
      if (time > 60) throw new Error('沒有播完');
    }
    expect(jump).toBeLessThan(0.75); // 閃避最快約每幀 0.55 公尺；沒有瞬間移位
    expect(frozen / (time * 60)).toBeLessThan(0.08);
    expect(messages.filter((m) => m.states).length).toBe(Math.ceil(messages.length / SYNC_EVERY));
    view.simulation.dispose();
  }, 30000);
});
