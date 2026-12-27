import * as THREE from 'three';
import { el } from '../dom.js';
import { toScreen } from './plateLayout.js';

const POOL = 18;
const LIFE = 0.75;

/** 傷害數字：固定數量的節點輪流使用 */
export class DamageNumbers {
  #next = 0;
  #point = new THREE.Vector3();

  constructor() {
    this.items = Array.from({ length: POOL }, () => ({ node: el('div', { class: 'number', hidden: true }), life: 0, position: new THREE.Vector3(), drift: 0 }));
    this.root = el('div', { class: 'numbers' }, ...this.items.map((n) => n.node));
  }

  reset() {
    for (const n of this.items) {
      n.life = 0;
      n.node.hidden = true;
    }
  }

  /** @param {{position:object}} target */
  show(target, damage, { taken = false, big = false, small = false } = {}) {
    const n = this.items[this.#next];
    this.#next = (this.#next + 1) % POOL;
    n.life = LIFE;
    n.drift = (Math.random() - 0.5) * 60;
    n.position.copy(target.position).setY(target.position.y + 1.5);
    n.node.textContent = String(damage);
    n.node.className = `number${taken ? ' taken' : ''}${big ? ' big' : ''}${small ? ' small' : ''}`;
  }

  update(dt, camera, width, height) {
    for (const n of this.items) {
      if (n.life <= 0) continue;
      n.life -= dt;
      const screen = toScreen(this.#point.copy(n.position), camera, width, height);
      n.node.hidden = n.life <= 0 || screen.behind;
      if (n.node.hidden) continue;
      const t = 1 - n.life / LIFE;
      const pop = 1 + Math.max(0, 1 - t * 7) * 0.8;
      const rise = 60 * (1 - (1 - t) ** 3);
      n.node.style.opacity = String(Math.min(1, (1 - t) * 3));
      n.node.style.transform = `translate(${screen.x + n.drift * t}px, ${screen.y - rise}px) translate(-50%, -50%) scale(${pop})`;
    }
  }
}
