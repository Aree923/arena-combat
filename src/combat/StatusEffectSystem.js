import { STATUS_EFFECTS } from '../config/balanceConfig.js';

/** 管理單一角色身上的持續狀態。重複附加只會刷新時間，不會疊加。 */
export class StatusEffects {
  #active = new Map();

  has(id) {
    return this.#active.has(id);
  }

  apply(id, source) {
    const def = STATUS_EFFECTS[id];
    if (!def) throw new Error(`Unknown status: ${id}`);
    const existing = this.#active.get(id);
    // 保留原本的跳動節奏，避免反覆刷新造成額外或遺漏的傷害
    this.#active.set(id, { def, source, remaining: def.duration, tick: existing?.tick ?? def.interval });
  }

  /** @param {(damage:number, source:object, id:string)=>void} onDamage */
  update(dt, onDamage) {
    for (const [id, effect] of [...this.#active]) {
      effect.remaining -= dt;
      effect.tick -= dt;
      if (effect.tick <= 1e-9) {
        effect.tick += effect.def.interval;
        onDamage(effect.def.damage, effect.source, id);
      }
      if (effect.remaining <= 1e-9) this.#active.delete(id);
    }
  }

  clear() {
    this.#active.clear();
  }
}
