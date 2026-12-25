import { horizontalDistance, yawOf } from '../core/math.js';

const BUFFER = 0.18; // 指令預輸入時間：在後搖末段按下攻擊也會被接受

/** 將輸入轉成角色指令。鎖定時以目標方向為前方，否則以鏡頭為前方。 */
export class PlayerController {
  #buffer = { attack: 0, heavy: 0, dodge: 0, skill1: 0, ultimate: 0 };
  #forwardYaw = 0;

  /**
   * @param {object} deps
   * @param {import('../entities/Character.js').Character} deps.character
   * @param {{axis:()=>{x:number,y:number}, consume:(action:string)=>boolean, isHeld:(action:string)=>boolean}} deps.input
   * @param {import('../combat/LockOnSystem.js').LockOnSystem} deps.lockOn
   * @param {() => number} deps.getCameraYaw
   */
  constructor({ character, input, lockOn, getCameraYaw }) {
    this.character = character;
    this.input = input;
    this.lockOn = lockOn;
    this.getCameraYaw = getCameraYaw;
  }

  update(dt) {
    const { character, input, lockOn } = this;
    if (input.consume('lock')) lockOn.cycle();
    lockOn.update();

    const target = lockOn.target;
    this.#updateForward(target);
    const axis = input.axis(); // x: 右為正, y: 前為正
    const sin = Math.sin(this.#forwardYaw);
    const cos = Math.cos(this.#forwardYaw);
    const { command } = character;
    // forward=(sin,cos)，right=(-cos,sin)
    command.moveX = sin * axis.y - cos * axis.x;
    command.moveZ = cos * axis.y + sin * axis.x;
    command.faceYaw = target ? this.#forwardYaw : null;
    for (const action of Object.keys(this.#buffer)) this.#applyBuffered(action, dt);
    command.heavyHold = input.isHeld('heavy');
    command.guard = input.isHeld('guard');
  }

  #updateForward(target) {
    if (!target) {
      this.#forwardYaw = this.getCameraYaw();
      return;
    }
    const { position } = this.character;
    // 太近時方向不穩定，沿用上一次方向
    if (horizontalDistance(position, target.position) > 0.3) {
      this.#forwardYaw = yawOf(target.position.x - position.x, target.position.z - position.z);
    }
  }

  #isReady(action) {
    const { character } = this;
    if (action === 'attack' || action === 'heavy') return character.canAttack;
    if (action === 'dodge') return character.canDodge;
    return character.canCast(action);
  }

  #applyBuffered(action, dt) {
    const { character } = this;
    if (this.input.consume(action)) this.#buffer[action] = BUFFER;
    character.command[action] = this.#buffer[action] > 0;
    this.#buffer[action] = Math.max(0, this.#buffer[action] - dt);
    const ready = this.#isReady(action);
    if (ready) this.#buffer[action] = 0; // 本步就會被執行，不可重複觸發
  }
}
