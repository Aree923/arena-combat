const KEY = 'arena-server';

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
 * GitHub Pages 只有靜態檔案，不能當對戰伺服器，所以沒有設定時回傳空字串。
 */
export function serverUrl({ search, protocol, host, hostname } = window.location, built = import.meta.env?.VITE_GAME_SERVER) {
  const chosen = normalizeServer(new URLSearchParams(search).get('server')) || normalizeServer(read()) || normalizeServer(built);
  if (chosen) return chosen;
  if (!host || hostname.endsWith('.github.io') || protocol === 'file:') return '';
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws`;
}

export function saveServer(text) {
  try {
    if (text) localStorage.setItem(KEY, text);
    else localStorage.removeItem(KEY);
  } catch { /* 不能儲存時只在這次有效 */ }
}
