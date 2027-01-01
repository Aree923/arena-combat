import * as THREE from 'three';
import { createRng } from '../core/math.js';

const TAU = Math.PI * 2;

/** 程序化石造競技場地面。worldRadius 為貼圖邊緣對應的半徑。 */
export function createFloorTexture(worldRadius, arenaRadius, theme = HOME, size = 2048) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(7);
  const c = size / 2;
  const u = c / worldRadius; // 每公尺像素
  ctx.fillStyle = theme.seam; // 磚縫
  ctx.fillRect(0, 0, size, size);
  ctx.translate(c, c);

  const sector = (r0, r1, a0, a1) => {
    ctx.beginPath();
    ctx.arc(0, 0, r1 * u, a0, a1);
    ctx.arc(0, 0, r0 * u, a1, a0, true);
    ctx.closePath();
  };
  // 同心石磚：每塊平塗，內緣受光、外緣與側邊落影，色調只有四階
  const { inner, outer } = theme;
  const rings = [2.7, 4.35, 6.1, 8.15, 8.75, 10.6, 12.5, arenaRadius + 0.62, 15.1, worldRadius + 0.2];
  for (let i = 0; i < rings.length - 1; i++) {
    const [r0, r1] = [rings[i], rings[i + 1]];
    if (i === 3) continue; // 紋飾帶，稍後繪製
    const count = Math.round((TAU * r0) / (r1 - r0 > 1.2 ? 1.75 : 1.2) / 4) * 4;
    const palette = r0 > arenaRadius ? outer : inner;
    for (let k = 0; k < count; k++) {
      const a0 = ((k + (i % 2) * 0.5) / count) * TAU;
      const a1 = a0 + TAU / count;
      const gap = 0.022 / r0;
      ctx.fillStyle = palette[Math.floor(rng() * 4)];
      sector(r0 + 0.022, r1 - 0.022, a0 + gap, a1 - gap);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,246,228,.42)';
      sector(r0 + 0.022, r0 + 0.062, a0 + gap, a1 - gap);
      ctx.fill();
      ctx.fillStyle = 'rgba(92,66,84,.20)';
      sector(r1 - 0.075, r1 - 0.022, a0 + gap, a1 - gap);
      ctx.fill();
      sector(r0 + 0.022, r1 - 0.022, a1 - gap - 0.05 / r0, a1 - gap);
      ctx.fill();
      if (rng() < 0.16) crack(ctx, rng, u, r0, r1, a0 + gap, a1 - gap);
    }
  }
  theme.inlay(ctx, u, sector, arenaRadius);
  drawWear(ctx, rng, u, worldRadius, theme.litter);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** 磚面裂紋：一條折線加一段亮邊 */
function crack(ctx, rng, u, r0, r1, a0, a1) {
  const from = a0 + (a1 - a0) * (0.2 + rng() * 0.6);
  const points = Array.from({ length: 4 }, (_, i) => { const r = r0 + (r1 - r0) * (i / 3) * (0.5 + rng() * 0.1); const a = from + ((rng() - 0.5) * 0.28) / r; return [Math.cos(a) * r * u, Math.sin(a) * r * u]; });
  for (const [color, d, w] of [['rgba(255,246,228,.4)', 0.014, 0.018], ['rgba(88,62,80,.5)', 0, 0.016]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w * u;
    ctx.beginPath();
    points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x + d * u, y + d * u));
    ctx.stroke();
  }
}

const TEAL = ['#2f7078', '#3d8a90', '#24565f'];
const RED = ['#b04a3b', '#c9614c', '#8a352d'];
const GOLD = ['#dcae58', '#f2d08a', '#a97c38'];
const CREAM = '#ecdcc4';

function drawInlay(ctx, u, sector, arenaRadius) {
  const ring = (r, w, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w * u;
    ctx.beginPath();
    ctx.arc(0, 0, r * u, 0, TAU);
    ctx.stroke();
  };
  /** 有厚度的金屬線：暗邊、本色、亮邊 */
  const inlay = (r, w, [base, light, dark]) => { ring(r, w + 0.05, dark); ring(r, w, base); ring(r - w * 0.28, w * 0.24, light); };

  // 邊界：紅底金線，清楚標示可活動範圍
  ring(arenaRadius + 0.31, 0.5, RED[2]);
  ring(arenaRadius + 0.31, 0.42, RED[0]);
  inlay(arenaRadius + 0.08, 0.07, GOLD);
  inlay(arenaRadius + 0.55, 0.07, GOLD);
  for (let k = 0; k < 96; k++) { const a = (k / 96) * TAU; ctx.fillStyle = k % 2 ? GOLD[0] : RED[2]; sector(arenaRadius + 0.24, arenaRadius + 0.39, a - 0.009, a + 0.009); ctx.fill(); }

  // 雲紋帶
  ring(8.45, 0.62, TEAL[2]);
  ring(8.45, 0.54, TEAL[0]);
  inlay(8.16, 0.06, GOLD);
  inlay(8.74, 0.06, GOLD);
  for (let k = 0; k < 40; k++) {
    ctx.save();
    ctx.rotate((k / 40) * TAU);
    ctx.translate(8.45 * u, 0);
    ctx.strokeStyle = CREAM;
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.045 * u;
    ctx.beginPath();
    for (let i = 0; i <= 22; i++) { const t = i / 22; const a = t * 8.2; const r = 0.035 + t * 0.15; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * u, (Math.sin(a) * r - 0.2) * u); }
    ctx.quadraticCurveTo(0.06 * u, 0.16 * u, -0.06 * u, 0.42 * u);
    ctx.stroke();
    ctx.restore();
  }
  inlay(4.35, 0.07, GOLD);

  // 中央羅盤
  ctx.fillStyle = GOLD[2];
  ctx.beginPath(); ctx.arc(0, 0, 2.72 * u, 0, TAU); ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath(); ctx.arc(0, 0, 2.6 * u, 0, TAU); ctx.fill();
  inlay(2.62, 0.08, GOLD);
  inlay(1.55, 0.05, TEAL);
  const ray = (a, long, half, waist, [base, light, dark]) => {
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? light : dark;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * long * u, Math.sin(a) * long * u);
      ctx.lineTo(Math.cos(a + side * half) * waist * u, Math.sin(a + side * half) * waist * u);
      ctx.fill();
    }
    ctx.strokeStyle = base;
  };
  for (let k = 0; k < 16; k++) if (k % 2) ray((k / 16) * TAU, 1.45, 0.12, 0.62, GOLD);
  for (let k = 0; k < 16; k++) if (k % 4 === 2) ray((k / 16) * TAU, 2.5, 0.2, 0.7, TEAL);
  for (let k = 0; k < 4; k++) ray((k / 4) * TAU, 4.22, 0.23, 0.8, RED);
  ctx.fillStyle = GOLD[2]; ctx.beginPath(); ctx.arc(0, 0, 0.4 * u, 0, TAU); ctx.fill();
  ctx.fillStyle = GOLD[0]; ctx.beginPath(); ctx.arc(0, 0, 0.35 * u, 0, TAU); ctx.fill();
  ctx.fillStyle = GOLD[1]; ctx.beginPath(); ctx.arc(-0.06 * u, -0.06 * u, 0.2 * u, 0, TAU); ctx.fill();
}

/** 雲上神殿的地面 */
const HOME = { seam: '#8d7c7a', inner: ['#d8c6b4', '#d1beac', '#dccbba', '#cab6a6'], outer: ['#b39d95', '#aa948d', '#b9a49b', '#a18b86'], litter: ['#d9604a', '#eb9cae', '#f0896a'], inlay: drawInlay };

/** 外圈落葉與中央的輕微磨損 */
function drawWear(ctx, rng, u, worldRadius, litter) {
  for (let i = 0; i < 150; i++) {
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * worldRadius * 0.98;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(96,66,80,.05)' : 'rgba(255,246,226,.07)';
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * u, Math.sin(a) * r * u, (0.3 + rng() * 0.9) * u, (0.15 + rng() * 0.4) * u, rng() * 3, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 190; i++) {
    const a = rng() * TAU;
    const r = 13.7 + Math.sqrt(rng()) * (worldRadius - 13.8);
    ctx.save();
    ctx.translate(Math.cos(a) * r * u, Math.sin(a) * r * u);
    ctx.rotate(rng() * TAU);
    ctx.fillStyle = litter[Math.floor(rng() * litter.length)];
    ctx.beginPath(); ctx.ellipse(0, 0, 0.075 * u, 0.04 * u, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
