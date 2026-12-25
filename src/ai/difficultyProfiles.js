/** 難度只調整反應與決策，不改變任何戰鬥數值。Milestone 1 僅提供基準設定。 */
export const DIFFICULTY = Object.freeze({
  baseline: Object.freeze({
    id: 'baseline',
    openingDelay: 0.8, // 開場觀察時間
    reaction: [0.05, 0.2], // 進入攻擊距離後，出手前的延遲
    rest: [0.35, 0.9], // 每次攻擊後的走位時間
    comboLength: [0.2, 0.3, 0.5], // 打一段、兩段、三段的機率
    dodgeReaction: [0.1, 0.24], // 看見攻擊到按下閃避的時間
    dodgeChance: 0.6, // 對普通攻擊
    dodgeSkillChance: 0.7, // 對前搖明顯的技能
    escapeChance: 0.75, // 每次被連段時嘗試脫身的機率
    punishChance: 0.7, // 閃避成功後立刻反擊
    skillInterval: 0.45, // 每隔多久考慮一次技能
    skillChance: 0.35,
    counterChance: 0.75, // 受擊後立刻反擊的機率，否則先拉開距離
    keepDistance: 3.1, // 走位時想維持的距離
    strafeSpeed: 0.55, // 相對於全速的比例
  }),
});
