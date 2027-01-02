import * as THREE from 'three';
import { COMBAT_STATE } from '../combat/CombatState.js';
import { Afterimages } from './Afterimages.js';
import { ElementEmitter } from './ElementEmitter.js';
import { ImpactMarks } from './ImpactMarks.js';
import { getElementStyle } from './elementStyles.js';
import { ParticlePool } from './ParticleEffects.js';
import { CharacterVFX } from './CharacterVFX.js';
import { FireVFX } from './FireVFX.js';
import { NatureVFX } from './NatureVFX.js';
import { SkillSignature } from './SkillSignature.js';
import { getLook, getReleaseForm } from './skillLooks.js';
import { SkillVFX } from './SkillVFX.js';
import { SlashArc } from './SlashArc.js';

const GHOST_EVERY = 0.62; // 突進時每隔幾公尺留一道殘影
const RUSH_SPEED = 7.5; // 公尺／秒；跑步約 5，突進與閃避才會超過

/** 訂閱戰鬥事件產生特效。所有資源皆為固定容量的池，戰鬥結束時整批釋放。 */
export class VFXManager {
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #last = new Map();
  #owed = 0;
  #run = new Map(); // 每名角色距上一道殘影跑了多遠

  /** @param {import('../entities/CharacterView.js').CharacterView[]} views */
  constructor(scene, events, views, hazards) {
    this.views = views;
    this.particles = new ParticlePool(scene);
    this.emitter = new ElementEmitter(this.particles);
    this.marks = new ImpactMarks(scene);
    this.slashes = views.map((v) => v.model.createSlash?.(scene, v, v.character.config.appearance, (...hit) => this.#onSlam(...hit), ({ position }) => this.#dust(position, 14, 3), { particles: this.particles, emitter: this.emitter, mark: (...m) => this.#mark(...m), scene, hazards }) ?? new SlashArc(scene, v.character.config.appearance.glow, v.character.config.element));
    this.skills = new SkillVFX(scene, views, hazards, this.particles, this.emitter, (zone) => events.emit('zoneShown', { zone }));
    this.signature = new SkillSignature(scene, events, views, this.emitter);
    this.ghosts = new Afterimages(scene, views);
    this.exclusive = new CharacterVFX(scene, events, views, hazards, this.particles);
    this.fire = new FireVFX(scene, views, hazards, this.particles, this.emitter);
    this.nature = new NatureVFX(scene, views, hazards, this.particles, this.emitter);
    this.stages = views.filter((v) => v.model.createStage).map((v) => v.model.createStage(scene, v, hazards, { particles: this.particles, emitter: this.emitter, mark: (...m) => this.#mark(...m), foeOf: (owner) => views.find((w) => w.character !== owner)?.character }));
    events.on('hit', (e) => this.#onHit(e));
    events.on('cloneHit', ({ attacker, target, direction }) => this.#onCloneHit(attacker, target.position, direction, 0.5));
    events.on('cloneHurt', ({ attacker, clone, direction }) => this.#onCloneHit(attacker, clone.position, direction, 0.6));
    events.on('evaded', ({ target }) => this.#onEvaded(target));
    events.on('staggered', ({ target }) => this.#onStaggered(target));
    events.on('skillReleased', (e) => this.#onSkillReleased(e));
    events.on('charged', ({ character }) => this.#onCharged(character));
    events.on('burst', ({ character }) => this.#onBurst(character));
    events.on('strikeLanded', ({ strike }) => this.#onStrike(strike));
    events.on('escaped', ({ character }) => this.#ring(this.#p.copy(character.position).setY(1), 0xffffff, { size: 1.3, life: 0.3 }));
    events.on('blinked', (e) => this.#onBlinked(e));
    events.on('rushed', (e) => { for (const stage of this.stages) if (stage.owner === e.character) stage.onRush?.(e); });
    events.on('shielded', (e) => { for (const stage of this.stages) if (stage.owner === e.target) stage.onShield?.(e); });
    events.on('inkBurst', (e) => { for (const stage of this.stages) if (stage.owner === e.character) stage.onInkBurst?.(e); });
    events.on('cloneBurst', (e) => { for (const stage of this.stages) if (stage.owner === e.owner) stage.onBurst?.(e); });
    events.on('dodged', ({ character }) => this.#dust(character.position, 8, 1.6));
  }

  /** 共用提示圈：不屬於任何元素（蓄滿、閃避成功、失衡、脫身） */
  #ring(position, color, options = {}) {
    this.marks.show(position, { color, ...options });
  }

  #mark(owner, position, options) {
    const { glow, light } = owner.config.appearance;
    this.marks.show(position, { element: owner.config.element, color: glow, light, ...options });
  }

  /** 這一招由專屬的大招場景演出，共用的圖案不再疊上去 */
  #staged(owner, { id }) {
    return this.views.find((v) => v.character === owner)?.model.stageOwns?.has(id);
  }

  #onHit({ attacker, target, direction, attack }) {
    const heavy = attack.reaction === 'knockback';
    const { hold } = getElementStyle(attacker.config.element);
    this.views.find((v) => v.character === target)?.flash();
    const p = this.#p.set(target.position.x - direction.x * 0.3, target.position.y + 1.1, target.position.z - direction.z * 0.3);
    if (this.#staged(attacker, attack)) { this.stages.find((g) => g.owner === attacker)?.onHit?.(attack, p, direction); if (heavy) this.#dust(target.position, 8, 3); return; } // 專屬場景自己演出命中
    const form = attack.slot && getLook(attacker.config.id)[attack.slot][2]; // 技能命中的輪廓由各招自己決定，普通攻擊維持圓形
    const size = (heavy ? 1.55 : 0.95) * (form ? 1.12 : 1);
    this.#mark(attacker, p, { form: form || 'round', size, life: heavy ? hold : hold * 0.75 });
    this.particles.spawn({ position: p, velocity: this.#v.set(0, 0, 0), color: 0xfffbef, life: 0.07, size: heavy ? 1.1 : 0.7 }); // 命中瞬間的白光，所有元素相同
    this.emitter.burst(attacker, p, (heavy ? 30 : 16) * (form ? 0.45 : 1), { direction, power: heavy ? 1.15 : 0.85 });
    if (heavy) this.#dust(target.position, 8, 3);
  }

  /** 分身打中人、或分身被打中：小一號的命中，才不會蓋過本體的攻擊 */
  #onCloneHit(attacker, at, direction, size) {
    const p = this.#p.set(at.x - direction.x * 0.3, at.y + 1.1, at.z - direction.z * 0.3);
    this.#mark(attacker, p, { form: 'round', size, life: 0.16 });
    this.emitter.burst(attacker, p, 5, { direction, power: 0.6 });
  }

  #onSkillReleased({ character, skill }) {
    if (!skill.radius) return;
    const p = this.#p.copy(character.position);
    p.y += 0.08;
    const { hold } = getElementStyle(character.config.element);
    this.#mark(character, p, { flat: true, form: getReleaseForm(getLook(character.config.id)[skill.slot]?.[1]), size: skill.radius * 1.12, life: hold * 1.35 });
    this.emitter.burst(character, p, 20, { power: 1.35, spread: skill.radius * 0.4, scale: 1.2 });
  }

  /** 落點：雷自天劈落，其餘元素自地面衝起 */
  #onStrike({ owner, position, radius, def }) {
    if (this.#staged(owner, def)) return;
    const { light, glow } = owner.config.appearance;
    const { element } = owner.config;
    const { hold } = getElementStyle(element);
    const p = this.#p.set(position.x, 0.1, position.z);
    const slot = def.slot ?? def.base?.slot;
    const form = slot ? getReleaseForm(getLook(owner.config.id)[slot][1]) : 'round';
    this.#mark(owner, p, { flat: true, form, size: radius * 1.12, life: hold * 1.25 });
    if (element === 'thunder') this.emitter.thunderbolt(owner, position);
    else if (def.fx?.falling) {
      for (let k = 0; k < 8; k++) {
        p.set(position.x + (Math.random() - 0.5) * 0.35, 1 + k * 0.8, position.z + (Math.random() - 0.5) * 0.35);
        this.particles.spawn({ position: p, velocity: this.#v.set((Math.random() - 0.5) * 3, -13, (Math.random() - 0.5) * 3), color: k % 2 ? glow : light, life: 0.2, size: 0.14, drag: 6, stretch: 1.1 });
      }
    }
    this.emitter.column(owner, position, radius, 20);
  }

  /** 瞬移：原地與落點各留下元素印記，中間拉出殘跡 */
  #onBlinked({ character, from }) {
    const { position: to } = character;
    this.#mark(character, this.#p.set(from.x, 1, from.z), { size: 1.2, life: 0.3 });
    this.#mark(character, this.#p.set(to.x, 1, to.z), { size: 1.2, life: 0.3 });
    this.emitter.trail(character, from, to, { count: 34, scale: 1.2 });
    this.ghosts.leave(this.views.find((v) => v.character === character), from);
  }

  /** 蓄滿提示：武器前閃光 */
  #onCharged(character) {
    const p = this.#p.copy(character.position).setY(1.2);
    this.#ring(p, 0xffffff, { size: 0.9, life: 0.25 });
    this.particles.spawn({ position: p, velocity: this.#v.set(0, 0, 0), color: 0xffffff, life: 0.12, size: 0.9 });
  }

  /** 屬性爆發：自身噴發元素 */
  #onBurst(character) {
    const p = this.#p.copy(character.position).setY(0.9);
    this.#mark(character, p, { size: 1.8, life: 0.42 });
    this.emitter.burst(character, p, 34, { power: 1.2, scale: 1.1 });
  }

  /** 專屬動作的下劈落地：只有畫面，傷害仍由原本的判定決定 */
  #onSlam({ character, position }, { def }, beat) {
    const reach = (def.range ?? def.radius ?? 2.5) * 0.62;
    const grow = 1 + (beat?.round ?? 0) * 0.4; // 連續重劈時一記比一記重
    const p = this.#p.set(position.x + Math.sin(character.yaw) * reach, 0.08, position.z + Math.cos(character.yaw) * reach);
    this.#mark(character, p, { flat: true, form: 'quake', size: (beat ? 1.8 : 1.5) * grow, life: 0.45 * Math.sqrt(grow), ...(beat && { color: beat.color, light: beat.light }) });
    this.emitter.burst(character, p, 18 * grow, { power: 1.1 * grow, spread: 0.5 });
    this.#dust(p, 14 * grow, 3.4 * grow);
  }

  /** 登場演出的落地或出招：腳下噴出該角色的元素。@param {number} power 約 0.3～1.3 */
  arrive(character, power) {
    const p = this.#p.copy(character.position);
    p.y += 0.08;
    this.#mark(character, p, { flat: true, form: power > 1 ? 'quake' : 'round', size: 0.8 + power * 0.9, life: 0.28 + power * 0.18 });
    this.emitter.burst(character, p, Math.round(6 + power * 14), { power: 0.55 + power * 0.4, spread: 0.25 + power * 0.2 });
    this.#dust(character.position, Math.round(power * 9), 1 + power * 1.4);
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
    this.emitter.dust(position, count, speed, 0.34);
  }

  /** 突進與閃避的速度感：移動夠快時沿路留下元素拖尾，量依距離計算，與 FPS 無關 */
  #updateTrails(camera) {
    for (const view of this.views) {
      const { character, position } = view;
      const last = this.#last.get(view) ?? this.#last.set(view, position.clone()).get(view);
      const moved = Math.hypot(position.x - last.x, position.z - last.z);
      const rushing = character.isAlive && (character.state.is(COMBAT_STATE.DODGING) || character.attack);
      if (rushing && moved > 0 && moved < 3 && Math.hypot(character.velocity.x, character.velocity.z) > RUSH_SPEED) {
        const clear = Boolean(view.model.createSlash); // 專屬動作：閃避與突進的特效不能蓋住身體
        this.#owed += moved * (clear ? 7 : 16);
        const count = Math.floor(this.#owed);
        this.#owed -= count;
        const [bx, bz] = [(last.x - position.x) / moved, (last.z - position.z) / moved];
        if (clear) this.emitter.trail(character, this.#p.set(last.x + bx * 0.9, last.y, last.z + bz * 0.9), this.#v.set(position.x + bx * 0.6, position.y, position.z + bz * 0.6), { count, height: 0.4, scale: 0.8 });
        else this.emitter.trail(character, last, position, { count });
        const run = (this.#run.get(view) ?? GHOST_EVERY) + moved;
        if (run >= GHOST_EVERY) {
          if (!clear) this.ghosts.leave(view);
          else if (camera && -(bx * (position.x - camera.position.x) + bz * (position.z - camera.position.z)) < 0.6 * camera.position.distanceTo(position)) this.ghosts.leave(view, { x: position.x + bx * 1.1, z: position.z + bz * 1.1 }); // 往前閃時，身後就是鏡頭前方，殘影會擋住人
        }
        this.#run.set(view, run % GHOST_EVERY);
      } else if (!rushing) this.#run.delete(view);
      last.copy(position);
    }
  }

  /** @param {THREE.WebGLRenderer} [renderer] 拍攝殘影用；沒有時（測試）不產生殘影 */
  update(dt, camera, renderer) {
    this.skills.update(dt);
    this.signature.update(dt, camera);
    this.exclusive.update(dt);
    this.fire.update(dt);
    this.nature.update(dt);
    this.particles.update(dt);
    this.slashes.forEach((s, i) => s.update(dt, this.views[i], camera));
    for (const s of this.stages) s.update(dt, camera);
    this.#updateTrails(camera);
    this.marks.update(dt, camera);
    this.ghosts.update(dt, camera, renderer);
  }

  dispose() {
    this.skills.dispose();
    this.signature.dispose();
    this.ghosts.dispose();
    this.exclusive.dispose();
    this.fire.dispose();
    this.nature.dispose();
    this.particles.dispose();
    for (const s of [...this.slashes, ...this.stages]) s.dispose();
    this.marks.dispose();
  }
}
