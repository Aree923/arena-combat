/** 51 娜塔：及膝雙馬尾，每邊四節 */
const TWIN = [[0.128, 1.505, -0.07], [0.176, 1.3, -0.1], [0.196, 1.05, -0.112], [0.2, 0.8, -0.106]];
export const NATA_BONES = ['L', 'R'].flatMap((side) => TWIN.map(([x, y, z], i) => [`twin${side}${i + 1}`, i ? `twin${side}${i}` : 'head', [side === 'L' ? x : -x, y, z]]));
