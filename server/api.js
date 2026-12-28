import { ApiError } from './Accounts.js';

const JSON_LIMIT = 4096;
const RECORD_LIMIT = 64 * 1024; // 約 3.6 分鐘的操作；更長就分批送

/** 每個來源位址每小時（或每分鐘）最多幾次；另有全站上限，避免有人大量建立空帳號 */
class RateLimit {
  #hits = new Map();
  constructor(limit, seconds) { Object.assign(this, { limit, ms: seconds * 1000 }); }
  check(key) {
    const now = Date.now();
    const list = (this.#hits.get(key) ?? []).filter((t) => now - t < this.ms);
    if (list.length >= this.limit) throw new ApiError(429, 'slow_down', '操作太頻繁，請稍後再試');
    list.push(now);
    this.#hits.set(key, list);
    if (this.#hits.size > 5000) for (const [k, v] of this.#hits) if (now - v.at(-1) > this.ms) this.#hits.delete(k);
  }
}

async function readBody(req, limit) {
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > limit) throw new ApiError(413, 'too_large', '內容太大');
    parts.push(part);
  }
  return Buffer.concat(parts);
}
async function readJson(req) {
  const text = (await readBody(req, JSON_LIMIT)).toString();
  let value = {};
  try {
    if (text) value = JSON.parse(text);
  } catch { /* 交給下面判斷 */ value = null; }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new ApiError(400, 'bad_json', '內容格式不正確');
  return value;
}

/**
 * /api 底下的帳號與試煉。每個請求都以 Authorization 的憑證決定「我是誰」，
 * 網址與內容都不接受玩家編號，所以無從讀寫別人的資料。
 */
export function createApi({ accounts, trials, origins, log, limits = {} }) {
  const guests = new RateLimit(limits.guests ?? 40, 3600);
  const allGuests = new RateLimit(limits.allGuests ?? 600, 3600);
  const recoveries = new RateLimit(limits.recoveries ?? 10, 600);
  const token = (req) => /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
  const address = (req) => String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress;
  const me = async (req) => {
    const id = await accounts.identify(token(req));
    if (!id) throw new ApiError(401, 'no_player', '沒有登入，或登入已經失效');
    return id;
  };

  const routes = [
    ['POST', /^\/api\/players$/, async (req) => {
      const { name } = await readJson(req);
      guests.check(address(req));
      allGuests.check('all');
      return accounts.createGuest(name);
    }],
    ['GET', /^\/api\/me$/, async (req) => ({ profile: await accounts.profile(await me(req)) })],
    ['PATCH', /^\/api\/me$/, async (req) => { const id = await me(req); return { profile: await accounts.update(id, await readJson(req)) }; }],
    ['POST', /^\/api\/me\/recovery$/, async (req) => { const id = await me(req); recoveries.check(id); return { code: await accounts.createRecovery(id) }; }],
    ['POST', /^\/api\/recover$/, async (req) => { recoveries.check(address(req)); return accounts.recover((await readJson(req)).code); }],
    ['POST', /^\/api\/logout$/, async (req) => { await me(req); await accounts.logout(token(req)); return {}; }],
    ['POST', /^\/api\/trials$/, async (req) => { const id = await me(req); return trials.start(id, await readJson(req)); }],
    ['POST', /^\/api\/trials\/([0-9a-f-]{36})$/, async (req, [, attempt], query) => {
      const id = await me(req);
      const from = Number(query.get('from'));
      if (!Number.isInteger(from) || from < 0) throw new ApiError(400, 'bad_record', '操作紀錄格式不正確');
      const answer = await trials.receive(id, attempt, from, await readBody(req, RECORD_LIMIT));
      return answer.verdict ? { ...answer, profile: await accounts.profile(id) } : answer;
    }],
  ];

  return async (req, res, url) => {
    const { origin } = req.headers;
    // 沒有使用 Cookie，憑證只在標頭裡，其他網站的頁面拿不到
    const allowed = origins.length === 0 ? '*' : origins.includes(origin) ? origin : null;
    const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(allowed && { 'access-control-allow-origin': allowed, vary: 'origin' }) };
    const reply = (status, body) => { res.writeHead(status, headers); res.end(JSON.stringify(body)); };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { ...headers, 'access-control-allow-methods': 'GET, POST, PATCH', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' }).end();
      return;
    }
    try {
      if (origin && origins.length > 0 && !allowed && new URL(origin).host !== req.headers.host) throw new ApiError(403, 'origin', '這個網站不能使用這台伺服器');
      for (const [method, pattern, run] of routes) {
        const match = pattern.exec(url.pathname);
        if (match && method === req.method) return reply(200, await run(req, match, url.searchParams));
      }
      throw new ApiError(404, 'no_route', '找不到');
    } catch (error) {
      if (res.headersSent || res.destroyed) return undefined;
      if (error instanceof ApiError) return reply(error.status, { error: error.code, message: error.message });
      log(`API 發生錯誤 ${req.method} ${url.pathname}：${error.stack}`); // 不記錄憑證與內容
      return reply(503, { error: 'server', message: '伺服器暫時無法處理，請稍後再試' });
    }
  };
}
