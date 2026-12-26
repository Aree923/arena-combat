/**
 * 六種元素的視覺語言。規範全文見 docs/SKILL_ART_GUIDE.md。
 *
 * 顏色由角色決定（appearance.glow / light），形狀與運動由元素決定：
 * 把所有特效改成同一種顏色時，仍然要分得出是哪一種元素。
 */

/** 粒子圖形，與 ParticleEffects 的著色器對應 */
export const SHAPE = Object.freeze({ SPARK: 0, FLAME: 1, STREAM: 2, BOLT: 3, DROP: 4, ROCK: 5, SLIVER: 6 });

/** 著色器用的元素編號；0 為不屬於任何元素的共用提示 */
export const MODE = Object.freeze({ none: 0, fire: 1, wind: 2, thunder: 3, water: 4, earth: 5, physical: 6 });

/**
 * ambient：起手、蓄力、區域內持續冒出的粒子。burst：命中與爆發噴出的粒子。
 * size 公尺、life 秒為 [最小, 最大]；side／up 為水平與向上的初速範圍。
 * gravity 負值會上飄；turn 繞垂直軸轉向（弧度／秒）；sway 左右飄；jitter 每一瞬間跳動的距離；
 * bounce 落地反彈；spin 自轉；aspect 沿行進方向拉長的倍數；orbit 初速沿圓周而不是向外。
 */
const style = (id, words, ambient, burst, extra) => Object.freeze({ id, mode: MODE[id], ...words, ambient: Object.freeze(ambient), burst: Object.freeze(burst), ...extra });

export const ELEMENT_STYLES = Object.freeze({
  fire: style('fire', { keywords: '火舌、燃燒、爆燃、火柱', motion: '往上竄、左右飄、越高越細' },
    { shape: SHAPE.FLAME, size: [0.2, 0.42], life: [0.3, 0.6], side: [0, 0.6], up: [1.4, 3], drag: 1.4, gravity: -3.5, sway: 7, aspect: 0.7 },
    { shape: SHAPE.FLAME, size: [0.16, 0.38], life: [0.24, 0.5], side: [2, 7], up: [1, 5.5], drag: 4.5, gravity: -5, sway: 9, aspect: 0.8 },
    { rate: 1, hold: 0.34 }),
  wind: style('wind', { keywords: '流線、氣流、風刃、旋轉', motion: '繞著中心打轉，拉成細長弧線' },
    { shape: SHAPE.STREAM, size: [0.12, 0.26], life: [0.26, 0.46], side: [4, 6.5], up: [0.3, 1.6], drag: 1, turn: 7, aspect: 2.2, orbit: true },
    { shape: SHAPE.STREAM, size: [0.14, 0.3], life: [0.2, 0.36], side: [6, 11], up: [-0.5, 3], drag: 4, turn: 11, aspect: 2.6, orbit: true },
    { rate: 0.8, hold: 0.38 }),
  thunder: style('thunder', { keywords: '電弧、分叉閃電、連鎖傳導', motion: '不飄移，在原地瞬間閃現又消失' },
    { shape: SHAPE.BOLT, size: [0.16, 0.34], life: [0.05, 0.14], side: [0, 0.4], up: [0, 0.4], drag: 0, jitter: 0.1, aspect: 1.6 },
    { shape: SHAPE.BOLT, size: [0.2, 0.46], life: [0.06, 0.2], side: [3, 9], up: [-1, 6], drag: 9, jitter: 0.14, aspect: 2 },
    { rate: 0.5, hold: 0.26 }),
  water: style('water', { keywords: '水流、水刃、漩渦、水花', motion: '拋物線，濺起後落下' },
    { shape: SHAPE.DROP, size: [0.07, 0.17], life: [0.35, 0.65], side: [0.6, 1.8], up: [1.8, 3.8], drag: 0.4, gravity: 10, aspect: 0.3, stretch: 0.1 },
    { shape: SHAPE.DROP, size: [0.07, 0.2], life: [0.35, 0.7], side: [2, 5.5], up: [2, 6.5], drag: 0.7, gravity: 14, aspect: 0.4, stretch: 0.12 },
    { rate: 1, hold: 0.42 }),
  earth: style('earth', { keywords: '岩石、碎石、裂地、岩柱', motion: '沉重，拋起後落地彈一下，帶塵土' },
    { shape: SHAPE.ROCK, size: [0.07, 0.2], life: [0.45, 0.8], side: [0.3, 1.1], up: [1.2, 3], drag: 0.3, gravity: 7, bounce: 0.35, spin: 6 },
    { shape: SHAPE.ROCK, size: [0.08, 0.28], life: [0.5, 0.9], side: [1.8, 5], up: [2, 6.5], drag: 0.4, gravity: 17, bounce: 0.38, spin: 11 },
    { rate: 0.6, hold: 0.62, dust: true }),
  physical: style('physical', { keywords: '衝擊波、斬擊殘影、空氣震盪', motion: '起步極快、瞬間煞停，只留下直線' },
    { shape: SHAPE.SLIVER, size: [0.12, 0.24], life: [0.1, 0.2], side: [5, 9], up: [-0.4, 0.8], drag: 13, aspect: 4 },
    { shape: SHAPE.SLIVER, size: [0.14, 0.3], life: [0.12, 0.24], side: [12, 22], up: [-3, 6], drag: 14, aspect: 5 },
    { rate: 0.5, hold: 0.24 }),
});

/** 晶體系的土屬性角色：碎石與岩柱改成發光的晶體 */
const CRYSTAL = new Set(['aisa', 'vicky', 'elen', 'rico']);
export const isCrystal = ({ element, appearance }) => element === 'earth' && CRYSTAL.has(appearance.design);
/** 碎石的顏色：一般為岩石色，偶爾帶一塊角色的亮色 */
export const ROCK_COLORS = Object.freeze([0x8a7258, 0xb39a74, 0x6f5a46]);

export function getElementStyle(id) {
  const found = ELEMENT_STYLES[id];
  if (!found) throw new Error(`Unknown element style: ${id}`);
  return found;
}

/** 狀態與強化在角色身上冒出的粒子：異常狀態用造成它的元素，其餘用角色自己的元素 */
export const STATUS_ELEMENTS = Object.freeze({
  burn: 'fire', cinder: 'fire', brand: 'fire', shock: 'thunder', thunder_mark: 'thunder', kain_mark: 'thunder', rinya_scar: 'thunder',
  soaked: 'water', frost: 'water', frozen: 'water', rooted: 'earth', mired: 'earth', wind_shadow: 'wind', haste: 'wind', tailwind: 'wind',
});
