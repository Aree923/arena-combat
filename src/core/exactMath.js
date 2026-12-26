/**
 * 各瀏覽器結果完全相同的數學函式，戰鬥模擬專用。
 *
 * JavaScript 標準只保證加減乘除與 Math.sqrt 逐位元一致；Math.sin、atan2、hypot 等的最後幾位
 * 由各瀏覽器自行決定。真人對戰的伺服器與雙方各自重現同一場戰鬥，微小差異會累積成位置偏差，
 * 所以這裡只用有保證的運算，以多項式近似（係數來自 fdlibm，誤差約 1e-16）。
 * 畫面與特效不影響勝負，繼續使用內建函式即可。
 */
const PIO2_HIGH = 1.57079632673412561417; // 前 33 位元，乘上整數不會有捨入誤差
const PIO2_LOW = 6.07710050650619224932e-11;

const sinKernel = (x) => {
  const z = x * x;
  return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
};
const cosKernel = (x) => {
  const z = x * x;
  const r = z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))));
  const half = z * 0.5;
  const w = 1 - half;
  return w + (1 - w - half + r);
};

/** @param {number} shift 0 為 sin，1 為 cos */
function wave(x, shift) {
  if (!Number.isFinite(x)) return NaN;
  const n = Math.floor(x / (PIO2_HIGH + PIO2_LOW) + 0.5);
  const r = x - n * PIO2_HIGH - n * PIO2_LOW;
  const quadrant = (((n + shift) % 4) + 4) % 4;
  const value = quadrant % 2 === 0 ? sinKernel(r) : cosKernel(r);
  return quadrant < 2 ? value : -value;
}
export const sin = (x) => wave(x, 0);
export const cos = (x) => wave(x, 1);
export const tan = (x) => wave(x, 0) / wave(x, 1);

const ATAN = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
/** x 落在哪一段，就先減去該段的角度，讓多項式只需處理 0.4375 以內 */
const ATAN_STEPS = [
  [0.4375, 0, (x) => x],
  [0.6875, 4.63647609000806093515e-1, (x) => (2 * x - 1) / (2 + x)],
  [1.1875, 7.85398163397448278999e-1, (x) => (x - 1) / (x + 1)],
  [2.4375, 9.82793723247329054082e-1, (x) => (x - 1.5) / (1 + 1.5 * x)],
  [Infinity, 1.57079632679489655800, (x) => -1 / x],
];
function atanPositive(x) {
  const [, base, reduce] = ATAN_STEPS.find(([limit]) => x < limit) ?? ATAN_STEPS[4];
  const r = reduce(x);
  const z = r * r;
  let sum = 0;
  for (let i = ATAN.length - 1; i >= 0; i--) sum = ATAN[i] + z * sum;
  return base + (r - r * z * sum);
}

export function atan2(y, x) {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  const negativeX = x < 0 || Object.is(x, -0);
  const negativeY = y < 0 || Object.is(y, -0);
  let angle;
  if (y === 0) angle = 0;
  else if (x === 0) angle = Math.PI / 2;
  else angle = atanPositive(Math.abs(y / x));
  if (negativeX) angle = Math.PI - angle;
  return negativeY ? -angle : angle;
}
export const asin = (x) => atan2(x, Math.sqrt((1 - x) * (1 + x)));

/** 遊戲內的距離不會大到平方後溢位，不需要 Math.hypot 的縮放處理 */
export const hypot = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);

const LN2_HIGH = 6.93147180369123816490e-1;
const LN2_LOW = 1.90821492927058770002e-10;
export function exp(x) {
  if (Number.isNaN(x)) return NaN;
  if (x < -745) return 0;
  if (x > 709) return Infinity;
  const k = Math.floor(x / (LN2_HIGH + LN2_LOW) + 0.5);
  const high = x - k * LN2_HIGH;
  const low = k * LN2_LOW;
  const r = high - low;
  const z = r * r;
  const c = r - z * (1.66666666666666019037e-1 + z * (-2.77777777770155933842e-3 + z * (6.61375632143793436117e-5 + z * (-1.65339022054652515390e-6 + z * 4.13813679705723846039e-8))));
  let value = 1 - (low - (r * c) / (2 - c) - high);
  for (let i = 0; i < k; i++) value *= 2;
  for (let i = 0; i > k; i--) value *= 0.5;
  return value;
}
