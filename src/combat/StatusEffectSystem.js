import { STATUS_EFFECTS } from '../config/balanceConfig.js';

/** 管理單一角色身上的狀態（減益與增益）。重複附加只會刷新，不會疊加。 */
export class StatusEffects {
  #active = new Map();

  has(id) {
    return this.#active.has(id);
  }

  get ids() {
    return [...this.#active.keys()];
  }

  #product(key) {
    let value = 1;
    for (const { def } of this.#active.values()) value *= def[key] ?? 1;
    return value;
  }

  get speedScale() {
    return this.#product('speed');
  }

  get damageTakenScale() {
    return this.#product('damageTaken');
  }

  /** 護盾或磐石期間，受擊不會中斷動作 */
  get hasArmor() {
    return [...this.#active.values()].some((e) => e.def.armor || e.shield > 0);
  }

  get shield() {
    return this.#active.get('shield')?.shield ?? 0;
  }

  apply(id, source) {
    const def = STATUS_EFFECTS[id];
    if (!def) throw new Error(`Unknown status: ${id}`);
    const existing = this.#active.get(id);
    // 保留原本的跳動節奏，避免反覆刷新造成額外或遺漏的跳動
    this.#active.set(id, { def, source, remaining: def.duration, tick: existing?.tick ?? def.interval, shield: def.shield ?? 0 });
  }

  /** 護盾先吸收傷害；回傳剩餘傷害 */
  absorb(damage) {
    const effect = this.#active.get('shield');
    if (!effect) return damage;
    const absorbed = Math.min(effect.shield, damage);
    effect.shield -= absorbed;
    if (effect.shield <= 0) this.#active.delete('shield');
    return damage - absorbed;
  }

  /** @param {(amount:number, source:object, id:string)=>void} onTick 傷害為正、治療為負 */
  update(dt, onTick) {
    for (const [id, effect] of [...this.#active]) {
      effect.remaining -= dt;
      if (effect.def.interval) {
        effect.tick -= dt;
        if (effect.tick <= 1e-9) {
          effect.tick += effect.def.interval;
          onTick((effect.def.damage ?? 0) - (effect.def.heal ?? 0), effect.source, id);
        }
      }
      if (effect.remaining <= 1e-9) this.#active.delete(id);
    }
  }

  clear() {
    this.#active.clear();
  }
}
