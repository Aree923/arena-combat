import * as THREE from 'three';
import { COMBAT_STATE } from '../combat/CombatState.js';

const TIP = 0.69; // 箭尾到箭頭（公尺，骨架原尺寸）
const SKID_AT = 0.36; // 閃避落腳煞住的時刻（佔全長的比例），揚起塵土
const GRIP = [0, -0.045, 0];
const LINE = 0.052; // 箭比握把高多少

/**
 * 拉弓的光效：弦越滿，箭頭的雷光越亮，放箭的瞬間弓前炸開一圈。介面與 BladeSlash 相同。
 * 位置直接讀自骨骼，所以光永遠在箭上；時間讀自攻擊進度，與判定一致。
 */
export class BowShot {
  #fired = null; // 這次攻擊已經放了幾箭
  #count = 0;
  #dodgeTime = 1;
  #owed = 0;
  #nock = new THREE.Vector3();
  #grip = new THREE.Vector3();
  #aim = new THREE.Vector3();
  #tip = new THREE.Vector3();
  #v = new THREE.Vector3();

  /** @param {{particles:object, emitter:object, mark:Function}} tools */
  constructor(onSkid, { particles, emitter, mark }) {
    Object.assign(this, { onSkid, particles, emitter, mark });
  }

  #locate({ bones, group }) {
    bones.nock.getWorldPosition(this.#nock);
    this.#grip.set(...GRIP);
    this.#grip.z += LINE;
    bones.handL.localToWorld(this.#grip);
    this.#aim.subVectors(this.#grip, this.#nock).normalize();
    this.#tip.copy(this.#nock).addScaledVector(this.#aim, TIP * group.scale.x);
  }

  update(dt, view) {
    const { character, model } = view;
    const now = character.state.is(COMBAT_STATE.DODGING) ? character.state.time / character.dodge.duration : 1;
    if (now < 1 && this.#dodgeTime < SKID_AT && now >= SKID_AT) this.onSkid(view);
    this.#dodgeTime = now;
    const { attack } = character;
    if (!attack) {
      this.#fired = null;
      return;
    }
    if (this.#fired !== attack) Object.assign(this, { strong: attack.def.reaction === 'heavy' || attack.def.slot === 'ultimate' || attack.def.id === 'ethan_chain' }), this.#fired = attack, this.#count = 0;
    const { windup, waves = { count: 1, interval: 1 } } = attack.def;
    const { glow, light } = character.config.appearance;
    if (attack.elapsed < windup) {
      this.#owed = Math.min(3, this.#owed + dt * 60);
      if (attack.elapsed < windup * 0.35 || this.#owed < 1) return;
      this.#locate(model);
      const u = (attack.elapsed / windup - 0.35) / 0.65 + (attack.chargeRatio ?? 0) * 0.5;
      const size = (this.strong ? 0.34 : 0.2) * (0.35 + 0.65 * u);
      for (; this.#owed >= 1; this.#owed -= 1) {
        this.particles.spawn({ position: this.#tip, velocity: this.#v.set(0, 0, 0), color: glow, life: 0.06, size, soft: 1 });
        this.particles.spawn({ position: this.#tip, velocity: this.#v, color: light, life: 0.05, size: size * 0.45, soft: 0.6 });
        // 雷光從四周被吸進箭頭
        const a = Math.random() * Math.PI * 2;
        const r = 0.3 + Math.random() * 0.25;
        const p = this.#grip.copy(this.#tip).add(this.#v.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(view.model.group.quaternion));
        if (Math.random() < (this.strong ? 0.8 : 0.35)) this.particles.spawn({ position: p, velocity: this.#v.multiplyScalar(-6), color: Math.random() < 0.4 ? light : glow, life: 0.15, size: 0.05, drag: 0.5, stretch: 1.1 });
      }
      return;
    }
    while (this.#count < waves.count && attack.elapsed >= windup + this.#count * waves.interval) {
      this.#count += 1;
      this.#release(view, glow, light);
    }
  }

  /** 放箭：弓前一圈雷環、順著箭方向的閃光、弦上彈開的火花 */
  #release({ character, model }, glow, light) {
    this.#locate(model);
    const k = this.strong ? 0.9 : 0.42;
    const at = this.#tip.copy(this.#grip).addScaledVector(this.#aim, 0.22);
    this.mark(character, at, { form: 'round', size: 0.95 * k, life: 0.16 });
    this.particles.spawn({ position: at, velocity: this.#v.set(0, 0, 0), color: 0xfffbff, life: 0.06, size: 0.8 * k });
    for (let i = 0; i < 12 * k; i++) {
      this.#v.copy(this.#aim).multiplyScalar(9 + Math.random() * 10);
      this.#v.x += (Math.random() - 0.5) * 3;
      this.#v.y += (Math.random() - 0.5) * 3;
      this.#v.z += (Math.random() - 0.5) * 3;
      this.particles.spawn({ position: at, velocity: this.#v, color: i % 2 ? glow : light, life: 0.16, size: 0.06, drag: 5, stretch: 1.3 });
    }
    if (this.#aim.y < 0.6) return;
    // 朝天的一箭：雷箭一路竄進雲裡
    for (let i = 0; i < 16; i++) {
      const p = this.#nock.copy(at).addScaledVector(this.#aim, i * 0.42);
      this.particles.spawn({ position: p, velocity: this.#v.copy(this.#aim).multiplyScalar(26), color: i % 3 ? light : glow, life: 0.2 + i * 0.008, size: 0.17 - i * 0.005, drag: 1, stretch: 1.6 });
    }
  }

  dispose() {}
}
