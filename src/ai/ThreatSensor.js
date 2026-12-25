import { horizontalDistance, lerp } from '../core/math.js';
import { HIT_KIND } from '../skills/skillDefinitions.js';

const PROJECTILE_REACT_DISTANCE = 3;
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
    if (def.kind === HIT_KIND.AREA) return def.radius + 0.8;
    return def.range + (def.lunge ?? 0) + (def.dash ?? 0) + 0.4;
  }

  /** @returns {boolean} 本步是否應該閃避 */
  update(dt) {
    this.#noticeAttack();
    this.#noticeProjectiles();
    if (!this.#pending) return false;
    this.#pending.delay -= dt;
    if (this.#pending.delay > 0) return false;
    const { willDodge } = this.#pending;
    this.#pending = null;
    return willDodge;
  }

  #notice(threat, chance, delay) {
    this.#seen.add(threat);
    this.#pending = { willDodge: this.random() < chance, delay };
  }

  #noticeAttack() {
    const { attack } = this.target;
    if (!attack || this.#seen.has(attack) || attack.def.kind === HIT_KIND.PROJECTILE) return;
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
      if (approaching && Math.hypot(dx, dz) < PROJECTILE_REACT_DISTANCE) {
        this.#notice(p, this.profile.dodgeSkillChance, 0.03);
      }
    }
  }

  /** 腳下是否有敵方火焰；有則回傳該區域 */
  hostileZone() {
    return (this.hazards?.zones ?? []).find(
      (z) => z.owner !== this.character && horizontalDistance(z.position, this.character.position) < z.radius + 0.6,
    );
  }
}
