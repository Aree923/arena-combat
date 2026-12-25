import { HEAD_TOP, createSurface, generateFace } from './faceGenerator.js';
import { resolveFace } from './faceParams.js';

/**
 * 臉部驗收：直接量測生成後的頂點，而不是檢查參數，因此能抓到生成器本身的錯誤。
 * 長度單位為公釐。每一項回傳 { id, name, value, unit, limit, pass }。
 */
export function inspectFace(params, parts = generateFace(params)) {
  const p = resolveFace(params).values;
  const MM = 1000;
  const of = (name) => parts.filter((q) => q.name === name);
  const points = (name) => of(name).flatMap((q) => q.position);

  // 1. 每個頂點都必須在對側找得到鏡射點
  let worst = 0;
  for (const part of parts) {
    const cell = new Map();
    const key = (x, y, z) => `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`;
    for (const q of part.position) { const k = key(...q); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); }
    for (const [x, y, z] of part.position) {
      let best = Infinity;
      const [a, b, c] = [Math.round(-x * 2000), Math.round(y * 2000), Math.round(z * 2000)];
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const q of cell.get(`${a + i},${b + j},${c + k}`) ?? []) best = Math.min(best, Math.hypot(q[0] + x, q[1] - y, q[2] - z));
      worst = Math.max(worst, Math.min(best, 1));
    }
  }
  // 2. 左右眼（含睫毛、虹膜）的外框
  const box = (side) => {
    const q = [...points('lash'), ...points('irisRim')].filter(([x]) => x * side > 0);
    const xs = q.map(([x]) => x * side);
    const ys = q.map(([, y]) => y);
    return { in: Math.min(...xs), out: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) };
  };
  const [L, R] = [box(1), box(-1)];
  const eyeGap = Math.max(...Object.keys(L).map((k) => Math.abs(L[k] - R[k])));
  const width = p.eyeWidth * p.eyeScale;
  const spacing = (p.eyeSpacing - width) / width;
  // 4. 鼻尖、鼻影、唇線、口腔的中心
  const middle = (list) => { const xs = list.map(([x]) => x); return Math.abs(Math.min(...xs) + Math.max(...xs)) / 2; };
  const skin = of('skin')[0];
  const tip = skin.position.reduce((a, b) => (b[2] > a[2] ? b : a));
  const center = Math.max(Math.abs(tip[0]), middle(points('noseShade')), middle(points('lip')), middle(points('mouth')));
  // 5. 比例
  const aspect = (HEAD_TOP + p.chinLength) / (2 * p.faceWidth);
  const chinShare = (p.chinLength + p.mouthHeight) / (p.chinLength + p.eyeHeight);
  // 6. 臉皮是否有翻面或塌陷的面（斜看時會變成破洞或摺痕）
  const flipped = skin.quads.filter((q) => {
    const [a, b, c, d] = q.map((i) => skin.position[i]);
    const u = c.map((v, i) => v - a[i]);
    const v = d.map((w, i) => w - b[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return n.reduce((s, w, i) => s + w * skin.normal[q[0]][i], 0) <= 0;
  }).length;
  // 7. 側面突出：鼻子以外的五官不得離開臉部曲面；鼻子不得過長
  const surface = createSurface(p);
  let lift = 0;
  for (const name of ['lash', 'brow', 'lip', 'crease', 'irisRim', 'iris', 'white']) {
    for (const [x, y, z] of points(name)) { // 換算成垂直於臉部曲面的距離，斜面才不會被放大
      const d = surface.direction(x, y);
      lift = Math.max(lift, (z - surface.at(d)[2]) * surface.normal(d)[2]);
    }
  }
  const face = (y) => surface.at(surface.direction(0, y))[2];
  const nose = tip[2] - (face(p.eyeHeight) + face(p.mouthHeight)) / 2;

  const item = (id, name, value, unit, limit, pass) => ({ id, name, value, unit, limit, pass });
  return [
    item('symmetry', '左右對稱（最大誤差）', worst * MM, 'mm', '≤ 0.05', worst * MM <= 0.05),
    item('eyes', '兩眼大小與高度差', eyeGap * MM, 'mm', '≤ 0.05', eyeGap * MM <= 0.05),
    item('spacing', '眼距（內眼角間距 ÷ 眼寬）', spacing, '', '0.65–1.1', spacing >= 0.65 && spacing <= 1.1),
    item('center', '鼻子與嘴巴偏離中線', center * MM, 'mm', '≤ 0.05', center * MM <= 0.05),
    item('aspect', '臉長 ÷ 臉寬', aspect, '', '1.02–1.28', aspect >= 1.02 && aspect <= 1.28),
    item('chin', '下巴占眼睛以下的比例', chinShare, '', '0.33–0.52', chinShare >= 0.33 && chinShare <= 0.52),
    item('folds', '45 度變形（翻摺的面）', flipped, '個', '0', flipped === 0),
    item('lift', '五官離開臉部曲面', lift * MM, 'mm', '≤ 2', lift * MM <= 2),
    item('nose', '鼻子突出', nose * MM, 'mm', '3–16', nose * MM >= 3 && nose * MM <= 16),
  ];
}
