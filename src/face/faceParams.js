/**
 * 臉部比例的唯一設定來源。所有角色共用同一套座標：
 *   原點為臉部中心（頭部中心、左右中線），X 向角色左側、Y 向上、Z 向前，單位公尺。
 *   只描述「左半臉」；右半臉由 faceGenerator 鏡射，因此沒有任何左右各自設定的欄位。
 */
export const FACE_PARAMS = Object.freeze({
  // 名稱: [預設, 最小, 最大, 說明]
  eyeSpacing: [0.0985, 0.088, 0.114, '兩眼中心的距離'],
  eyeHeight: [-0.014, -0.024, -0.004, '眼睛中心高度'],
  eyeScale: [1, 0.72, 1.2, '眼睛整體大小'],
  eyeWidth: [0.0545, 0.044, 0.062, '眼寬'],
  eyeOpen: [0.0555, 0.034, 0.064, '眼高'],
  eyeTilt: [0.07, -0.16, 0.24, '眼尾上揚（弧度）'],
  irisSize: [1, 0.8, 1.15, '虹膜大小'],
  browHeight: [0.047, 0.036, 0.062, '眉毛到眼睛中心的距離'],
  browTilt: [0.03, -0.25, 0.3, '眉尾上揚（弧度）'],
  browThickness: [0.0042, 0.0025, 0.0085, '眉毛粗細'],
  lashThickness: [0.0084, 0.005, 0.0105, '上睫毛粗細'],
  shineSize: [1, 0.7, 1.2, '瞳孔高光大小'],
  noseHeight: [-0.047, -0.06, -0.034, '鼻尖高度'],
  noseLength: [0.006, 0.003, 0.012, '鼻尖突出量'],
  mouthHeight: [-0.081, -0.091, -0.071, '嘴巴高度'],
  mouthWidth: [0.034, 0.024, 0.05, '嘴寬'],
  mouthCurve: [0.0034, -0.003, 0.007, '嘴角上揚量（兩側相同）'],
  jawWidth: [1, 0.86, 1.22, '下顎寬度倍率'],
  chinLength: [0.137, 0.128, 0.154, '臉部中心到下巴的長度'],
  faceWidth: [0.116, 0.108, 0.124, '臉頰半寬'],
  faceDepth: [0.12, 0.11, 0.128, '臉部前後深度'],
});

export const FACE_KEYS = Object.freeze(Object.keys(FACE_PARAMS));
export const FACE_DEFAULTS = Object.freeze(Object.fromEntries(FACE_KEYS.map((k) => [k, FACE_PARAMS[k][0]])));
/** 臉部中心（綁定姿勢的世界座標）；頭骨原點在 y = 1.43 */
export const FACE_CENTER = Object.freeze({ x: 0, y: 1.555, z: 0.012 });
export const HEAD_BONE_Y = 1.43;

/** 男女的基礎差異；其上再疊加屬性氣質與各角色的 look.face */
export const FACE_PRESETS = Object.freeze({
  female: Object.freeze({}),
  male: Object.freeze({ eyeOpen: 0.0455, eyeWidth: 0.0535, eyeTilt: 0.05, browHeight: 0.0415, browThickness: 0.0058, browTilt: 0.1, jawWidth: 1.07, chinLength: 0.143, mouthWidth: 0.036, mouthCurve: 0.0014, noseLength: 0.0075 }),
});

/** 屬性氣質：讓尚未有專屬設計的角色也有不同的臉。只改眉眼與嘴角，不動左右基準 */
export const ELEMENT_FACES = Object.freeze({
  fire: Object.freeze({ eyeTilt: 0.13, browTilt: 0.13, mouthCurve: 0.0032 }),
  wind: Object.freeze({ eyeTilt: 0.1, browTilt: 0.04, mouthCurve: 0.0044 }),
  thunder: Object.freeze({ eyeTilt: 0.15, browTilt: 0.16, eyeScale: 0.96, mouthCurve: 0.0014 }),
  water: Object.freeze({ eyeTilt: 0.02, browTilt: -0.04, mouthCurve: 0.0036 }),
  earth: Object.freeze({ eyeTilt: 0.04, browTilt: 0.02, jawWidth: 1.05, eyeScale: 0.97 }),
  physical: Object.freeze({ eyeTilt: 0.11, browTilt: 0.1, eyeScale: 0.95, mouthCurve: 0.0018 }),
});

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * 夾在允許範圍內，並保證五官不互相穿插：
 *   內眼角間距不小於眼寬的 0.66 倍、眉毛在上眼線之上、鼻子低於眼睛中心、嘴在鼻子與下巴之間。
 * @returns {{values:object, adjusted:string[]}} adjusted 為因規則而被修正的欄位
 */
export function resolveFace(...overrides) {
  const wanted = Object.assign({}, FACE_DEFAULTS, ...overrides);
  const v = {};
  for (const key of FACE_KEYS) {
    const [, lo, hi] = FACE_PARAMS[key];
    if (!Number.isFinite(wanted[key])) throw new Error(`Invalid face parameter: ${key}`);
    v[key] = clamp(wanted[key], lo, hi);
  }
  for (const key of Object.keys(wanted)) if (!(key in FACE_PARAMS)) throw new Error(`Unknown face parameter: ${key}`);
  const before = { ...v };
  const width = v.eyeWidth * v.eyeScale;
  const open = v.eyeOpen * v.eyeScale;
  v.eyeSpacing = clamp(v.eyeSpacing, width * 1.66, 2 * (v.faceWidth * 0.8 - width / 2));
  v.browHeight = Math.max(v.browHeight, open / 2 + 0.0145);
  v.noseHeight = clamp(v.noseHeight, v.mouthHeight + 0.022, v.eyeHeight - 0.018);
  v.mouthHeight = clamp(v.mouthHeight, 0.034 - v.chinLength, v.eyeHeight - open / 2 - 0.018);
  v.noseHeight = Math.max(v.noseHeight, v.mouthHeight + 0.022);
  return { values: Object.freeze(v), adjusted: FACE_KEYS.filter((k) => Math.abs(v[k] - before[k]) > 1e-9) };
}
