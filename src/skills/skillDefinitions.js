import { SWING } from '../weapons/weaponDefinitions.js';

/** 命中方式。每一種在 CombatSystem 有各自的判定。 */
export const HIT_KIND = Object.freeze({ MELEE: 'melee', AREA: 'area', PROJECTILE: 'projectile' });

/**
 * 技能定義。沿用攻擊的三階段時間，因此與動畫、判定同步的方式完全相同。
 * 額外欄位：
 *   cooldown / energyCost  使用條件
 *   dash        有效時間內的突進距離
 *   radius      範圍技半徑
 *   projectile  投射物速度、寬度與最遠距離
 *   waves       投射物波數與間隔；每一波都會重新瞄準
 *   zone        施放後留在地面的持續區域
 *   armor       前搖與有效時間內受擊不會中斷（仍會受傷）
 *   status      命中附加的狀態
 */
export const SKILLS = Object.freeze({
  fire_dash: Object.freeze({
    id: 'fire_dash', name: '焰突', slot: 'skill1', animation: 'skill1', kind: HIT_KIND.MELEE,
    swing: SWING.THRUST, multiplier: 1.3, windup: 0.24, active: 0.22, recovery: 0.36, chainAfter: null,
    range: 2.2, arc: 2.0, height: 1.9, reaction: 'heavy', knockback: 4, poise: 25,
    lunge: 0, dash: 5, dodgeable: true, cooldown: 7, energyGain: 10, status: 'burn',
  }),
  fire_ring: Object.freeze({
    id: 'fire_ring', name: '熾環', slot: 'skill2', animation: 'skill2', kind: HIT_KIND.AREA,
    multiplier: 1.1, windup: 0.52, active: 0.1, recovery: 0.42, chainAfter: null,
    radius: 3.4, height: 0.9, reaction: 'knockback', knockback: 9, poise: 35,
    lunge: 0, dodgeable: true, cooldown: 12, energyGain: 10, status: 'burn',
    zone: Object.freeze({ duration: 4, interval: 0.5, damage: 14, height: 0.8 }),
  }),
  fire_wave: Object.freeze({
    id: 'fire_wave', name: '緋焰天墜', slot: 'ultimate', animation: 'ultimate', kind: HIT_KIND.PROJECTILE,
    multiplier: 1.35, windup: 0.85, active: 0.9, recovery: 0.55, chainAfter: null,
    range: 20, height: 2.4, reaction: 'knockback', knockback: 14, poise: 60,
    lunge: 0, dodgeable: true, armor: true, cooldown: 1, energyCost: 100, energyGain: 0, status: 'burn',
    // 三波間隔短於閃避冷卻：一次閃避躲不掉全部，要靠閃避的位移和時機配合
    waves: Object.freeze({ count: 3, interval: 0.4 }), steerActive: true,
    /** 最後一波之前的覆寫：若提早擊退，恢復保護會讓後面的波次失效 */
    earlyWave: Object.freeze({ reaction: 'heavy', knockback: 3, poise: 15 }),
    projectile: Object.freeze({ speed: 16, turnRate: 0.9, halfWidth: 1.9, thickness: 0.5, range: 20, spawnDistance: 0.9 }),
  }),
});
