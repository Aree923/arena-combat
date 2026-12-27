import * as THREE from 'three';
import { ROCK_COLORS, SHAPE, getElementStyle, isCrystal } from './elementStyles.js';

const between = ([lo, hi]) => lo + (hi - lo) * Math.random();

/**
 * 依元素規範噴出粒子。所有特效都經過這裡，元素的形狀與運動只在 elementStyles.js 定義一次。
 * 顏色取自施放者：同屬性對戰時對手會換色，形狀仍相同。
 */
export class ElementEmitter {
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();

  /** @param {import('./ParticleEffects.js').ParticlePool} particles */
  constructor(particles) {
    this.particles = particles;
  }

  #color(style, owner, color, light) {
    if (style.id === 'earth' && owner && !isCrystal(owner.config) && Math.random() < 0.72) return ROCK_COLORS[Math.floor(Math.random() * ROCK_COLORS.length)];
    return Math.random() < 0.3 ? light : color;
  }

  /** 一顆粒子。dir 為水平方向角；沿圓周運動的元素會自動轉成切線方向 */
  #one(style, motion, position, dir, owner, { color, light, scale = 1, speed = 1, forward = null } = {}) {
    const { glow, light: tint } = owner?.config.appearance ?? {};
    const angle = motion.orbit ? dir + Math.PI / 2 : dir;
    const side = between(motion.side) * speed;
    this.#v.set(Math.sin(angle) * side, between(motion.up) * speed, Math.cos(angle) * side);
    if (forward) this.#v.add(forward);
    const flat = motion.shape === SHAPE.ROCK || (motion.shape === SHAPE.BOLT && side < 1); // 石塊與原地的電弧朝向隨機，其餘朝行進方向
    this.particles.spawn({
      position, velocity: this.#v, shape: motion.shape, color: this.#color(style, owner, color ?? glow, light ?? tint), life: between(motion.life), size: between(motion.size) * scale,
      drag: motion.drag, gravity: motion.gravity, turn: motion.turn, sway: motion.sway, jitter: motion.jitter, bounce: motion.bounce,
      spin: motion.spin ? (Math.random() - 0.5) * 2 * motion.spin : 0, aspect: motion.aspect, stretch: motion.stretch, angle: flat ? 0.01 + Math.random() * 6.28 : 0,
    });
  }

  /**
   * 指定位置與速度的一顆粒子，圖形仍是該元素的形狀。用來排出圖案（圓環、十字、螺旋…），所以不受重力影響。
   * @param {{life?:number, size?:number, drag?:number, bright?:boolean, long?:number}} [o] long 為沿行進方向拉長的倍數
   */
  mote(owner, x, y, z, vx, vy, vz, { life = 0.28, size = 0.2, drag = 2, bright = false, long } = {}) {
    const style = getElementStyle(owner.config.element);
    const { shape, aspect = 0, jitter, sway } = style.burst;
    const { glow, light } = owner.config.appearance;
    const rock = shape === SHAPE.ROCK;
    const small = { water: 0.7, earth: 0.8 }[style.id] ?? 1;
    this.#p.set(x, y, z);
    this.particles.spawn({
      position: this.#p, velocity: this.#v.set(vx, vy, vz), shape, color: bright ? light : this.#color(style, owner, glow, light), life: life * (0.8 + Math.random() * 0.4), size: size * small * (0.8 + Math.random() * 0.4),
      drag, jitter: jitter && jitter * 0.4, sway: sway && sway * 0.4, spin: rock ? 6 : 0, angle: rock ? 0.01 + Math.random() * 6 : 0, aspect: rock ? 0 : (long ?? aspect),
    });
  }

  dust(position, count, speed, size = 0.4) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.#p.set(position.x + Math.sin(a) * 0.2, (position.y ?? 0) + 0.12, position.z + Math.cos(a) * 0.2);
      this.particles.spawn({ position: this.#p, velocity: this.#v.set(Math.sin(a) * speed, 0.35 + Math.random() * 0.5, Math.cos(a) * speed), color: 0xd9c4a4, life: 0.4 + Math.random() * 0.3, size, drag: 4, soft: 1 });
    }
  }

  /**
   * 起手、蓄力與區域內持續冒出的粒子；count 是「每 1/60 秒」的量，會再乘上該元素的密度。
   * hollow 為 0..1，讓粒子避開中間那一圈：圍著角色而不蓋住動作。
   * @param {{color?:number, light?:number, scale?:number, element?:string, height?:number, hollow?:number}} [o]
   */
  ambient(owner, position, spread, count, o = {}) {
    const style = getElementStyle(o.element ?? owner.config.element);
    const wanted = count * style.rate;
    const n = Math.floor(wanted) + (Math.random() < wanted % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const inner = o.hollow ?? 0;
      const r = Math.sqrt(inner * inner + (1 - inner * inner) * Math.random()) * spread * 0.5;
      this.#p.set(position.x + Math.sin(a) * r, (position.y ?? 0) + 0.1 + Math.random() * (o.height ?? 0.5), position.z + Math.cos(a) * r);
      // 繞圈的粒子依半徑調整速度，才會貼著範圍打轉而不是飛出去
      const speed = style.ambient.orbit ? Math.min(1.4, 0.35 + r * 0.6) : 1;
      this.#one(style, style.ambient, this.#p, a, owner, { ...o, speed });
      if (style.dust && Math.random() < 0.18) this.dust(this.#p, 1, 0.5, 0.3 * (o.scale ?? 1));
    }
  }

  /** 命中與爆發。direction 為攻擊方向（沒有時向四周炸開），power 影響數量與速度 */
  burst(owner, position, count, { direction = null, power = 1, element, scale = 1, color, light, spread = 0 } = {}) {
    const style = getElementStyle(element ?? owner.config.element);
    const forward = direction ? new THREE.Vector3(direction.x, 0, direction.z).multiplyScalar({ thunder: 4, physical: 9, wind: 3 }[style.id] ?? 2.2) : null;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.#p.set(position.x + Math.sin(a) * spread * Math.random(), position.y, position.z + Math.cos(a) * spread * Math.random());
      this.#one(style, style.burst, this.#p, a, owner, { speed: power, scale, forward, color, light });
    }
    if (style.dust) this.dust(position, Math.ceil(count * 0.25), 2.2 * power);
  }

  /** 高速移動的拖尾：從 from 到 to，每一段距離留下一筆，朝移動方向拉長 */
  trail(owner, from, to, { height = 1.7, count = 3, scale = 1, element } = {}) {
    const style = getElementStyle(element ?? owner.config.element);
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const { glow, light } = owner.config.appearance;
    const grounded = style.id === 'earth';
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      this.#p.set(from.x + dx * t + (Math.random() - 0.5) * 0.45, grounded ? 0.12 : 0.2 + Math.random() * height, from.z + dz * t + (Math.random() - 0.5) * 0.45);
      this.#v.set(dx * 14, grounded ? 1.5 + Math.random() * 2 : 0, dz * 14);
      const { shape, aspect = 0, gravity, bounce, jitter, sway } = style.burst;
      this.particles.spawn({
        position: this.#p, velocity: this.#v, shape, color: this.#color(style, owner, glow, light), life: 0.14 + Math.random() * 0.2, size: between(style.ambient.size) * scale * (style.id === 'physical' ? 0.8 : 1),
        drag: 6, gravity: grounded ? gravity : 0, bounce, jitter, sway, aspect: aspect * 1.5, angle: grounded ? 0.01 + Math.random() * 6 : 0,
      });
      if (grounded) this.dust(this.#p, 1, 0.8, 0.34);
    }
  }

  /** 由上往下劈落的閃電：幾節首尾相接的電弧 */
  thunderbolt(owner, { x, z }, height = 6) {
    const { glow, light } = owner.config.appearance;
    for (let k = 0; k < 5; k++) {
      const seg = height / 5;
      for (const [size, color] of [[0.62, light], [1.1, glow]]) {
        this.#p.set(x, seg * (k + 0.5), z);
        this.particles.spawn({ position: this.#p, velocity: this.#v.set(0, -0.6, 0), shape: SHAPE.BOLT, color, life: 0.14 + Math.random() * 0.08, size, aspect: seg / size, drag: 0, jitter: 0.08 });
      }
    }
  }

  /** 向上衝起的元素柱：火柱、水柱、旋風、岩屑 */
  column(owner, { x, z }, radius, count) {
    const style = getElementStyle(owner.config.element);
    const lift = { fire: 7, water: 7.5, wind: 4, earth: 5, thunder: 2, physical: 6 }[style.id];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * radius * 0.7;
      this.#p.set(x + Math.sin(a) * r, 0.1 + Math.random() * 0.3, z + Math.cos(a) * r);
      this.#one(style, style.burst, this.#p, a, owner, { speed: 0.55, scale: 1.15, forward: new THREE.Vector3(0, lift * (0.4 + Math.random() * 0.6), 0) });
    }
    if (style.dust) this.dust({ x, y: 0, z }, 8, radius * 1.6, 0.5);
  }
}
