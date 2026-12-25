import { LOCK_ON } from '../config/gameConfig.js';
import { horizontalDistance } from '../core/math.js';

/** 鎖定目標的取得、驗證與切換。支援多個候選目標。 */
export class LockOnSystem {
  #target = null;

  /**
   * @param {object} owner 鎖定者
   * @param {() => object[]} getCandidates 可鎖定的敵人清單
   * @param {(target:object|null) => void} [onChange]
   */
  constructor(owner, getCandidates, onChange = () => {}) {
    this.owner = owner;
    this.getCandidates = getCandidates;
    this.onChange = onChange;
  }

  get target() {
    return this.#target;
  }

  #isValid(target, range) {
    return !!target && target.isAlive && horizontalDistance(this.owner.position, target.position) <= range;
  }

  #set(target) {
    if (target === this.#target) return;
    this.#target = target;
    this.onChange(target);
  }

  #sorted() {
    const distance = (c) => horizontalDistance(this.owner.position, c.position);
    return this.getCandidates()
      .filter((c) => this.#isValid(c, LOCK_ON.acquireRange))
      .sort((a, b) => distance(a) - distance(b));
  }

  acquireNearest() {
    this.#set(this.#sorted()[0] ?? null);
    return this.#target;
  }

  release() {
    this.#set(null);
  }

  /** Tab：未鎖定→鎖定最近；多目標→下一個；只有一個目標→解除 */
  cycle() {
    const candidates = this.#sorted();
    if (!this.#target) return this.acquireNearest();
    const others = candidates.filter((c) => c !== this.#target);
    if (others.length === 0) this.release();
    else {
      const index = candidates.indexOf(this.#target);
      this.#set(candidates[(index + 1) % candidates.length]);
    }
    return this.#target;
  }

  /** 每步驗證：死亡或超出距離時自動解除 */
  update() {
    if (this.#target && !this.#isValid(this.#target, LOCK_ON.breakRange)) this.release();
  }
}
