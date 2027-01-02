/** 50 水鏡・艾莎的專屬骨骼：平切長直髮四節，身後六塊水晶石各一根（位置和原本的模型相同） */
export const STONES = Object.freeze([['L', 0.35, 1.6, -0.15], ['L', 0.465, 1.232, -0.17], ['L', 0.39, 0.822, -0.19], ['R', -0.35, 1.6, -0.15], ['R', -0.465, 1.232, -0.17], ['R', -0.39, 0.822, -0.19]].map(([side, ...at], i) => Object.freeze({ name: `stone${side}${(i % 3) + 1}`, at: Object.freeze(at) })));
const MANE = [[0, 1.42, -0.15], [0, 1.22, -0.19], [0, 1.02, -0.2], [0, 0.84, -0.19]];
export const ELSA_BONES = Object.freeze([...MANE.map((q, i) => [`mane${i + 1}`, i ? `mane${i}` : 'head', q]), ...STONES.map(({ name, at }) => [name, 'hips', at])]);
