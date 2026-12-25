import * as THREE from 'three';
import { createRng } from '../core/math.js';

const TAU = Math.PI * 2;

/** 程序化石造競技場地面。worldRadius 為貼圖邊緣對應的半徑。 */
export function createFloorTexture(worldRadius, arenaRadius, size = 2048) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(7);
  const c = size / 2;
  const u = c / worldRadius; // 每公尺像素
  ctx.fillStyle = '#b9a698';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(c, c);

  const sector = (r0, r1, a0, a1) => {
    ctx.beginPath();
    ctx.arc(0, 0, r1 * u, a0, a1);
    ctx.arc(0, 0, r0 * u, a1, a0, true);
    ctx.closePath();
  };
  // 同心石磚
  const rings = [2.6, 4.4, 6.3, 8.3, 10.3, 11.9, arenaRadius + 0.4, 15.6, 17.4, worldRadius];
  for (let i = 0; i < rings.length - 1; i++) {
    const [r0, r1] = [rings[i], rings[i + 1]];
    const count = Math.round((TAU * r0) / 1.9);
    const outside = r0 > arenaRadius;
    for (let k = 0; k < count; k++) {
      const a0 = ((k + (i % 2) * 0.5) / count) * TAU;
      const gap = 0.022 / r0;
      const l = (outside ? 58 : 80) + (rng() - 0.5) * 6;
      ctx.fillStyle = `hsl(${24 + rng() * 10} ${outside ? 16 : 24}% ${l}%)`;
      sector(r0 + 0.02, r1 - 0.02, a0 + gap, a0 + TAU / count - gap);
      ctx.fill();
    }
  }
  drawInlay(ctx, u, sector, arenaRadius);
  drawWear(ctx, rng, u, worldRadius);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function drawInlay(ctx, u, sector, arenaRadius) {
  const teal = '#3f7f86';
  const red = '#b5503f';
  const ringLine = (r, w, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w * u;
    ctx.beginPath();
    ctx.arc(0, 0, r * u, 0, TAU);
    ctx.stroke();
  };
  ringLine(arenaRadius + 0.38, 0.28, red);
  ringLine(arenaRadius + 0.12, 0.05, '#f3e3c8');
  ringLine(8.3, 0.12, teal);
  ringLine(4.4, 0.08, teal);
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * TAU;
    ctx.fillStyle = k % 4 === 0 ? red : teal;
    sector(8.42, k % 4 === 0 ? 9.0 : 8.62, a - 0.012, a + 0.012);
    ctx.fill();
  }
  // 中央羅盤紋
  ctx.fillStyle = '#e6d5bd';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6 * u, 0, TAU);
  ctx.fill();
  ringLine(2.55, 0.12, teal);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    const long = k % 4 === 0 ? 4.25 : k % 2 === 0 ? 2.4 : 1.5;
    const half = k % 4 === 0 ? 0.17 : 0.13;
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? (k % 4 === 0 ? red : teal) : k % 4 === 0 ? '#8d3a30' : '#2f656c';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * long * u, Math.sin(a) * long * u);
      ctx.lineTo(Math.cos(a + side * half) * 0.75 * u, Math.sin(a + side * half) * 0.75 * u);
      ctx.fill();
    }
  }
}

function drawWear(ctx, rng, u, worldRadius) {
  for (let i = 0; i < 420; i++) {
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * worldRadius * u;
    const s = (0.1 + rng() * 0.7) * u;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(90,60,60,.035)' : 'rgba(255,245,225,.05)';
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, s, s * 0.5, rng() * 3, 0, TAU);
    ctx.fill();
  }
}
