import * as THREE from 'three';

const SIZE = 512;

function drawEye(ctx, cx, cy, s, color, flip) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip * s, s);
  // 眼白
  ctx.fillStyle = '#fffaf6';
  ctx.beginPath();
  ctx.moveTo(-34, 4);
  ctx.quadraticCurveTo(-20, -40, 14, -40);
  ctx.quadraticCurveTo(40, -34, 38, 2);
  ctx.quadraticCurveTo(28, 38, 0, 38);
  ctx.quadraticCurveTo(-26, 34, -34, 4);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // 虹膜
  const iris = ctx.createLinearGradient(0, -36, 0, 36);
  iris.addColorStop(0, '#2a1420');
  iris.addColorStop(0.45, color);
  iris.addColorStop(1, '#ffe2b0');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.ellipse(3, 0, 25, 37, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26111c';
  ctx.beginPath();
  ctx.ellipse(3, 0, 9, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // 上緣陰影
  ctx.fillStyle = 'rgba(60,25,45,.35)';
  ctx.fillRect(-50, -46, 100, 20);
  ctx.restore();
  // 高光
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(-7 * flip + 3, -15, 8, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(11 * flip + 3, 16, 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // 上睫毛
  ctx.strokeStyle = '#2b121c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-36, 2);
  ctx.quadraticCurveTo(-20, -44, 14, -44);
  ctx.quadraticCurveTo(42, -38, 45, -12);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(40, -24);
  ctx.lineTo(54, -30);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, 26);
  ctx.quadraticCurveTo(12, 42, -8, 39);
  ctx.stroke();
  ctx.restore();
}

/** 程序化繪製的臉部五官（原創，不使用外部貼圖） */
export function createFaceTexture({ eyes, hairDark }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const eyeY = 236;
  const spread = 92;
  // flip=1 時眼尾在畫面右側
  drawEye(ctx, SIZE / 2 + spread, eyeY, 1.12, eyes, 1);
  drawEye(ctx, SIZE / 2 - spread, eyeY, 1.12, eyes, -1);
  // 眉
  ctx.strokeStyle = `#${hairDark.toString(16).padStart(6, '0')}`;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(SIZE / 2 + side * 52, 158);
    ctx.quadraticCurveTo(SIZE / 2 + side * 98, 138, SIZE / 2 + side * 138, 158);
    ctx.stroke();
    // 腮紅
    const x = SIZE / 2 + side * 118;
    const blush = ctx.createRadialGradient(x, 318, 0, x, 318, 40);
    blush.addColorStop(0, 'rgba(255,120,110,.38)');
    blush.addColorStop(1, 'rgba(255,120,110,0)');
    ctx.fillStyle = blush;
    ctx.fillRect(x - 40, 278, 80, 80);
  }
  // 鼻、口
  ctx.fillStyle = 'rgba(190,100,90,.65)';
  ctx.beginPath();
  ctx.ellipse(SIZE / 2, 312, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a34a4a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(SIZE / 2 - 20, 368);
  ctx.quadraticCurveTo(SIZE / 2, 378, SIZE / 2 + 20, 366);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
