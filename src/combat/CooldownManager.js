/** 統一管理冷卻。目前供閃避使用；Milestone 3 的技能沿用同一份規則。 */
export class CooldownManager {
  #remaining = new Map();

  start(id, duration) {
    this.#remaining.set(id, duration);
  }

  remaining(id) {
    return this.#remaining.get(id) ?? 0;
  }

  isReady(id) {
    return this.remaining(id) <= 0;
  }

  tick(dt) {
    for (const [id, time] of this.#remaining) {
      if (time <= dt) this.#remaining.delete(id);
      else this.#remaining.set(id, time - dt);
    }
  }
}
