import { buildWater } from './water.js';

/**
 * 試煉各區場景的切換。每一區是一個函式 (manager, glow) => ({ group, enter(), leave(), dispose() })，第一次進入時才建立。
 * 只留最近一區：再打同一區不必重建，換區時釋放上一區的顯示卡記憶體。
 * 沒有登記的區域沿用雲上神殿。
 */
const BUILDERS = { water: buildWater };

export class RegionScenes {
  #built = new Map();
  #current = null;

  constructor(manager, glow) {
    Object.assign(this, { manager, glow });
  }

  show(id) {
    const { arena } = this.manager;
    const next = Object.hasOwn(BUILDERS, id ?? '') ? id : null;
    if (next === this.#current) return;
    if (next && !this.#built.has(next)) {
      for (const [old, { leave, dispose }] of this.#built) {
        if (old === this.#current) leave();
        dispose();
      }
      this.#built.clear();
      const scene = BUILDERS[next](this.manager, this.glow);
      arena.group.add(scene.group);
      this.#built.set(next, scene);
    }
    const [before, after] = [this.#built.get(this.#current), this.#built.get(next)];
    if (before) { before.leave(); before.group.visible = false; }
    arena.home.visible = !after;
    if (after) { after.group.visible = true; after.enter(); }
    this.#current = next;
  }
}
