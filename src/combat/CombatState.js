export const COMBAT_STATE = Object.freeze({
  IDLE: 'Idle',
  MOVING: 'Moving',
  DODGING: 'Dodging',
  ATTACKING: 'Attacking',
  CASTING: 'Casting',
  GUARDING: 'Guarding',
  HIT: 'Hit',
  STUNNED: 'Stunned',
  DEFEATED: 'Defeated',
});

const C = COMBAT_STATE;
const INTERRUPTS = [C.HIT, C.STUNNED, C.DEFEATED];

const TRANSITIONS = Object.freeze({
  [C.IDLE]: [C.GUARDING, C.MOVING, C.DODGING, C.ATTACKING, C.CASTING, ...INTERRUPTS],
  [C.MOVING]: [C.IDLE, C.GUARDING, C.DODGING, C.ATTACKING, C.CASTING, ...INTERRUPTS],
  [C.GUARDING]: [C.IDLE, C.MOVING, C.DODGING, C.ATTACKING, C.CASTING, ...INTERRUPTS],
  [C.DODGING]: [C.IDLE, C.MOVING, ...INTERRUPTS],
  [C.ATTACKING]: [C.IDLE, C.MOVING, C.DODGING, C.ATTACKING, C.CASTING, C.GUARDING, ...INTERRUPTS], // 後搖可接下一段、閃避或技能
  [C.CASTING]: [C.IDLE, C.MOVING, C.DODGING, ...INTERRUPTS],
  [C.HIT]: [C.IDLE, C.MOVING, C.DODGING, // 閃避僅限「脫身」，條件見 Character.canEscape
    ...INTERRUPTS],
  [C.STUNNED]: [C.IDLE, C.HIT, C.DEFEATED],
  [C.DEFEATED]: [], // 終止狀態，只能由 reset() 離開
});

/** 同一時間只會有一個狀態，且只能依照轉換表移動。 */
export class CombatStateMachine {
  constructor() {
    this.reset();
  }

  reset() {
    this.current = C.IDLE;
    /** 進入目前狀態後經過的時間 */
    this.time = 0;
    /** 每次進入狀態遞增，讓動畫能辨識「同一狀態重新觸發」 */
    this.entry = 0;
  }

  is(...states) {
    return states.includes(this.current);
  }

  can(next) {
    return TRANSITIONS[this.current].includes(next);
  }

  change(next) {
    if (!this.can(next)) return false;
    this.current = next;
    this.time = 0;
    this.entry += 1;
    return true;
  }

  tick(dt) {
    this.time += dt;
  }
}
