import { BASE_STATS } from './balanceConfig.js';

/**
 * 角色配置。戰鬥屬性與外觀分離：appearance 只給渲染層使用。
 * Milestone 1 只有兩個可對戰配置；元素與其他武器在後續里程碑加入，
 * 尚未實作的內容不會出現在遊戲選單中。
 */
export const CHARACTERS = Object.freeze({
  emberBlade: Object.freeze({
    id: 'emberBlade',
    name: '緋夜',
    title: '單手劍',
    weapon: 'sword',
    stats: BASE_STATS,
    appearance: Object.freeze({
      hair: 0xc8323a, hairDark: 0x8e1f33, eyes: '#e8662a', skin: 0xffe0cc,
      coat: 0xf4efe9, coatTrim: 0xc22f35, inner: 0x2b2433, legs: 0x2b2433,
      boots: 0x4a2230, metal: 0xe3b866, blade: 0xf6e9dd, glow: 0xff7a35,
      hairStyle: 'ponytail',
    }),
  }),
  duskWarden: Object.freeze({
    id: 'duskWarden',
    name: '暮衛',
    title: '單手劍',
    weapon: 'sword',
    stats: BASE_STATS,
    appearance: Object.freeze({
      hair: 0xdfe4f2, hairDark: 0x9aa6cf, eyes: '#5a6cf0', skin: 0xf6dccd,
      coat: 0x343a63, coatTrim: 0x8fb4ff, inner: 0x1b1d33, legs: 0x23264a,
      boots: 0x15172b, metal: 0xc4cfe6, blade: 0xdfe8ff, glow: 0x6d8dff,
      hairStyle: 'bob',
    }),
  }),
});
