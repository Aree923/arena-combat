import { STATUS_EFFECTS } from '../config/balanceConfig.js';

/** 管理單一角色身上的狀態（減益與增益）。重複附加會刷新時間；只有設定 maxStacks 的狀態才會疊層。 */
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

  /** 除了 id 以外，還有沒有別的減速 */
  slowedBesides(id) {
    for (const [key, { def }] of this.#active) if (key !== id && def.speed < 1) return true;
    return false;
  }

  /** 普通攻擊的傷害加成（附刃類增益） */
  get basicDamageScale() {
    return this.#product('basicDamage');
  }

  /** 普通攻擊額外附加的狀態 */
  get basicStatus() {
    return [...this.#active.values()].find((e) => e.def.basicStatus)?.def.basicStatus ?? null;
  }

  /** @param {number} [extra] 額外持續秒數 */
  apply(id, source, extra = 0) {
    const def = STATUS_EFFECTS[id];
    if (!def) throw new Error(`Unknown status: ${id}`);
    const existing = this.#active.get(id);
    // 保留原本的跳動節奏，避免反覆刷新造成額外或遺漏的跳動
    this.#active.set(id, {
      def, source, remaining: def.duration + extra, tick: existing?.tick ?? def.interval,
      stacks: Math.min(def.maxStacks ?? 1, (existing?.stacks ?? 0) + 1),
    });
  }

  stacks(id) {
    return this.#active.get(id)?.stacks ?? 0;
  }

  /** 消耗一層；用完就移除 */
  consume(id) {
    const effect = this.#active.get(id);
    if (!effect) return;
    effect.stacks -= 1;
    if (effect.stacks <= 0) this.#active.delete(id);
  }

  /** 移除狀態，回傳移除前的層數 */
  remove(id) {
    const count = this.stacks(id);
    this.#active.delete(id);
    return count;
  }

  /** @param {(amount:number, source:object, id:string)=>void} onTick 傷害為正、治療為負 */
  update(dt, onTick) {
    for (const [id, effect] of [...this.#active]) {
      effect.remaining -= dt;
      if (effect.def.interval) {
        effect.tick -= dt;
        if (effect.tick <= 1e-9) {
          effect.tick += effect.def.interval;
          onTick((effect.def.damage ?? 0) * (effect.def.perStack ? effect.stacks : 1) - (effect.def.heal ?? 0), effect.source, id);
        }
      }
      if (effect.remaining <= 1e-9) this.#active.delete(id);
    }
  }

  clear() {
    this.#active.clear();
  }
}
