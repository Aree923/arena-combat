/** 67 艾莉絲：及腿平切長髮三節，左肩後方垂到膝的銀帶三節 */
const MANE = [[0, 1.42, -0.15], [0, 1.19, -0.17], [0, 0.96, -0.185]];
const SASH = [[0.112, 1.31, -0.07], [0.15, 1.05, -0.16], [0.18, 0.78, -0.215]];
export const ALICE_BONES = Object.freeze([['mane', 'head', MANE], ['sash', 'chest', SASH]].flatMap(([name, root, line]) => line.map((at, i) => [`${name}${i + 1}`, i ? `${name}${i}` : root, at])));
