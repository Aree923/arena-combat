import * as THREE from 'three';
import { el } from '../dom.js';
import { play } from './meter.js';
import { toScreen } from './plateLayout.js';

/**
 * 鎖定標記：四個角框住目標的外側，中間完全留空，不會蓋住臉與動作。
 * 換目標時由外往內收攏一次；目標倒地或解除鎖定時消失。
 */
export class LockMarker {
  #point = new THREE.Vector3();
  #id = null;

  constructor() {
    this.frame = el('div', { class: 'lock-frame' }, ...['tl', 'tr', 'bl', 'br'].map((c) => el('i', { class: c })));
    this.root = el('div', { class: 'lock', hidden: true }, this.frame);
  }

  reset() {
    this.#id = null;
    this.root.hidden = true;
  }

  /** @param {{id:string, view:object}|null} target */
  update(target, camera, width, height) {
    let box = null;
    if (target) {
      const { position, height: tall } = target.view;
      const top = toScreen(this.#point.copy(position).setY(position.y + tall + 0.06), camera, width, height);
      const foot = toScreen(this.#point.copy(position), camera, width, height);
      if (!top.behind && !foot.behind) {
        const h = Math.max(54, foot.y - top.y);
        box = { x: (top.x + foot.x) / 2, y: (top.y + foot.y) / 2, h, w: h * 0.74 };
      }
    }
    this.root.hidden = !box;
    if (!box) {
      if (!target) this.#id = null;
      return;
    }
    this.root.style.transform = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
    this.frame.style.width = `${Math.round(box.w)}px`;
    this.frame.style.height = `${Math.round(box.h)}px`;
    if (target.id === this.#id) return;
    this.#id = target.id;
    this.root.dataset.id = target.id;
    play(this.frame, [{ transform: 'translate(-50%, -50%) scale(1.7)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(0.94)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%, -50%)', opacity: 1 }], { duration: 320 });
  }
}
