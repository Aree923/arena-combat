/** 難度只調整反應與決策，不改變任何戰鬥數值。Milestone 1 僅提供基準設定。 */
export const DIFFICULTY = Object.freeze({
  baseline: Object.freeze({
    id: 'baseline',
    openingDelay: 0.8, // 開場觀察時間
    reaction: [0.12, 0.32], // 進入攻擊距離後，出手前的延遲
    rest: [0.55, 1.25], // 每次攻擊後的走位時間
    comboLength: [0.4, 0.35, 0.25], // 打一段、兩段、三段的機率
    counterChance: 0.75, // 受擊後立刻反擊的機率，否則先拉開距離
    keepDistance: 3.1, // 走位時想維持的距離
    strafeSpeed: 0.55, // 相對於全速的比例
  }),
});
