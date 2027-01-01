import * as THREE from 'three';
import { createRng } from '../../core/math.js';

const TAU = Math.PI * 2;
const SCALE = ['#c8ccc2', '#bcc2ba', '#d2d5ca', '#b2bab5'];
const LAPIS = ['#457c9c', '#2f5d7e'];
const SILVER = ['#eeeade', '#8c9496'];

/** 鏡湖的地面：一圈圈波鱗石片，中央是月亮，外圍是月相。明度維持中間，深色與淺色的角色都看得清楚 */
export function createWaterFloor(worldRadius, arenaRadius, size = 2048) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(23);
  const u = size / 2 / worldRadius;
  ctx.fillStyle = '#8d8f8e';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  const disc = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x * u, y * u, r * u, 0, TAU); ctx.fill(); };
  const ring = (r, w, color, x = 0, y = 0) => { ctx.strokeStyle = color; ctx.lineWidth = w * u; ctx.beginPath(); ctx.arc(x * u, y * u, r * u, 0, TAU); ctx.stroke(); };
  const inlay = (r, w) => { ring(r, w + 0.06, SILVER[1]); ring(r, w, SILVER[0]); };

  // 波鱗：由外往內一排一排蓋上去，每片只露出外緣的弧
  for (let row = 0, r = worldRadius + 0.6; r > 2.4; row++) {
    const count = Math.max(10, Math.round((TAU * r) / 2.1 / 2) * 2);
    const s = (Math.PI * r * 1.16) / count;
    for (let k = 0; k < count; k++) {
      const a = ((k + (row % 2) * 0.5) / count) * TAU;
      const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
      disc(x, y, s, '#868885');
      disc(x, y, s - 0.03, SCALE[Math.floor(rng() * 4)]);
      ring(s - 0.1, 0.05, 'rgba(255,252,240,.45)', x, y);
      ring(s * 0.66, 0.035, 'rgba(92,98,106,.28)', x, y);
      ring(s * 0.36, 0.03, 'rgba(92,98,106,.20)', x, y);
    }
    r -= s * 0.98;
  }
  // 邊界：琉璃藍底、銀線、珍珠
  ring(arenaRadius + 0.31, 0.66, LAPIS[1]);
  ring(arenaRadius + 0.31, 0.56, LAPIS[0]);
  inlay(arenaRadius + 0.02, 0.08);
  inlay(arenaRadius + 0.6, 0.08);
  for (let k = 0; k < 72; k++) { const a = (k / 72) * TAU; disc(Math.cos(a) * (arenaRadius + 0.31), Math.sin(a) * (arenaRadius + 0.31), k % 3 ? 0.055 : 0.13, SILVER[0]); }
  // 浪花帶
  const band = 8.5;
  ring(band, 1.3, LAPIS[1]);
  ring(band, 1.2, LAPIS[0]);
  for (let k = 0; k < 30; k++) {
    ctx.save();
    ctx.rotate((k / 30) * TAU);
    ctx.translate((band - 0.42) * u, 0);
    ctx.fillStyle = '#6aa3bd';
    ctx.beginPath(); ctx.moveTo(0, -0.95 * u); ctx.bezierCurveTo(0.3 * u, -0.7 * u, 1.02 * u, -0.35 * u, 0.9 * u, 0.28 * u); ctx.bezierCurveTo(0.84 * u, 0.02 * u, 0.5 * u, -0.05 * u, 0.42 * u, 0.25 * u); ctx.bezierCurveTo(0.36 * u, 0.5 * u, 0.16 * u, 0.75 * u, 0, 0.95 * u); ctx.fill();
    ctx.strokeStyle = SILVER[0]; ctx.lineWidth = 0.055 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -0.95 * u); ctx.bezierCurveTo(0.3 * u, -0.7 * u, 1.02 * u, -0.35 * u, 0.9 * u, 0.28 * u); ctx.bezierCurveTo(0.84 * u, 0.02 * u, 0.5 * u, -0.05 * u, 0.42 * u, 0.25 * u); ctx.stroke();
    ctx.restore();
  }
  inlay(band - 0.66, 0.07);
  inlay(band + 0.66, 0.07);
  // 八個月相
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    const [x, y] = [Math.cos(a) * 5.35, Math.sin(a) * 5.35];
    disc(x, y, 0.62, LAPIS[1]);
    disc(x, y, 0.5, SILVER[0]);
    if (k) { ctx.save(); ctx.beginPath(); ctx.arc(x * u, y * u, 0.5 * u, 0, TAU); ctx.clip(); const t = (k < 4 ? k : k - 8) * 0.27; disc(x + Math.cos(a + Math.PI / 2) * t, y + Math.sin(a + Math.PI / 2) * t, 0.5, '#98a09f'); ctx.restore(); }
    ring(0.56, 0.05, SILVER[0], x, y);
  }
  // 中央月亮與三圈漣漪
  disc(0, 0, 3.5, LAPIS[1]);
  disc(0, 0, 3.42, '#a9aaa4');
  inlay(3.42, 0.08);
  ring(3.0, 0.09, LAPIS[0]);
  ring(2.58, 0.06, LAPIS[0]);
  disc(0, 0, 2.15, SILVER[1]);
  disc(0, 0, 2.07, '#dcd8c8');
  for (const [x, y, r] of [[-0.7, 0.5, 0.55], [0.5, 0.9, 0.36], [0.75, -0.3, 0.62], [-0.45, -0.85, 0.42], [-1.35, -0.3, 0.27]]) disc(x, y, r, '#c6c2b3');
  disc(0.42, -0.2, 2.0, 'rgba(255,255,255,.16)');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
