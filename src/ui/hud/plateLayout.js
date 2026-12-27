/**
 * 頭頂名牌的位置計算，不碰 DOM，方便以任意人數測試。
 * 座標為螢幕像素；名牌以「底邊中點」為錨點，對齊角色頭頂。
 */
export const overlaps = (a, b, gap = 0) => a.l < b.r + gap && b.l < a.r + gap && a.t < b.b + gap && b.t < a.b + gap;
export const rectOf = (x, y, w, h) => ({ l: x - w / 2, r: x + w / 2, t: y - h, b: y });
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/**
 * 依序擺放名牌：先擺的不動，後擺的找離頭頂最近的空位（優先往上疊）。
 * 呼叫端讓鎖定目標排第一，其餘依固定順序，名牌才不會每幀互換位置。
 * @param {{id:string,x:number,y:number,w:number,h:number}[]} plates
 * @param {{l:number,t:number,r:number,b:number}} bounds 名牌可以出現的範圍
 * @param {{l:number,t:number,r:number,b:number}[]} [obstacles] 固定的 HUD（玩家資訊、按鈕）
 * @returns {Map<string,{x:number,y:number}>}
 */
export function layoutPlates(plates, bounds, obstacles = [], gap = 4) {
  const taken = [...obstacles];
  const result = new Map();
  for (const { id, x, y, w, h } of plates) {
    const inside = (cx, cy) => ({ x: clamp(cx, bounds.l + w / 2, bounds.r - w / 2), y: clamp(cy, bounds.t + h, bounds.b) });
    const want = inside(x, y);
    const free = (p) => taken.every((r) => !overlaps(rectOf(p.x, p.y, w, h), r, gap));
    let best = want;
    if (!free(want)) {
      const step = gap + 0.5;
      const xs = [want.x, ...taken.flatMap((r) => [r.l - w / 2 - step, r.r + w / 2 + step])];
      const ys = [want.y, ...taken.flatMap((r) => [r.t - step, r.b + h + step])];
      let cost = Infinity;
      for (const cx of xs) for (const cy of ys) {
        const p = inside(cx, cy);
        // 往上疊最自然；往下會蓋到自己的角色，代價最高
        const c = Math.abs(p.x - want.x) * 1.5 + (p.y <= want.y ? want.y - p.y : (p.y - want.y) * 3);
        if (c < cost && free(p)) { best = p; cost = c; }
      }
    }
    result.set(id, best);
    taken.push(rectOf(best.x, best.y, w, h));
  }
  return result;
}

/** 目標不在畫面內時，把名牌放到畫面邊緣，並回傳箭頭要指的角度（0 為右、順時針）。 */
export function edgePoint({ x, y, behind }, bounds) {
  const cx = (bounds.l + bounds.r) / 2;
  const cy = (bounds.t + bounds.b) / 2;
  let dx = x - cx;
  let dy = y - cy;
  if (behind) { dx = -dx; dy = Math.abs(dy); } // 鏡頭後方的投影左右相反，並一律指向下方
  if (!dx && !dy) dy = 1;
  const k = Math.min((bounds.r - cx) / Math.max(1e-6, Math.abs(dx)), (bounds.b - cy) / Math.max(1e-6, Math.abs(dy)));
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
}

/** 世界座標 → 螢幕座標 */
export function toScreen(vector, camera, width, height) {
  const depth = -vector.applyMatrix4(camera.matrixWorldInverse).z;
  vector.applyMatrix4(camera.projectionMatrix);
  return { x: ((vector.x + 1) / 2) * width, y: ((1 - vector.y) / 2) * height, depth, behind: depth <= camera.near };
}
