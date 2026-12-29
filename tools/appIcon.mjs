// 產生「加入主畫面」用的圖示：node tools/appIcon.mjs（圖案為原創：雲海、日輪與交叉雙刃）
import { chromium } from '@playwright/test';
const art = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1f3d"/><stop offset=".62" stop-color="#d13b2e"/><stop offset="1" stop-color="#ffb27a"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#s)"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
<circle cx="256" cy="230" r="132" fill="#ffcf8a"/>
${[42, -42].map((a) => `<g transform="rotate(${a} 256 236)"><path d="M256 40 276 84V292H236V84Z" fill="#fff5e8"/><path d="M256 40 276 84V292H256Z" fill="#c9d3e6"/><path d="M206 292H306L294 314H218Z" fill="#26161f"/><path d="M245 314H267V376L256 390 245 376Z" fill="#2f7d84"/></g>`).join('')}
</g>
<path d="M0 430c44-52 106-46 132-12 26-46 104-52 136-4 30-40 100-40 124 2 34-34 92-28 120 8v88H0Z" fill="#fff5e8"/>
<path d="M0 470c60-34 112-20 146 6 40-34 110-30 142 2 44-32 112-28 224-2v36H0Z" fill="#e9cfd0"/></svg>`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
for (const [name, size, scale] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['apple-touch-icon', 180, 1], ['icon-maskable-512', 512, 0.74]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0">${art(scale)}</body>`);
  await page.screenshot({ path: `public/${name}.png` });
  await page.close();
}
await browser.close();
