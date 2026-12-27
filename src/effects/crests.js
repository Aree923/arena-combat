import * as THREE from 'three';

/**
 * 角色徽記：以線條即時繪製，沒有外部圖檔。座標為 [-1, 1]，y 向上；圖案在半徑 0.6 以內，外框在 0.68 到 0.95。
 * k 為繪圖工具：line 折線、fill 填滿、ring 圓、dot 圓點、arc 圓弧。
 */
const TAU = Math.PI * 2;
const polar = (n, r, offset = Math.PI / 2) => Array.from({ length: n }, (_, i) => [Math.cos(offset + (i / n) * TAU) * r, Math.sin(offset + (i / n) * TAU) * r]);
const star = (n, outer, inner) => polar(n * 2, 1).map(([x, y], i) => (i % 2 ? [x * inner, y * inner] : [x * outer, y * outer]));
const flip = (points) => points.map(([x, y]) => [-x, y]);
const both = (k, points, how = 'fill') => { k[how](points); k[how](flip(points)); };
const turn = (points, a, dx = 0, dy = 0) => points.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a) + dx, x * Math.sin(a) + y * Math.cos(a) + dy]);
const bow = (r, from, to, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** 月牙：外弧減內弧 */
/** 月牙：半徑 r 的圓被偏移 dx 的圓咬掉一口，兩個尖角落在兩圓的交點上 */
const moon = (r, dx) => {
  const inner = r * 0.84;
  const x = (r * r - inner * inner + dx * dx) / (2 * dx);
  const a = Math.acos(Math.min(1, x / r));
  const b = Math.acos(Math.max(-1, Math.min(1, (x - dx) / inner)));
  const arc = (radius, from, to, shift) => Array.from({ length: 19 }, (_, i) => { const k = from + ((to - from) * i) / 18; return [shift + Math.cos(k) * radius, Math.sin(k) * radius]; });
  return [...arc(r, a, TAU - a, 0), ...arc(inner, TAU - b, b, dx)];
};

export const GLYPHS = {
  flame: (k) => { k.fill([[0, 0.6], [0.2, 0.25], [0.32, 0.36], [0.42, -0.1], [0.28, -0.45], [0, -0.58], [-0.28, -0.45], [-0.42, -0.1], [-0.2, 0.12]]); k.cut([[0.02, 0.1], [0.16, -0.2], [0, -0.42], [-0.16, -0.22]]); },
  feather: (k) => { k.fill([[0.42, 0.58], [0.3, 0], [-0.1, -0.36], [-0.3, -0.18], [-0.06, 0.32]]); k.line([[-0.46, -0.58], [0.3, 0.42]]); k.cutLine([[0.02, -0.02], [0.22, 0.3]]); },
  mountain: (k) => { k.fill([[-0.6, -0.42], [-0.12, 0.5], [0.12, 0.12], [0.26, 0.28], [0.6, -0.42]]); k.cut([[-0.12, 0.5], [0.01, 0.28], [-0.1, 0.18], [-0.22, 0.28]]); k.line([[-0.6, -0.54], [0.6, -0.54]]); },
  eclipse: (k) => { k.ring(0, 0, 0.5); k.dot(0, 0, 0.36); k.fill(moon(0.6, 0.3)); },
  sun: (k) => { k.dot(0, 0, 0.26); polar(8, 1).forEach(([x, y]) => k.fill([[x * 0.34 - y * 0.08, y * 0.34 + x * 0.08], [x * 0.6, y * 0.6], [x * 0.34 + y * 0.08, y * 0.34 - x * 0.08]])); },
  chain: (k) => { for (const [x, y] of [[-0.28, 0.28], [0, 0], [0.28, -0.28]]) k.line([...bow(0.2, 0, TAU, 18)].map(([a, b]) => [a + x, b + y])); },
  crescents: (k) => { k.fill(moon(0.56, 0.16).map(([x, y]) => [x - 0.04, y])); k.fill(moon(0.32, 0.1).map(([x, y]) => [-x + 0.06, y])); },
  wings: (k) => { for (const [a, r] of [[0.75, 0.62], [0.3, 0.56], [-0.18, 0.44]]) both(k, turn([[0.08, 0], [r * 0.5, 0.13], [r, 0], [r * 0.5, -0.05]], a)); k.dot(0, 0, 0.09); },
  ribbon: (k) => { both(k, [[0.04, 0.04], [0.56, 0.36], [0.5, -0.12]]); both(k, [[0.02, -0.04], [0.36, -0.58], [0.14, -0.5]]); k.dot(0, 0, 0.1); },
  atom: (k) => { for (const a of [0, 1.047, 2.094]) k.line(turn(bow(1, 0, TAU, 28).map(([x, y]) => [x * 0.58, y * 0.2]), a)); k.dot(0, 0, 0.11); },
  gem: (k) => { k.line([[-0.36, 0.36], [0.36, 0.36], [0.56, 0.08], [0, -0.56], [-0.56, 0.08], [-0.36, 0.36]]); k.line([[-0.56, 0.08], [0.56, 0.08]]); k.line([[-0.36, 0.36], [-0.16, 0.08], [0, -0.56], [0.16, 0.08], [0.36, 0.36]]); },
  claw: (k) => { for (const x of [-0.34, 0, 0.34]) k.fill([[x + 0.18, 0.56], [x + 0.02, 0], [x - 0.22, -0.56], [x - 0.12, 0.05]]); },
  fan: (k) => { for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) k.fill(turn([[-0.04, -0.42], [-0.13, 0.54], [0.13, 0.54], [0.04, -0.42]], a, 0, -0.06).map(([x, y]) => [x * 0.9, y * 0.95])); },
  slashes: (k) => { for (const [x, l] of [[-0.3, 0.46], [0, 0.6], [0.3, 0.46]]) k.fill([[x + 0.3, l], [x + 0.03, -0.04], [x - 0.3, -l], [x - 0.05, 0.04]]); },
  spiral: (k) => k.line(Array.from({ length: 44 }, (_, i) => { const a = i * 0.3; const r = 0.06 + i * 0.0122; return [Math.cos(a) * r, Math.sin(a) * r]; })),
  gear: (k) => { polar(8, 0.48).forEach(([x, y]) => k.dot(x, y, 0.11)); k.dot(0, 0, 0.44); k.cutDot(0, 0, 0.2); },
  bell: (k) => { k.fill([[-0.1, 0.44], [0.1, 0.44], [0.3, 0.16], [0.36, -0.24], [0.5, -0.36], [-0.5, -0.36], [-0.36, -0.24], [-0.3, 0.16]]); k.dot(0, -0.48, 0.1); k.ring(0, 0.52, 0.08); },
  twin: (k) => { k.fill(moon(0.56, 0.24).map(([x, y]) => [-x * 0.9 + 0.12, y])); k.dot(0.2, 0.2, 0.13); k.ring(0.24, -0.24, 0.13); },
  star5: (k) => k.fill(star(5, 0.6, 0.24)),
  anchor: (k) => { k.ring(0, 0.46, 0.12); k.line([[0, 0.34], [0, -0.54]]); k.line([[-0.26, 0.18], [0.26, 0.18]]); k.line(bow(0.48, Math.PI * 1.08, Math.PI * 1.92).map(([x, y]) => [x, y - 0.08])); },
  sword: (k) => { k.fill([[0, 0.62], [0.11, 0.42], [0.08, -0.18], [-0.08, -0.18], [-0.11, 0.42]]); k.line([[-0.3, -0.24], [0.3, -0.24]]); k.line([[0, -0.24], [0, -0.52]]); k.dot(0, -0.56, 0.07); },
  bird: (k) => { both(k, [[0, 0.06], [0.24, 0.34], [0.62, 0.3], [0.34, 0.06], [0.1, -0.12]]); k.fill([[0, 0.3], [0.1, 0], [0.2, -0.54], [0, -0.36], [-0.2, -0.54], [-0.1, 0]]); },
  hammer: (k) => { k.fill([[-0.46, 0.5], [0.46, 0.5], [0.46, 0.1], [-0.46, 0.1]]); k.fill([[-0.07, 0.1], [0.07, 0.1], [0.07, -0.58], [-0.07, -0.58]]); k.cutLine([[-0.24, 0.5], [-0.24, 0.1]]); k.cutLine([[0.24, 0.5], [0.24, 0.1]]); },
  dagger: (k) => { for (const a of [0.62, -0.62]) { k.fill(turn([[0, 0.62], [0.09, 0.3], [0.06, -0.24], [-0.06, -0.24], [-0.09, 0.3]], a)); k.line(turn([[-0.16, -0.28], [0.16, -0.28]], a)); } },
  circuit: (k) => { k.line([[-0.24, -0.24], [0.24, -0.24], [0.24, 0.24], [-0.24, 0.24], [-0.24, -0.24]]); for (const a of [0, 1, 2, 3]) for (const x of [-0.12, 0.12]) { k.line(turn([[x, 0.24], [x, 0.44]], a * Math.PI / 2)); const [[px, py]] = turn([[x, 0.5]], a * Math.PI / 2); k.dot(px, py, 0.05); } },
  bars: (k) => { for (const x of [-0.36, -0.12, 0.12, 0.36]) k.line([[x, 0.5], [x, -0.5]]); k.line([[-0.52, 0.4], [0.52, 0.4]]); k.line([[-0.52, -0.4], [0.52, -0.4]]); },
  crown: (k) => { k.fill([[-0.54, 0.34], [-0.26, 0], [0, 0.5], [0.26, 0], [0.54, 0.34], [0.42, -0.3], [-0.42, -0.3]]); k.line([[-0.42, -0.44], [0.42, -0.44]]); },
  bolt: (k) => k.fill([[0.16, 0.62], [-0.32, -0.06], [-0.02, -0.06], [-0.18, -0.62], [0.34, 0.12], [0.04, 0.12]]),
  star4: (k) => { k.fill(star(4, 0.62, 0.16)); k.line(polar(4, 0.36, Math.PI / 4).concat([polar(4, 0.36, Math.PI / 4)[0]])); },
  wave: (k) => { for (const y of [0.26, -0.04, -0.34]) k.line(Array.from({ length: 25 }, (_, i) => [-0.56 + (i / 24) * 1.12, y + Math.sin((i / 24) * TAU * 2) * 0.11])); },
  mirror: (k) => { k.line(bow(1, 0, TAU, 28).map(([x, y]) => [x * 0.34, y * 0.44 + 0.12])); k.line([[0, -0.32], [0, -0.6]]); k.line([[-0.14, 0.02], [0.1, 0.34]]); k.line([[-0.02, -0.06], [0.16, 0.18]]); },
  trident: (k) => { k.line([[0, 0.6], [0, -0.6]]); k.line([[-0.34, 0.5], [-0.34, 0.12], [0.34, 0.12], [0.34, 0.5]]); for (const x of [-0.34, 0, 0.34]) k.fill([[x, 0.64], [x + 0.1, 0.42], [x - 0.1, 0.42]]); },
  swallow: (k) => { k.fill([[-0.6, 0.3], [-0.1, 0.12], [0.16, 0.4], [0.56, 0.5], [0.26, 0.1], [0.3, -0.2], [0.1, -0.1], [-0.2, -0.56], [-0.12, -0.1]]); },
  umbrella: (k) => { k.fill([...bow(0.56, 0, Math.PI, 16), [-0.28, 0.12], [0, 0], [0.28, 0.12]]); k.line([[0, 0], [0, -0.46], [0.08, -0.56], [0.2, -0.46]]); },
  icicle: (k) => { for (const [x, l] of [[-0.42, 0.62], [-0.14, 1.06], [0.14, 0.78], [0.42, 0.5]]) k.fill([[x - 0.13, 0.5], [x + 0.13, 0.5], [x, 0.5 - l]]); },
  prism: (k) => { k.line([[0, 0.54], [0.52, -0.36], [-0.52, -0.36], [0, 0.54]]); k.line([[-0.6, 0.04], [-0.2, 0.1]]); for (const y of [0.24, 0.06, -0.12]) k.line([[0.2, 0.08], [0.6, y]]); },
  shell: (k) => { for (const a of [-1, -0.5, 0, 0.5, 1]) k.line([[0, -0.46], [Math.sin(a) * 0.6, Math.cos(a) * 0.6 - 0.06]]); k.line(bow(0.6, 0.55, Math.PI - 0.55).map(([x, y]) => [x, y - 0.06])); k.dot(0, -0.48, 0.1); },
  mask: (k) => { k.fill([[-0.6, 0.24], [-0.2, 0.18], [0, 0.08], [0.2, 0.18], [0.6, 0.24], [0.44, -0.16], [0.16, -0.24], [0, -0.1], [-0.16, -0.24], [-0.44, -0.16]]); k.cutDot(-0.27, 0.01, 0.1); k.cutDot(0.27, 0.01, 0.1); },
  drop: (k) => { k.fill([[0, 0.62], [0.2, 0.2], [0.34, -0.12], [0.26, -0.42], [0, -0.54], [-0.26, -0.42], [-0.34, -0.12], [-0.2, 0.2]]); k.cut(star(5, 0.2, 0.08).map(([x, y]) => [x, y - 0.16])); },
  snow: (k) => { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.line(turn([[0, 0], [0, 0.6]], a)); k.line(turn([[-0.15, 0.5], [0, 0.34], [0.15, 0.5]], a)); } },
  tower: (k) => { k.fill([[-0.42, 0.52], [-0.24, 0.52], [-0.24, 0.36], [-0.09, 0.36], [-0.09, 0.52], [0.09, 0.52], [0.09, 0.36], [0.24, 0.36], [0.24, 0.52], [0.42, 0.52], [0.36, -0.54], [-0.36, -0.54]]); k.cut([[-0.1, -0.54], [-0.1, -0.2], [0, -0.08], [0.1, -0.2], [0.1, -0.54]]); },
  crystals: (k) => { for (const [a, l] of [[0.6, 0.4], [0, 0.62], [-0.6, 0.4]]) k.fill(turn([[0, l + 0.4], [0.12, l + 0.16], [0.1, 0], [-0.1, 0], [-0.12, l + 0.16]], a, 0, -0.42)); },
  coin: (k) => { k.ring(0, 0, 0.54); k.ring(0, 0, 0.42); k.fill([[0, 0.24], [0.24, 0], [0, -0.24], [-0.24, 0]]); },
  crack: (k) => { for (const [a, b] of [[0.2, 0.4], [1.7, 0.6], [2.9, 0.5], [4.1, 0.62], [5.3, 0.44]]) k.line(turn([[0, 0], [0.07, b * 0.4], [-0.06, b * 0.66], [0.02, b]], a)); k.dot(0, 0, 0.12); },
  flower: (k) => { polar(5, 0.33).forEach(([x, y]) => k.dot(x, y, 0.2)); k.cutDot(0, 0, 0.16); k.dot(0, 0, 0.1); },
  leaf: (k) => { k.fill([[0, 0.6], [0.32, 0.2], [0.3, -0.2], [0, -0.46], [-0.3, -0.2], [-0.32, 0.2]]); k.cutLine([[0, 0.42], [0, -0.46]]); k.line([[0, -0.46], [0, -0.62]]); },
  arrows: (k) => { polar(8, 1).forEach(([x, y], i) => { const r = i % 2 ? 0.44 : 0.6; k.line([[x * 0.12, y * 0.12], [x * r, y * r]]); k.fill([[x * r - y * 0.09, y * r + x * 0.09], [x * (r + 0.12), y * (r + 0.12)], [x * r + y * 0.09, y * r - x * 0.09]]); }); },
  cross: (k) => { for (const a of [Math.PI / 4, -Math.PI / 4]) k.fill(turn([[-0.12, 0.6], [0.12, 0.6], [0.12, -0.6], [-0.12, -0.6]], a)); },
  eye: (k) => { k.line([...bow(0.7, 0.62, Math.PI - 0.62).map(([x, y]) => [x, y - 0.4]), ...bow(0.7, Math.PI + 0.62, TAU - 0.62).map(([x, y]) => [x, y + 0.4]), [0.57, 0]]); k.dot(0, 0, 0.17); },
  banner: (k) => { k.line([[-0.36, 0.6], [-0.36, -0.6]]); k.fill([[-0.3, 0.54], [0.54, 0.4], [0.3, 0.18], [0.54, -0.06], [-0.3, 0]]); },
  crescent: (k) => k.fill(moon(0.58, 0.2)),
  crosshair: (k) => { k.ring(0, 0, 0.4); for (const a of [0, 1, 2, 3]) k.line(turn([[0, 0.24], [0, 0.62]], a * Math.PI / 2)); k.dot(0, 0, 0.06); },
  enso: (k) => k.fill([...bow(0.58, 0.5, TAU - 0.1, 34), ...bow(0.42, TAU - 0.1, 0.5, 34).map(([x, y]) => [x * 1.05 + 0.03, y * 1.05])]),
  halfsun: (k) => { k.fill(bow(0.34, 0, Math.PI, 16).map(([x, y]) => [x, y - 0.18])); k.line([[-0.6, -0.3], [0.6, -0.3]]); for (const a of [0.5, 1.04, 1.57, 2.1, 2.64]) k.line([[Math.cos(a) * 0.44, Math.sin(a) * 0.44 - 0.18], [Math.cos(a) * 0.66, Math.sin(a) * 0.66 - 0.18]]); },
  moon: (k) => { k.dot(0, 0, 0.54); k.cutDot(-0.2, 0.18, 0.12); k.cutDot(0.18, -0.04, 0.16); k.cutDot(-0.1, -0.28, 0.08); },
  note: (k) => { k.dot(-0.26, -0.38, 0.16); k.dot(0.3, -0.26, 0.16); k.line([[-0.13, -0.38], [-0.13, 0.36], [0.43, 0.5], [0.43, -0.26]]); k.fill([[-0.13, 0.36], [0.43, 0.5], [0.43, 0.3], [-0.13, 0.16]]); },
};

export const FRAMES = {
  ring: (k) => k.ring(0, 0, 0.86),
  double: (k) => { k.ring(0, 0, 0.92); k.ring(0, 0, 0.76); },
  dash: (k, n) => { for (let i = 0; i < n; i++) k.line(bow(0.86, (i / n) * TAU, ((i + 0.6) / n) * TAU, 6)); },
  dots: (k, n) => { polar(n, 0.86).forEach(([x, y]) => k.dot(x, y, 0.06)); k.ring(0, 0, 0.72); },
  teeth: (k, n) => { k.ring(0, 0, 0.76); polar(n, 1).forEach(([x, y]) => k.fill([[x * 0.78 - y * 0.07, y * 0.78 + x * 0.07], [x * 0.96, y * 0.96], [x * 0.78 + y * 0.07, y * 0.78 - x * 0.07]])); },
  poly: (k, n) => { const p = polar(n, 0.94); k.line([...p, p[0]]); const q = polar(n, 0.78, Math.PI / 2 + Math.PI / n); k.line([...q, q[0]]); },
  rays: (k, n) => { k.ring(0, 0, 0.74); polar(n, 1).forEach(([x, y], i) => k.line([[x * 0.8, y * 0.8], [x * (i % 2 ? 0.88 : 0.97), y * (i % 2 ? 0.88 : 0.97)]])); },
  petal: (k, n) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; k.line(bow(0.25, -1.3, 1.3, 8).map(([x, y]) => [Math.cos(a) * (0.7 + x * 0.95) - Math.sin(a) * y * (7 / n), Math.sin(a) * (0.7 + x * 0.95) + Math.cos(a) * y * (7 / n)])); } },
  arcs: (k, n) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; k.line(Array.from({ length: 9 }, (_, j) => { const r = 0.7 + j * 0.03; return [Math.cos(a + j * (0.12 + 0.55 / n)) * r, Math.sin(a + j * (0.12 + 0.55 / n)) * r]; })); } },
};

/** 把徽記畫到 2D 畫布的繪圖環境上；測試時可傳入記錄用的假環境 */
export function drawCrest(g, { glyph, frame, n }, size) {
  const draw = GLYPHS[glyph];
  const border = FRAMES[frame];
  if (!draw || !border) throw new Error(`Unknown crest: ${glyph} ${frame}`);
  g.setTransform(size / 2, 0, 0, -size / 2, size / 2, size / 2);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineJoin = g.lineCap = 'round';
  const path = (points, close) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const cutting = (fn) => { g.globalCompositeOperation = 'destination-out'; fn(); g.globalCompositeOperation = 'source-over'; };
  const k = {
    line: (p) => { g.lineWidth = 0.055; path(p); g.stroke(); },
    fill: (p) => { path(p, true); g.fill(); },
    ring: (x, y, r) => { g.lineWidth = 0.045; circle(x, y, r); g.stroke(); },
    dot: (x, y, r) => { circle(x, y, r); g.fill(); },
    cut: (p) => cutting(() => { path(p, true); g.fill(); }),
    cutDot: (x, y, r) => cutting(() => { circle(x, y, r); g.fill(); }),
    cutLine: (p) => cutting(() => { g.lineWidth = 0.05; path(p); g.stroke(); }),
  };
  draw(k);
  border(k, n);
}

/** 只為場上的兩名角色各畫一張；沒有畫布的環境（測試）回傳空白貼圖 */
export function createCrestTexture(crest, size = 256) {
  if (typeof document === 'undefined') return new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  drawCrest(canvas.getContext('2d'), crest, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4; // 貼地斜看時線條才不會糊掉
  return texture;
}
