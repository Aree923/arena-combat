import * as THREE from 'three';
import { BowShot } from './BowShot.js';

const PRISM = [0xffb3c8, 0xffe3a0, 0xb8f2d0, 0x9fdcff, 0xb9b4ff]; // 折出來的五道光
const SILENT = new Set(['elsa_e', 'elsa_u']); // 水鏡牆不放箭；萬鏡箭雨由專屬場景演出

/** 艾莎的弓光：放箭沿用 BowShot；Q 的箭穿過六塊水晶石圍成的稜鏡時，折成五種顏色往外散開 */
export class PrismShot extends BowShot {
  #split = null;
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();

  update(dt, view) {
    const { attack, yaw } = view.character;
    const id = attack?.def.id;
    if (!SILENT.has(id)) super.update(dt, view);
    if (id !== 'elsa_q') { this.#split = null; return; }
    if (this.#split === attack || attack.elapsed < attack.def.windup) return;
    this.#split = attack;
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    for (let i = 0; i < 40; i++) {
      const lane = (i % 5) - 2;
      const a = yaw + lane * 0.34;
      const speed = 7 + Math.random() * 9;
      this.particles.spawn({ position: this.#p.set(view.position.x + s * 1.05, 1.42 + (Math.random() - 0.5) * 0.12, view.position.z + c * 1.05), velocity: this.#v.set(Math.sin(a) * speed, (Math.random() - 0.5) * 0.8, Math.cos(a) * speed), color: PRISM[lane + 2], life: 0.26, size: 0.085, drag: 4, stretch: 1.6 });
    }
  }
}
