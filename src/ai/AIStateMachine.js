export const AI_STATE = Object.freeze({
  IDLE: 'Idle',
  APPROACH: 'Approach',
  MAINTAIN: 'MaintainDistance',
  ATTACK: 'Attack',
  RETREAT: 'Retreat',
  DODGE: 'Dodge',
  GUARD: 'Guard',
  HEAVY: 'Heavy',
  SKILL: 'Skill',
  HIT: 'Hit',
  STUNNED: 'Stunned',
  DEFEATED: 'Defeated',
});

/** 通用狀態機：每個狀態提供 enter / update，update 回傳下一個狀態或 undefined。 */
export class AIStateMachine {
  constructor(states, initial) {
    this.states = states;
    this.current = initial;
    this.time = 0;
    states[initial].enter?.();
  }

  change(next) {
    if (next === this.current) return;
    this.current = next;
    this.time = 0;
    this.states[next].enter?.();
  }

  update(dt) {
    this.time += dt;
    const next = this.states[this.current].update?.(dt);
    if (next) this.change(next);
  }
}
