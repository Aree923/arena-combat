import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { initPhysics } from '../src/physics/PhysicsWorld.js';
import { Lobby } from './Lobby.js';
import { simulationHash } from './simHash.js';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm' };

/**
 * 對戰伺服器：WebSocket 在 /ws，狀態在 /health；有建置好的 dist 時也一併提供網頁，
 * 所以區域網路或自己的主機只要開這一個程式就能玩。
 */
export async function startServer({ port = 8787, host = '0.0.0.0', rules, origins = [], log = console.log } = {}) {
  await initPhysics();
  const lobby = new Lobby({ rules, hash: simulationHash(), log });
  const http = createServer((req, res) => {
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (path === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, version: lobby.hash, online: lobby.online, rooms: lobby.rooms.size, matches: lobby.stats.matches }));
      return;
    }
    const file = join(DIST, normalize(path === '/' ? '/index.html' : path));
    if (!['GET', 'HEAD'].includes(req.method) || !file.startsWith(DIST.endsWith(sep) ? DIST : DIST + sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('找不到');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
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
  }, 4);

  await new Promise((resolve, reject) => http.once('error', reject).listen(port, host, resolve));
  const address = http.address();
  log(`對戰伺服器已啟動：http://localhost:${address.port}（戰鬥版本 ${lobby.hash}）${existsSync(join(DIST, 'index.html')) ? '' : '；沒有 dist，只提供連線'}`);
  return {
    port: address.port, lobby,
    close: () => new Promise((resolve) => {
      clearInterval(heartbeat);
      clearInterval(loop);
      for (const socket of wss.clients) socket.terminate();
      http.close(resolve);
      http.closeAllConnections();
    }),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const origins = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  // 對戰中斷線可以等多久；同一人整場累計上限為三倍
  const seconds = Number(process.env.RECONNECT_SECONDS);
  const rules = seconds > 0 ? { reconnectSeconds: seconds, reconnectBudget: seconds * 3 } : undefined;
  const server = await startServer({ port: Number(process.env.PORT ?? 8787), origins, rules });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close().then(() => process.exit(0)));
}
