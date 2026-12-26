const KEY = 'arena-server';
/** GitHub Pages 只能放網頁，那裡的玩家連到這台對戰伺服器（Render，新加坡）；其他主機一律連自己 */
export const PUBLIC_SERVER = 'arena-combat-server.onrender.com';

/** 接受 example.com、https://example.com、ws://1.2.3.4:8787 等寫法，統一成 WebSocket 網址 */
export function normalizeServer(text) {
  const value = String(text ?? '').trim();
  if (!value) return '';
  const local = /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(value.replace(/^\w+:\/\//, ''));
  const full = /^\w+:\/\//.test(value) ? value.replace(/^http/, 'ws') : `${local ? 'ws' : 'wss'}://${value}`;
  try {
    const url = new URL(full);
    if (!['ws:', 'wss:'].includes(url.protocol)) return '';
    if (url.pathname === '/') url.pathname = '/ws';
    return `${url.protocol}//${url.host}${url.pathname}`;
  } catch {
    return '';
  }
}

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/**
 * 對戰伺服器的位置：網址參數 → 玩家自己設定的 → 建置時設定的 → 同一個主機。
 * GitHub Pages 只有靜態檔案，不能當對戰伺服器，改連 PUBLIC_SERVER。直接開檔案時沒有主機，回傳空字串。
 */
export function serverUrl({ search, protocol, host, hostname } = window.location, built = import.meta.env?.VITE_GAME_SERVER) {
  const chosen = normalizeServer(new URLSearchParams(search).get('server')) || normalizeServer(read()) || normalizeServer(built);
  if (chosen) return chosen;
  if (hostname?.endsWith('.github.io')) return normalizeServer(PUBLIC_SERVER);
  if (!host || protocol === 'file:') return '';
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws`;
}

/**
 * 免費方案的伺服器閒置後會休眠，喚醒約需一分鐘。一打開網站就先叫醒，玩家選真人對戰時多半已經好了。
 * 只在網頁和伺服器不同主機時需要；失敗也沒關係，連線時會再試。
 */
export function wakeServer() {
  const url = serverUrl();
  if (!url.startsWith('wss:') || new URL(url).host === window.location.host) return;
  fetch(url.replace(/^wss/, 'https').replace(/\/ws$/, '/health'), { mode: 'no-cors' }).catch(() => {});
}

export function saveServer(text) {
  try {
    if (text) localStorage.setItem(KEY, text);
    else localStorage.removeItem(KEY);
  } catch { /* 不能儲存時只在這次有效 */ }
}
