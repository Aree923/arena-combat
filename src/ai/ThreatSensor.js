import { hypot } from '../core/exactMath.js';
import { horizontalDistance, lerp } from '../core/math.js';
import { HIT_KIND } from '../skills/skillDefinitions.js';

const NOT_DIRECT = new Set([HIT_KIND.PROJECTILE, HIT_KIND.STRIKE, HIT_KIND.SELF]);

const PROJECTILE_REACT_TIME = 0.19; // 投射物抵達前多久察覺
const DODGE_LEAD = 0.1; // 在攻擊生效前多久閃避

/**
 * 判斷「現在該不該閃避」。只使用玩家也看得到的資訊（對手動作、投射物、地面火焰），
 * 且必須經過反應時間；每次攻擊只擲骰一次，不會反覆重試直到成功。
 */
export class ThreatSensor {
  #seen = new WeakSet();
  #pending = null;

  constructor({ character, target, profile, hazards, random }) {
    Object.assign(this, { character, target, profile, hazards, random });
  }

  #reach(def) {
    const chase = def.slot || def.heavy ? 0 : this.target.weapon.pursuit ?? 0;
    if (def.kind === HIT_KIND.AREA) return def.radius + (def.lunge ?? 0) + chase + 0.8;
    return def.range + (def.lunge ?? 0) + (def.dash ?? 0) + chase + 0.4;
  }

  /** @returns {boolean} 本步是否應該閃避 */
  update(dt) {
    this.#noticeAttack();
    this.#noticeProjectiles();
    this.#noticeStrikes();
    this.#noticeClones();
    if (!this.#pending) return false;
    this.#pending.delay -= dt;
    if (this.#pending.delay > 0) return false;
    const { willReact } = this.#pending;
    this.#pending = null;
    return willReact;
  }

  #notice(threat, chance, delay) {
    this.#seen.add(threat);
    this.#pending = { willReact: this.random() < chance, delay };
  }

  #noticeAttack() {
    const { attack } = this.target;
    if (!attack || this.#seen.has(attack) || NOT_DIRECT.has(attack.def.kind)) return;
    if (attack.charging) return; // 蓄力中無法預知何時出手，放開後才反應
    if (attack.elapsed > attack.def.windup) return;
    if (horizontalDistance(this.character.position, this.target.position) > this.#reach(attack.def)) return;
    const reaction = lerp(...this.profile.dodgeReaction, this.random());
    const chance = attack.def.slot ? this.profile.dodgeSkillChance : this.profile.dodgeChance;
    this.#notice(attack, chance, Math.max(reaction, attack.def.windup - attack.elapsed - DODGE_LEAD));
  }

  #noticeProjectiles() {
    for (const p of this.hazards?.projectiles ?? []) {
      if (p.owner === this.character || this.#seen.has(p)) continue;
      const dx = this.character.position.x - p.position.x;
      const dz = this.character.position.z - p.position.z;
      const approaching = dx * p.direction.x + dz * p.direction.z > 0;
      if (approaching && hypot(dx, dz) < Math.max(2.4, p.def.projectile.speed * PROJECTILE_REACT_TIME)) {
        // 普通射擊頻率高，不能每發都躲，否則遠程武器會被完全剋制
        this.#notice(p, p.def.slot ? this.profile.dodgeSkillChance : this.profile.dodgeShotChance, 0.03);
      }
    }
  }

  #noticeStrikes() {
    for (const s of this.hazards?.strikes ?? []) {
      if (s.owner === this.character || this.#seen.has(s) || s.remaining > 0.5) continue;
      if (horizontalDistance(s.position, this.character.position) > s.radius + 0.4) continue;
      this.#notice(s, this.profile.dodgeSkillChance, Math.max(0, s.remaining - DODGE_LEAD));
    }
  }

  /** 分身的每一劍都不重，和普通射擊一樣不必每下都躲 */
  #noticeClones() {
    for (const { owner, attack, position } of this.hazards?.clones ?? []) {
      if (owner === this.character || !attack || this.#seen.has(attack) || attack.elapsed > attack.def.windup) continue;
      if (horizontalDistance(this.character.position, position) > attack.def.range + 0.5) continue;
      this.#notice(attack, this.profile.dodgeShotChance * 0.5, Math.max(lerp(...this.profile.dodgeReaction, this.random()), attack.def.windup - attack.elapsed - DODGE_LEAD));
    }
  }

  /** 腳下是否有敵方火焰；有則回傳該區域 */
  hostileZone() {
    return (this.hazards?.zones ?? []).find(
      (z) => z.owner !== this.character && !z.def.zone.hidden && horizontalDistance(z.position, this.character.position) < z.radius + 0.6,
    );
  }
}
