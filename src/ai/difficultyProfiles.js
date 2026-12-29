/**
 * 難度設定。只描述反應時間與決策品質；
 * 任何戰鬥數值（HP、傷害、速度、冷卻）都不得出現在這裡。
 *
 * openingDelay     開場觀察時間
 * reaction         進入攻擊距離後，出手前的延遲
 * rest             每次攻擊後的走位時間
 * comboLength      打一段、兩段、三段的機率
 * dodgeReaction    看見攻擊到按下閃避的時間
 * dodgeChance      對普通攻擊的閃避機率；dodgeSkillChance 為對技能、dodgeShotChance 為對每一發普通射擊
 * escapeChance     被連段時嘗試脫身的機率
 * punishChance     閃避後立刻反擊的機率
 * openingChance    看見玩家出招後的空檔時，抓準反擊的機率
 * openingReaction  發現空檔到出手的時間
 * comboSkillChance 連段命中後取消後搖、接上技能的機率
 * skillInterval    每隔多久考慮一次技能；skillChance 為每次施放的機率
 * savesUltimate    是否保留大招，等玩家失衡或露出空檔才放
 * comboUltimate    連段命中後直接接大招（只有 Boss 的極限難度使用）
 * heavyChance      進攻時改用重攻擊的機率（對手失衡時大幅提高）
 * resourceSense    懂得等屬性資源累積後才用消耗型技能、並蓄滿觸發爆發的機率
 * counterChance    受擊後立刻反擊的機率，否則先拉開距離
 * retreat          HP 或韌性偏低且脫身未就緒時，後撤的機率
 * pressure         近戰被遠程拉開時，往前閃避並持續逼近的機率
 * chase            追擊遠程時，主動用閃避拉近距離的機率（每 0.4 秒考慮一次）
 * spacing          遠程被近戰貼身時，主動閃開的機率（每 0.4 秒考慮一次）
 * keepDistance     走位時想維持的距離；strafeSpeed 為相對全速的比例
 */
export const DIFFICULTY = Object.freeze({
  easy: Object.freeze({
    id: 'easy', name: '簡單', summary: '出手慢、很少閃避，適合熟悉操作。',
    openingDelay: 1.5, reaction: [0.35, 0.75], rest: [1.0, 2.0], comboLength: [0.6, 0.3, 0.1],
    dodgeReaction: [0.22, 0.42], dodgeChance: 0.15, dodgeSkillChance: 0.3, dodgeShotChance: 0.08, escapeChance: 0.2, punishChance: 0.3,
    openingChance: 0, openingReaction: [0.3, 0.5], comboSkillChance: 0,
    skillInterval: 0.9, skillChance: 0.16, savesUltimate: false,
    heavyChance: 0.12, resourceSense: 0,
    counterChance: 0.3, retreat: 0, pressure: 0.1, chase: 0, spacing: 0.05, keepDistance: 3.4, strafeSpeed: 0.4,
  }),
  normal: Object.freeze({
    id: 'normal', name: '普通', summary: '會閃避、脫身與反擊，亂打會吃虧。',
    openingDelay: 0.8, reaction: [0.05, 0.2], rest: [0.3, 0.8], comboLength: [0.15, 0.3, 0.55],
    dodgeReaction: [0.1, 0.24], dodgeChance: 0.6, dodgeSkillChance: 0.7, dodgeShotChance: 0.3, escapeChance: 0.75, punishChance: 0.75,
    openingChance: 0.35, openingReaction: [0.12, 0.25], comboSkillChance: 0.2,
    skillInterval: 0.45, skillChance: 0.35, savesUltimate: false,
    heavyChance: 0.22, resourceSense: 0.6,
    counterChance: 0.75, retreat: 0.35, pressure: 0.3, chase: 0.05, spacing: 0.25, keepDistance: 3.2, strafeSpeed: 0.55,
  }),
  hard: Object.freeze({
    id: 'hard', name: '困難', summary: '專抓出招後的空檔，會用連段接技能，大招留到關鍵時刻。',
    openingDelay: 0.4, reaction: [0, 0.08], rest: [0.05, 0.22], comboLength: [0.05, 0.1, 0.85],
    dodgeReaction: [0.05, 0.13], dodgeChance: 0.86, dodgeSkillChance: 0.88, dodgeShotChance: 0.7, escapeChance: 0.95, punishChance: 0.95,
    openingChance: 0.95, openingReaction: [0.05, 0.12], comboSkillChance: 0.6,
    skillInterval: 0.3, skillChance: 0.6, savesUltimate: true,
    heavyChance: 0.28, resourceSense: 1,
    counterChance: 0.92, retreat: 0.6, pressure: 0.6, chase: 0.2, spacing: 0.5, keepDistance: 3.6, strafeSpeed: 0.75,
  }),
});

export const DEFAULT_DIFFICULTY = 'normal';

export function getDifficulty(id) {
  const profile = DIFFICULTY[id];
  if (!profile) throw new Error(`Unknown difficulty: ${id}`);
  return profile;
}
