import * as THREE from 'three';
import { MUZZLE } from '../animation/gunRig.js';
import { COMBAT_STATE } from '../combat/CombatState.js';
import { SHAPE } from './elementStyles.js';

const SPRAY = 0.55; // 閃避前段腳下濺起水花（佔全長的比例）
const STRONG = new Set(['amy_5', 'amy_bubble']);

/**
 * 水手槍的光效：重的一發先把水珠吸到槍口，開槍的瞬間濺出一圈水花。介面與 BladeSlash 相同。
 * 槍口位置直接讀自手骨；時間讀自攻擊進度，與判定一致。普通一發的水花很小，不會遮住人。
 */
export class GunShot {
  #fired = null; // 目前這次攻擊
  #count = 0; // 已經開了幾槍
  #owed = 0;
  #tip = new THREE.Vector3();
  #aim = new THREE.Vector3();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();

  /** @param {{particles:object, mark:Function}} tools */
  constructor(_onSkid, { particles, mark }) {
    Object.assign(this, { particles, mark });
  }

  #locate({ bones }) {
    bones.handR.localToWorld(this.#tip.set(...MUZZLE));
    bones.handR.localToWorld(this.#aim.set(MUZZLE[0], MUZZLE[1] + 0.3, MUZZLE[2]));
    this.#aim.subVectors(this.#tip, this.#aim).normalize();
  }

  update(dt, view) {
    const { character, model } = view;
    const { glow, light } = character.config.appearance;
    if (character.state.is(COMBAT_STATE.DODGING) && character.state.time < character.dodge.duration * SPRAY) this.#spray(dt, model, glow, light);
    const { attack } = character;
    if (!attack) { this.#fired = null; return; }
    const { def } = attack;
    if (this.#fired !== attack) { this.#fired = attack; this.#count = 0; this.strong = STRONG.has(def.id) || Boolean(def.heavy) || def.slot === 'ultimate'; }
    const { windup, waves = { count: 1, interval: 1 } } = def;
    if (attack.elapsed < windup) {
      if (this.strong && attack.elapsed > windup * 0.3) this.#gather(dt, model, (attack.elapsed / windup - 0.3) / 0.7 + (attack.chargeRatio ?? 0) * 0.5, glow, light);
      return;
    }
    while (this.#count < waves.count && attack.elapsed >= windup + this.#count * waves.interval) {
      this.#count += 1;
      this.#release(character, model, def, glow, light);
    }
  }

  /** 蓄水：四周的水珠被吸到槍口，聚成一顆發亮的水球 */
  #gather(dt, model, u, glow, light) {
    this.#owed = Math.min(3, this.#owed + dt * 60);
    if (this.#owed < 1) return;
    this.#locate(model);
    for (; this.#owed >= 1; this.#owed -= 1) {
      this.particles.spawn({ position: this.#tip, velocity: this.#v.set(0, 0, 0), color: glow, life: 0.06, size: 0.12 + 0.16 * u, soft: 1 });
      this.particles.spawn({ position: this.#tip, velocity: this.#v, color: light, life: 0.05, size: 0.06 + 0.07 * u, soft: 0.5 });
      if (Math.random() > 0.7) continue;
      const r = 0.22 + Math.random() * 0.22;
      this.#v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(r);
      this.#p.copy(this.#tip).add(this.#v);
      this.particles.spawn({ position: this.#p, velocity: this.#v.multiplyScalar(-6), color: Math.random() < 0.4 ? light : glow, life: 0.16, size: 0.05, drag: 0.4, stretch: 0.9 });
    }
  }

  /** 開槍：槍口一圈水環、往前噴的水線、往下掉的水珠 */
  #release(character, model, def, glow, light) {
    this.#locate(model);
    const k = this.strong ? 1 : 0.5;
    const at = this.#tip.addScaledVector(this.#aim, 0.06);
    this.mark(character, at, { form: 'round', size: this.strong ? 0.5 : 0.22, life: 0.14 });
    this.particles.spawn({ position: at, velocity: this.#v.set(0, 0, 0), color: 0xffffff, life: 0.05, size: 0.5 * k, soft: 0.8 });
    for (let i = 0; i < 16 * k; i++) {
      this.#v.copy(this.#aim).multiplyScalar(5 + Math.random() * 9);
      this.#v.x += (Math.random() - 0.5) * 3.4;
      this.#v.y += (Math.random() - 0.3) * 3;
      this.#v.z += (Math.random() - 0.5) * 3.4;
      this.particles.spawn({ position: at, velocity: this.#v, color: i % 2 ? glow : light, life: 0.18 + Math.random() * 0.12, size: 0.055, drag: 4, gravity: 9, stretch: 1.1 });
    }
    for (let i = 0; i < 8 * k; i++) {
      const a = Math.random() * Math.PI * 2;
      this.#v.set(Math.cos(a) * 1.3, 1 + Math.random() * 1.4, Math.sin(a) * 1.3);
      this.particles.spawn({ position: at, velocity: this.#v, color: i % 3 ? light : glow, life: 0.34, size: 0.06, drag: 1, gravity: 11, shape: SHAPE.DROP, aspect: 0.3 });
    }
    if (this.#aim.y < 0.5) return;
    // 往天上射的一發（雨星水域、星墜暴雨）：一道水柱竄上去，頂端散成星雨
    const reach = this.strong ? 16 : 9;
    for (let i = 0; i < reach; i++) {
      this.#p.copy(at).addScaledVector(this.#aim, i * 0.3);
      this.particles.spawn({ position: this.#p, velocity: this.#v.copy(this.#aim).multiplyScalar(17), color: i % 3 ? light : glow, life: 0.2 + i * 0.01, size: 0.15 - i * 0.004, drag: 1, gravity: 6, stretch: 1.5 });
    }
  }

  /** 滑水：兩腳後方往外濺起的水花 */
  #spray(dt, { bones }, glow, light) {
    this.#owed = Math.min(3, this.#owed + dt * 60);
    for (; this.#owed >= 1; this.#owed -= 1) {
      for (const foot of [bones.footL, bones.footR]) {
        foot.getWorldPosition(this.#p).setY(0.05);
        const a = Math.random() * Math.PI * 2;
        this.#v.set(Math.cos(a) * 1.5, 1.2 + Math.random() * 1.8, Math.sin(a) * 1.5);
        this.particles.spawn({ position: this.#p, velocity: this.#v, color: Math.random() < 0.5 ? light : glow, life: 0.28, size: 0.07, drag: 1, gravity: 10, stretch: 0.8 });
      }
    }
  }

  dispose() {}
}
