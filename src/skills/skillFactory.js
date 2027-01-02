import { RANGED_REACH } from '../config/balanceConfig.js';

/** 命中方式。每一種在 CombatSystem 有各自的判定。 */
export const HIT_KIND = Object.freeze({
  MELEE: 'melee', // 身前扇形
  AREA: 'area', // 以自身為中心
  PROJECTILE: 'projectile',
  STRIKE: 'strike', // 延遲落下的定點打擊
  SELF: 'self', // 強化自身，不直接造成傷害
});

/**
 * 技能定義。沿用攻擊的三階段時間，因此與動畫、判定同步的方式完全相同。
 *   ai           AI 考慮使用的距離範圍 [最近, 最遠]
 *   cooldown / energyCost  使用條件
 *   dash         有效時間內的突進距離
 *   waves        重複放出投射物或打擊的次數與間隔；每次重新瞄準
 *   multiHit     有效時間內的重複命中次數與間隔；growth 為範圍技能每一段增加的半徑
 *   early        最後一次之前的覆寫：若提早擊退，恢復保護會讓後面的段數失效
 *                多段大招的總時間短於閃避冷卻，因此一次閃避躲不掉全部
 *   strike       落點（target 目標腳下 / forward 往前推進 / self 沿途落下）、延遲與半徑；skill 指定另一筆命中資料；lead 依目標移動方向預判的比例；follow 落下前追蹤目標的速度；growth 每一波增加的半徑；zone 落下後留下的區域；phantom 由殘影揮出
 *   zone         持續區域；pull 為每秒牽引距離；follow 為追蹤目標的速度（低於跑速，可以甩開）；eruption / finale 為每次跳動與結束時引爆的技能；status 為跳動時附加的狀態
 *                hidden 不顯示地面圖案；cage 為石柱牢籠，只能用閃避離開
 *   blast        命中時在目標身上再引爆的衍生技能
 *   trail        投射物沿路留下的區域：skill 與每隔幾公尺一處（寫在 projectile）
 *   attach       區域跟著施放者移動（寫在 zone）；place: 'trace' 為瞬移前的位置（寫在 strike）
 *   draw         畫出分身（見 CloneSystem）：count 幾個、rally 全體出現在對手面前、burst 接著逐一引爆（skill 傷害、fuse 秒後第一個、之後每隔 gap 秒一個）、trace 起步處留一個、onMiss 沒打中時身旁再畫一個
 *   encore       大招追加：status 每有一層就多一波，每放出一波扣一層；interval 間隔；worth 為 AI 想等到的層數；finale 最後一刺之後 after 秒引爆筆跡（skill 傷害，每追加一波多 perWave 倍率）
 *   rush         每一波先瞬身到目標面前 reach 公尺，hold 秒後再瞬身到 scatter 範圍內、和上一個位置明顯不同的方向；bind 命中後定住對手幾秒（每一刺重新計算），霸體與不屈也會被定住
 *   encase       大招期間把自己冰封，從起手到有效時間結束完全無敵，結束時原地引爆這筆衍生打擊
 *   shatters     這一擊是破冰（發出 iceBroken）
 *   certain      必中：不看落點距離、閃避無敵與恢復保護
 *   unbinds      命中時解除定身，讓擊退生效
 *   blink        生效瞬間移動到目標身後；behind 為落點與目標的距離
 *   wants        AI 會等目標身上的狀態疊到指定層數再使用
 *   buffs        施放時給自己的狀態
 *   spend        施放時消耗屬性資源：max 上限、damage 滿額時的傷害加成、buffDuration 滿額時的增益延長秒數
 *   reel         命中時把對手拉到施放者面前幾公尺處：不論打中時多遠都停在同一個位置，已經更近就不動；霸體拉不動
 *   derived      由被動或區域衍生，不產生資源
 *   sound        音效：cast 起手、impact 生效、pitch 音高倍率（見 soundDefinitions）
 *   fx           特效覆寫：density 粒子密度、color / light 顏色
 *   armor        前搖與有效時間內受擊不會中斷（仍會受傷）
 *   status       命中附加的狀態
 */
const SOUND_PITCH = { skill1: 1, skill2: 0.84, ultimate: 0.66 };

export const skill = (slot, o) => Object.freeze({
  // 每個技能都有自己的音效設定；可在技能資料中覆寫，專屬技能以 family 指定屬性
  sound: Object.freeze({ cast: `${o.family ?? o.id.split('_')[0]}_cast`, impact: `${o.family ?? o.id.split('_')[0]}_impact`, pitch: SOUND_PITCH[slot] }),
  slot, animation: o.id, chainAfter: null, height: 1.9, reaction: 'heavy', knockback: 4, poise: 25, lunge: 0,
  multiplier: 1, dodgeable: true, energyGain: slot === 'ultimate' ? 0 : 10,
  ...(slot === 'ultimate' && { energyCost: 100, cooldown: 1, armor: true }),
  ...o,
});
export const wave = (o) => Object.freeze({ style: 'wave', thickness: 0.5, range: 20, spawnDistance: 0.9, ...o });
/** 箭與子彈：射程依武器縮短，和普攻相同（見 RANGED_REACH） */
export const arrow = ({ range = 20, ...o }) => Object.freeze({ style: 'arrow', thickness: 0.3, spawnDistance: 0.7, halfWidth: 0.2, speed: 32, ...o, range: range * RANGED_REACH[o.style === 'bullet' ? 'pistol' : 'bow'] });
