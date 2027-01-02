import { CLONE } from '../config/balanceConfig.js';
import { PHYSICS } from '../config/gameConfig.js';
import { hypot, cos, sin } from '../core/exactMath.js';
import { horizontalDistance, yawOf } from '../core/math.js';
import { EventBus } from '../core/EventBus.js';
import { Character, createCommand } from '../entities/Character.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { clampToArena } from '../physics/CollisionManager.js';
import { isWeighty } from '../characters/passiveKit.js';
import { ATTACK_PHASE } from './AttackAction.js';
import { COMBAT_STATE as C } from './CombatState.js';

const DRAWN = 0.35; // 畫出來、或被調到對手面前之後，多久才開始行動
const BESIDE = 1.1; // 在本體身旁畫出時離多遠
const FRONT = { distance: 1.75, spread: 0.62 }; // 「出現在對手面前」：離對手多遠、彼此隔多少角度
const SPACING = { body: 0.75, clone: 0.85 }; // 被角色推開、分身彼此隔開的距離

/** 角色的技能會畫出分身嗎 */
export const drawsClones = (character) => character.skills.list.some((s) => s.draw);

/**
 * 分身：有自己的血量，自己走位、自己出手，但只會本體的普通攻擊。
 * 沿用 Character 的動作與狀態，所以出招的時間點和本體完全一樣；沒有技能、不會閃避，也不會再畫出分身。
 */
class Clone extends Character {
  constructor({ id, slot, owner, position, yaw }) {
    super({ id, config: owner.config, spawn: { ...position, yaw }, events: new EventBus() }); // 自己的事件不外傳，不會觸發本體的音效與被動
    Object.assign(this, { owner, slot, age: 0, rest: 0, fought: false, fuse: null });
    this.stats = { ...this.stats, maxHp: CLONE.hp, moveSpeed: this.stats.moveSpeed * CLONE.speed, attack: owner.stats.attack };
    this.pace = this.stats.moveSpeed;
    this.hp = CLONE.hp;
    this.drawing = DRAWN;
  }

  appear(position, yaw) {
    Object.assign(this.position, { x: position.x, y: 0, z: position.z });
    clampToArena(this.position);
    Object.assign(this.previousPosition, this.position);
    this.velocity.x = this.velocity.z = 0;
    this.yaw = this.previousYaw = yaw;
    this.attack = null;
    this.comboIndex = 0;
    this.state.change(C.IDLE);
    this.drawing = DRAWN;
    this.rest = 0;
  }
}

/** 分身的判斷：走近、打完整套、退開喘口氣，再上。不用亂數，伺服器與雙方畫面才會算出同樣的動作 */
function think(clone, foe, dt) {
  const { command, weapon } = clone;
  Object.assign(command, createCommand());
  const dx = foe.position.x - clone.position.x;
  const dz = foe.position.z - clone.position.z;
  const gap = hypot(dx, dz) || 1e-3;
  command.faceYaw = yawOf(dx, dz);
  const rallying = clone.owner.attack?.def.slot === 'ultimate'; // 本人放大招時不喘息、快步趕上，整段都看得到分身在打
  clone.stats.moveSpeed = clone.pace * (rallying ? CLONE.rally : 1);
  if (rallying) clone.rest = 0;
  if (clone.drawing > 0) {
    clone.drawing -= dt;
    return;
  }
  if (clone.attack) {
    clone.fought = true;
    command.attack = clone.comboIndex > 0 && gap < weapon.preferredRange * 1.7;
    return;
  }
  if (clone.fought) {
    clone.fought = false;
    clone.rest = rallying ? 0 : CLONE.rest + (clone.slot % 3) * 0.25; // 每個分身的節奏不同，不會同時出手
  }
  const side = clone.slot % 2 ? 1 : -1;
  const move = (ahead, across) => {
    command.moveX = (dx * ahead + dz * across) / gap;
    command.moveZ = (dz * ahead - dx * across) / gap;
  };
  if (clone.rest > 0) {
    clone.rest -= dt;
    move(gap < 2.4 ? -0.35 : gap > 3.4 ? 0.7 : 0, side * 0.45);
  } else if (gap <= weapon.preferredRange * 1.15) command.attack = true;
  else move(1, gap > 3 ? side * 0.35 : 0);
}

/** 場上所有分身：何時畫出、上限、壽命與走位。傷害由 CombatSystem 結算 */
export class CloneSystem {
  #serial = 0;
  #dash = new Map(); // 位移技能是否打中了人

  /** @param {{events:object, characters:object[], hazards:object}} deps hazards.clones 就是這份清單，AI 也從那裡看見分身 */
  constructor({ events, characters, hazards }) {
    this.events = events;
    this.hazards = hazards;
    this.characters = characters;
    /** @type {Clone[]} */
    this.list = hazards.clones;
    this.owners = characters.filter(drawsClones);
    if (this.owners.length === 0) return;
    events.on('hit', ({ attacker, target, attack: def }) => {
      if (!this.owners.includes(attacker)) return;
      if (!def.slot && isWeighty(attacker, def)) this.#drawOnce(attacker, def);
      const dash = this.#dash.get(attacker);
      if (dash && def.id === dash.attack.def.id && target !== attacker) dash.landed = true;
    });
    events.on('attackStarted', ({ character }) => { character.drewClone = false; });
    events.on('strikeLanded', ({ strike }) => strike.clone && this.#burst(strike));
    events.on('released', ({ character, attack, index }) => index === 0 && attack.def.draw && this.#cast(character, attack));
  }

  foeOf(owner) {
    return this.characters.find((c) => c !== owner);
  }

  of(owner) {
    return this.list.filter((c) => c.owner === owner);
  }

  /** 一次出手最多畫一個，多段的最後一擊也一樣 */
  #drawOnce(owner) {
    if (owner.drewClone) return;
    owner.drewClone = true;
    this.drawBeside(owner);
  }

  #cast(owner, attack) {
    const { count = 0, rally, burst, trace, onMiss } = attack.def.draw;
    if (trace) this.draw(owner, owner.position, owner.yaw);
    if (onMiss) this.#dash.set(owner, { attack, landed: false });
    for (let i = 0; i < count; i++) this.draw(owner, owner.position, owner.yaw);
    if (rally) this.rally(owner);
    if (burst) this.of(owner).filter((c) => !c.fuse).forEach((clone, i) => this.#ignite(clone, burst, i));
  }

  drawBeside(owner) {
    const side = (this.#serial % 2 ? 1 : -1) * BESIDE;
    const { x, z } = owner.forward;
    this.draw(owner, { x: owner.position.x + z * side - x * 0.3, z: owner.position.z - x * side - z * 0.3 }, owner.yaw);
  }

  /** 畫出一個分身並累積一點餘墨。已達上限時，最舊的讓位 */
  draw(owner, position, yaw) {
    if (!owner.isAlive) return;
    const mine = this.of(owner);
    if (mine.length >= CLONE.limit) this.#erase(mine.find((c) => !c.fuse) ?? mine[0], 'replaced');
    const used = new Set(this.of(owner).map((c) => c.slot));
    let slot = 0;
    while (used.has(slot)) slot += 1;
    const clone = new Clone({ id: `${owner.id}:${(this.#serial += 1)}`, slot, owner, position, yaw });
    clone.appear(position, yaw);
    this.list.push(clone);
    owner.status.apply('alice_ink', owner);
    this.events.emit('cloneDrawn', { clone });
  }

  /** 場上所有分身都出現在對手面前，排成一道弧 */
  rally(owner) {
    const foe = this.foeOf(owner);
    const mine = this.of(owner).filter((c) => !c.fuse);
    mine.forEach((clone, i) => {
      const angle = foe.yaw + (i - (mine.length - 1) / 2) * FRONT.spread;
      const from = { ...clone.position };
      clone.appear({ x: foe.position.x + sin(angle) * FRONT.distance, z: foe.position.z + cos(angle) * FRONT.distance }, yawOf(-sin(angle), -cos(angle)));
      this.events.emit('cloneMoved', { clone, from });
    });
  }

  /** 點燃：停在原地，時間到就炸開。落點提示與閃避規則和其他定點打擊相同；引信燒完前被打掉就不會爆 */
  #ignite(clone, { skill, fuse, gap }, order) {
    const def = SKILLS[skill];
    const { strikes } = this.hazards;
    this.hazards.spawnStrike(clone.owner, { ...def, strike: { ...def.strike, delay: fuse + gap * order } }, clone.position);
    clone.fuse = strikes.at(-1);
    clone.fuse.clone = clone;
  }

  #burst({ clone, owner, position, radius }) {
    clone.fuse = null;
    this.events.emit('cloneBurst', { clone, owner, position: { ...position }, radius });
    this.#erase(clone, 'burst');
  }

  #erase(clone, reason) {
    const at = this.list.indexOf(clone);
    if (at < 0) return;
    this.list.splice(at, 1);
    if (clone.fuse) this.hazards.strikes = this.hazards.strikes.filter((s) => s !== clone.fuse);
    this.events.emit('cloneErased', { clone, reason });
  }

  /** 位移結束仍沒打中人：在身旁再畫一個。中途被打斷就不畫 */
  #finishDash() {
    for (const [owner, dash] of this.#dash) {
      if (owner.attack !== dash.attack) this.#dash.delete(owner);
      else if (dash.attack.phase === ATTACK_PHASE.RECOVERY) {
        this.#dash.delete(owner);
        if (!dash.landed) this.drawBeside(owner);
      }
    }
  }

  freeze() {
    for (const c of this.list) {
      Object.assign(c.previousPosition, c.position);
      c.previousYaw = c.yaw;
    }
  }

  /** 走位與出手；在本體移動之後、命中結算之前 */
  update(dt) {
    if (this.owners.length === 0) return;
    for (const clone of this.list) {
      const foe = this.foeOf(clone.owner);
      clone.age += dt;
      if (clone.fuse) {
        Object.assign(clone.command, createCommand());
        clone.update(dt);
        Object.assign(clone.push, { x: 0, z: 0 });
        continue;
      }
      if (foe.isAlive) think(clone, foe, dt);
      else Object.assign(clone.command, createCommand());
      clone.update(dt);
      const { position, velocity, push } = clone;
      position.x += (velocity.x + push.x) * dt;
      position.z += (velocity.z + push.z) * dt;
      push.x = push.z = 0;
      velocity.y = 0;
    }
    this.#separate();
  }

  /** 只有分身會讓開，本體不會被分身擋住或推動 */
  #separate() {
    const apart = (clone, other, minimum, share) => {
      const gap = horizontalDistance(clone.position, other.position);
      if (gap >= minimum) return;
      const x = gap > 1e-4 ? (clone.position.x - other.position.x) / gap : sin(clone.slot * 2.4);
      const z = gap > 1e-4 ? (clone.position.z - other.position.z) / gap : cos(clone.slot * 2.4);
      clone.position.x += x * (minimum - gap) * share;
      clone.position.z += z * (minimum - gap) * share;
    };
    for (const clone of this.list) {
      if (clone.fuse) continue;
      for (const other of this.list) if (other !== clone) apart(clone, other, SPACING.clone, 0.3);
      for (const body of this.characters) if (body.isAlive) apart(clone, body, body === clone.owner ? SPACING.body : PHYSICS.fighterSpacing, body === clone.owner ? 0.2 : 1);
      clampToArena(clone.position);
    }
  }

  /** 結算之後：打空血、時間到、或本體倒下就消失 */
  settle() {
    if (this.owners.length === 0) return;
    this.#finishDash();
    for (const clone of [...this.list]) {
      if (clone.fuse && !this.hazards.strikes.includes(clone.fuse)) clone.fuse = null; // 對戰結束時打擊會全部清空
      if (!clone.isAlive) this.#erase(clone, 'broken');
      else if ((clone.age >= CLONE.life && !clone.fuse) || !clone.owner.isAlive) this.#erase(clone, 'faded');
    }
  }
}
