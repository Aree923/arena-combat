import * as THREE from 'three';
import { SWING } from '../weapons/weaponDefinitions.js';
import { ParticlePool } from './ParticleEffects.js';
import { CharacterVFX } from './CharacterVFX.js';
import { FireVFX } from './FireVFX.js';
import { NatureVFX } from './NatureVFX.js';
import { SkillVFX } from './SkillVFX.js';
import { SlashArc } from './SlashArc.js';

const RING_COUNT = 8;

/** 訂閱戰鬥事件產生特效。所有資源皆為固定容量的池，戰鬥結束時整批釋放。 */
export class VFXManager {
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();

  /** @param {import('../entities/CharacterView.js').CharacterView[]} views */
  constructor(scene, events, views, hazards) {
    this.views = views;
    this.particles = new ParticlePool(scene);
    this.slashes = views.map((v) => new SlashArc(scene, v.character.config.appearance.glow));
    this.skills = new SkillVFX(scene, views, hazards, this.particles);
    this.exclusive = new CharacterVFX(scene, events, views, hazards, this.particles);
    this.fire = new FireVFX(scene, views, hazards, this.particles);
    this.nature = new NatureVFX(scene, views, hazards, this.particles);
    this.rings = Array.from({ length: RING_COUNT }, () => this.#createRing(scene));
    this.nextRing = 0;
    events.on('hit', (e) => this.#onHit(e));
    events.on('evaded', ({ target }) => this.#onEvaded(target));
    events.on('staggered', ({ target }) => this.#onStaggered(target));
    events.on('skillReleased', (e) => this.#onSkillReleased(e));
    events.on('charged', ({ character }) => this.#onCharged(character));
    events.on('burst', ({ character }) => this.#onBurst(character));
    events.on('strikeLanded', ({ strike }) => this.#onStrike(strike));
    events.on('escaped', ({ character }) => this.#ring(this.#p.copy(character.position).setY(1), 0xffffff, { size: 1.3, life: 0.3 }));
    events.on('blinked', (e) => this.#onBlinked(e));
    events.on('dodged', ({ character }) => this.#dust(character.position, 8, 1.6));
  }

  #createRing(scene) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1, 40),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    mesh.visible = false;
    mesh.renderOrder = 3;
    mesh.userData.life = 0;
    scene.add(mesh);
    return mesh;
  }

  #ring(position, color, { flat = false, size = 1, life = 0.25 } = {}) {
    const ring = this.rings[this.nextRing];
    this.nextRing = (this.nextRing + 1) % RING_COUNT;
    ring.position.copy(position);
    ring.material.color.set(color);
    Object.assign(ring.userData, { life, max: life, size, flat });
    if (flat) ring.rotation.set(-Math.PI / 2, 0, 0);
  }

  #onHit({ attacker, target, direction, attack }) {
    const heavy = attack.reaction === 'knockback';
    this.views.find((v) => v.character === target)?.flash();
    const color = attacker.config.appearance.glow;
    const p = this.#p.set(target.position.x - direction.x * 0.25, target.position.y + 1.1, target.position.z - direction.z * 0.25);
    this.#ring(p, 0xfff1d6, { size: heavy ? 1.5 : 0.85, life: heavy ? 0.32 : 0.22 });
    this.particles.spawn({ position: p, velocity: this.#v.set(0, 0, 0), color: 0xfffbef, life: 0.08, size: heavy ? 1.3 : 0.8 });
    if (heavy) this.#dust(target.position, 12, 3);
    const p2 = this.#p.set(target.position.x - direction.x * 0.25, target.position.y + 1.1, target.position.z - direction.z * 0.25);
    const tangent = attack.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
    // 火花沿揮砍切線噴出；下劈則向兩側炸開
    for (let i = 0; i < (heavy ? 44 : 26); i++) {
      const along = heavy ? (Math.random() - 0.5) * 12 : (2 + Math.random() * 7) * tangent;
      this.#v.set(
        direction.z * along + direction.x * (Math.random() * 5) + (Math.random() - 0.5) * 5,
        (Math.random() - 0.3) * 6,
        -direction.x * along + direction.z * (Math.random() * 5) + (Math.random() - 0.5) * 5,
      );
      this.particles.spawn({ position: p2, velocity: this.#v, color: i % 3 ? color : 0xfff0c8, life: 0.18 + Math.random() * 0.3, size: 0.028 + Math.random() * 0.03, drag: 5, gravity: 9, stretch: 1.6 });
    }
  }

  #onSkillReleased({ character, skill }) {
    if (!skill.radius) return;
    const p = this.#p.copy(character.position);
    p.y += 0.08;
    this.#ring(p, 0xfff0c8, { flat: true, size: skill.radius * 1.15, life: 0.35 });
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 8;
      this.#v.set(Math.sin(a) * speed, 1 + Math.random() * 5, Math.cos(a) * speed);
      this.particles.spawn({ position: p, velocity: this.#v, color: i % 4 ? character.config.appearance.glow : character.config.appearance.light, life: 0.4 + Math.random() * 0.25, size: 0.16, drag: 4, stretch: 0.4 });
    }
  }

  /** 打擊落下：雷柱自天而降，岩石自地噴起 */
  #onStrike({ owner, position, radius, def }) {
    const { glow, light } = owner.config.appearance;
    const p = this.#p.set(position.x, 0.1, position.z);
    this.#ring(p, light, { flat: true, size: radius * 1.1, life: 0.28 });
    const falling = owner.config.element === 'thunder' || !!def.fx?.falling;
    if (falling) {
      for (let k = 0; k < 10; k++) {
        p.set(position.x + (Math.random() - 0.5) * 0.35, 1 + k * 0.75, position.z + (Math.random() - 0.5) * 0.35);
        this.particles.spawn({ position: p, velocity: this.#v.set((Math.random() - 0.5) * 5, -11, (Math.random() - 0.5) * 5), color: k % 2 ? glow : light, life: 0.2, size: 0.16, drag: 8, stretch: 0.9 });
      }
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * radius * 0.8;
      p.set(position.x + Math.sin(a) * r, 0.1, position.z + Math.cos(a) * r);
      this.#v.set(Math.sin(a) * 3, 3 + Math.random() * 7, Math.cos(a) * 3);
      this.particles.spawn({ position: p, velocity: this.#v, color: i % 3 ? glow : light, life: 0.35 + Math.random() * 0.25, size: falling ? 0.06 : 0.2, gravity: 14, drag: 1.5, stretch: falling ? 1 : 0.1 });
    }
  }

  /** 瞬移：原地與落點各留下一陣風，中間拉出殘跡 */
  #onBlinked({ character, from }) {
    const { glow, light } = character.config.appearance;
    const { position: to } = character;
    this.#ring(this.#p.set(from.x, 1, from.z), glow, { size: 1.3, life: 0.3 });
    this.#ring(this.#p.set(to.x, 1, to.z), light, { size: 1.3, life: 0.3 });
    for (let i = 0; i < 46; i++) {
      const t = i / 45;
      this.#p.set(from.x + (to.x - from.x) * t, 0.3 + Math.random() * 1.3, from.z + (to.z - from.z) * t);
      this.#v.set((to.x - from.x) * 0.8, 0.4, (to.z - from.z) * 0.8);
      this.particles.spawn({ position: this.#p, velocity: this.#v, color: i % 3 ? glow : light, life: 0.25 + t * 0.15, size: 0.13, drag: 3, stretch: 0.7 });
    }
  }

  /** 蓄滿提示：武器前閃光 */
  #onCharged(character) {
    const p = this.#p.copy(character.position).setY(1.2);
    this.#ring(p, 0xffffff, { size: 0.9, life: 0.25 });
    this.particles.spawn({ position: p, velocity: this.#v.set(0, 0, 0), color: 0xffffff, life: 0.12, size: 0.9 });
  }

  /** 屬性爆發：自身噴發屬性色粒子 */
  #onBurst(character) {
    const { glow, light } = character.config.appearance;
    const p = this.#p.copy(character.position).setY(0.9);
    this.#ring(p, glow, { size: 1.8, life: 0.4 });
    for (let i = 0; i < 40; i++) {
      this.#v.set((Math.random() - 0.5) * 11, Math.random() * 7, (Math.random() - 0.5) * 11);
      this.particles.spawn({ position: p, velocity: this.#v, color: i % 3 ? glow : light, life: 0.5, size: 0.13, drag: 3, stretch: 0.6 });
    }
  }

  #onStaggered(target) {
    const p = this.#p.copy(target.position);
    p.y += 1.2;
    this.#ring(p, 0xffd36b, { size: 1.9, life: 0.45 });
    for (let i = 0; i < 24; i++) {
      this.#v.set((Math.random() - 0.5) * 9, Math.random() * 6, (Math.random() - 0.5) * 9);
      this.particles.spawn({ position: p, velocity: this.#v, color: 0xffd36b, life: 0.55, size: 0.07, gravity: 8, stretch: 0.8 });
    }
  }

  #onEvaded(target) {
    const p = this.#p.copy(target.position).setY(0.06);
    this.#ring(p, 0x9fe4ff, { flat: true, size: 1.7, life: 0.4 });
    for (let i = 0; i < 12; i++) {
      this.#v.set((Math.random() - 0.5) * 3, 1 + Math.random() * 3, (Math.random() - 0.5) * 3);
      this.particles.spawn({ position: p, velocity: this.#v, color: 0xa8e8ff, life: 0.45, size: 0.06, stretch: 0.6 });
    }
  }

  #dust(position, count, speed) {
    const p = this.#p.copy(position);
    p.y += 0.12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random();
      this.#v.set(Math.sin(a) * speed, 0.35 + Math.random() * 0.4, Math.cos(a) * speed);
      this.particles.spawn({ position: p, velocity: this.#v, color: 0xf3e2d2, life: 0.4 + Math.random() * 0.2, size: 0.34, drag: 4, soft: 1 });
    }
  }

  update(dt, camera) {
    this.skills.update(dt);
    this.exclusive.update(dt);
    this.fire.update(dt);
    this.nature.update(dt);
    this.particles.update(dt);
    this.slashes.forEach((s, i) => s.update(dt, this.views[i]));
    for (const ring of this.rings) {
      const d = ring.userData;
      if (d.life <= 0) {
        ring.visible = false;
        continue;
      }
      d.life -= dt;
      const t = 1 - Math.max(0, d.life) / d.max;
      ring.visible = true;
      ring.scale.setScalar(d.size * (0.25 + 0.75 * (1 - (1 - t) ** 3)));
      ring.material.opacity = (1 - t) * 0.9;
      if (!d.flat) ring.quaternion.copy(camera.quaternion);
    }
  }

  dispose() {
    this.skills.dispose();
    this.exclusive.dispose();
    this.fire.dispose();
    this.nature.dispose();
    this.particles.dispose();
    this.slashes.forEach((s) => s.dispose());
    for (const ring of this.rings) {
      ring.removeFromParent();
      ring.geometry.dispose();
      ring.material.dispose();
    }
  }
}
