import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { initPhysics } from '../src/physics/PhysicsWorld.js';
import { Accounts } from './Accounts.js';
import { Lobby } from './Lobby.js';
import { Trials } from './Trials.js';
import { createApi } from './api.js';
import { simulationHash } from './simHash.js';
import { MemoryStore } from './store/MemoryStore.js';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };

/**
 * 對戰伺服器：WebSocket 在 /ws，狀態在 /health；有建置好的 dist 時也一併提供網頁，
 * 所以區域網路或自己的主機只要開這一個程式就能玩。帳號與試煉在 /api。
 */
export async function startServer({ port = 8787, host = '0.0.0.0', rules, trialRules, limits, store = new MemoryStore(), origins = [], log = console.log } = {}) {
  await initPhysics();
  const hash = simulationHash();
  const accounts = new Accounts(store);
  const lobby = new Lobby({ rules, hash, log, accounts });
  const trials = new Trials({ accounts, version: hash, rules: trialRules, log });
  const api = createApi({ accounts, trials, origins, log, limits });
  const http = createServer((req, res) => {
    let url;
    let path;
    try {
      url = new URL(req.url, 'http://x');
      path = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (path.startsWith('/api/')) {
      api(req, res, url);
      return;
    }
    if (path === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, version: lobby.hash, online: lobby.online, rooms: lobby.rooms.size, matches: lobby.stats.matches, trials: trials.active, saves: store.persistent ? 'database' : 'memory', schema: store.version }));
      return;
    }
    const file = join(DIST, normalize(path === '/' ? '/index.html' : path));
    if (!['GET', 'HEAD'].includes(req.method) || !file.startsWith(DIST.endsWith(sep) ? DIST : DIST + sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('找不到');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': /^\/(assets|models)\//.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache' });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).pipe(res);
  });

  const wss = new WebSocketServer({
    server: http, path: '/ws', maxPayload: 1024, perMessageDeflate: false,
    // 有設定允許的網站時，其他網站的頁面不能連進來
    verifyClient: ({ origin }) => origins.length === 0 || origins.includes(origin),
  });
  wss.on('connection', (socket, request) => {
    request.socket.setNoDelay(true); // 每一步都立刻送出，不等湊滿封包
    const link = lobby.connect(socket);
    socket.alive = true;
    socket.on('pong', () => (socket.alive = true));
    socket.on('message', (data, isBinary) => link.message(data, isBinary));
    socket.on('close', () => link.close());
    socket.on('error', () => socket.terminate());
  });
  // 網路無聲斷掉時不會收到 close，靠心跳發現
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.alive) socket.terminate();
      else {
        socket.alive = false;
        socket.ping();
      }
    }
  }, lobby.rules.heartbeatSeconds * 1000);

  let last = performance.now();
  const loop = setInterval(() => {
    const now = performance.now();
    lobby.advance((now - last) / 1000);
    last = now;
    trials.advance();
  }, 4);

  await new Promise((resolve, reject) => http.once('error', reject).listen(port, host, resolve));
  const address = http.address();
  log(`對戰伺服器已啟動：http://localhost:${address.port}（戰鬥版本 ${lobby.hash}）${existsSync(join(DIST, 'index.html')) ? '' : '；沒有 dist，只提供連線'}`);
  return {
    port: address.port, lobby, accounts, trials,
    close: () => new Promise((resolve) => {
      clearInterval(heartbeat);
      clearInterval(loop);
      for (const socket of wss.clients) socket.terminate();
      trials.dispose();
      http.close(() => store.close().then(resolve, resolve));
      http.closeAllConnections();
    }),
  };
}

/**
 * 有設定 DATABASE_URL 就一定要連上才啟動：連不上時改用記憶體，玩家會以為進度不見了。
 * 啟動失敗時，Render 會保留上一版繼續服務。
 */
async function openStore(url) {
  if (!url) return new MemoryStore();
  const { PostgresStore } = await import('./store/PostgresStore.js');
  return PostgresStore.open(url);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const origins = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  // 對戰中斷線可以等多久；同一人整場累計上限為三倍
  const seconds = Number(process.env.RECONNECT_SECONDS);
  const rules = seconds > 0 ? { reconnectSeconds: seconds, reconnectBudget: seconds * 3 } : undefined;
  let store;
  try {
    store = await openStore(process.env.DATABASE_URL?.trim());
  } catch (error) {
    console.error(`無法使用資料庫，伺服器沒有啟動：${error.message}`); // 不印出連線字串
    process.exit(1);
  }
  console.log(store.persistent ? `玩家資料：資料庫（版本 ${store.version}）` : '玩家資料：只在記憶體，重新啟動就會清空。要永久保存請設定 DATABASE_URL');
  const server = await startServer({ port: Number(process.env.PORT ?? 8787), origins, rules, store });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close().then(() => process.exit(0)));
}
