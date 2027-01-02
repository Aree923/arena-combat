import * as THREE from 'three';
import { BowShot } from './BowShot.js';
import { SHAPE } from './elementStyles.js';

const SILENT = new Set(['phil_phoenix', 'phil_bath']); // 這兩招不放箭

/** 菲爾的弓光：放箭沿用 BowShot，顏色來自她自己；E「浴火」轉身時，兩臂的翼羽拖出火 */
export class FeatherShot extends BowShot {
  #owed = 0;
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();

  update(dt, view) {
    const { attack, config } = view.character;
    if (!SILENT.has(attack?.def.id)) { super.update(dt, view); return; }
    if (attack.def.id !== 'phil_bath' || attack.elapsed > attack.def.windup + attack.def.active + 0.12) return;
    const { glow, light } = config.appearance;
    this.#owed = Math.min(8, this.#owed + dt * 180);
    for (; this.#owed >= 1; this.#owed -= 1) {
      const side = Math.random() < 0.5 ? 'L' : 'R';
      view.model.bones[`fore${side}`].localToWorld(this.#p.set(0, -0.3 * Math.random(), -0.35 * Math.random()));
      this.particles.spawn({ position: this.#p, velocity: this.#v.set(0, 0.7, 0), shape: SHAPE.FLAME, color: Math.random() < 0.35 ? light : glow, life: 0.18 + Math.random() * 0.16, size: 0.12 + Math.random() * 0.12, drag: 2, gravity: -2, aspect: 0.75 });
    }
  }
}
