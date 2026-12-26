import { horizontalDistance, yawOf } from '../core/math.js';
import * as exact from '../core/exactMath.js';

const HOLD = 0.2; // 左鍵按住超過這個時間就視為重攻擊；較短的點按仍是普攻
const BUFFER = 0.18; // 指令預輸入時間：在後搖末段按下攻擊也會被接受

/** 將輸入轉成角色指令。鎖定時以目標方向為前方，否則以鏡頭為前方。 */
export class PlayerController {
  #buffer = { attack: 0, dodge: 0, skill1: 0, skill2: 0, ultimate: 0 };
  /** 左鍵已按住的時間；本次按住已出過重攻擊時為 null，放開後重新計算 */
  #holdTime = 0;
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
    const sin = exact.sin(this.#forwardYaw);
    const cos = exact.cos(this.#forwardYaw);
    const { command } = character;
    // forward=(sin,cos)，right=(-cos,sin)
    command.moveX = sin * axis.y - cos * axis.x;
    command.moveZ = cos * axis.y + sin * axis.x;
    command.faceYaw = target ? this.#forwardYaw : null;
    for (const action of Object.keys(this.#buffer)) this.#applyBuffered(action, dt);
    this.#updateHold(dt);
  }

  /** 點按左鍵立刻普攻；按住則把起手改成蓄力重攻擊，放開時出手 */
  #updateHold(dt) {
    const { command } = this.character;
    const held = this.input.isHeld('attack');
    if (!held) this.#holdTime = 0;
    else if (this.#holdTime !== null) this.#holdTime += dt;
    command.heavyHold = held;
    command.heavy = held && this.#holdTime !== null && this.#holdTime >= HOLD;
    if (!command.heavy) return;
    command.attack = false;
    if (this.character.canCharge) this.#holdTime = null; // 本步就會起手，一次長按只出一次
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
    if (action === 'attack') return character.canAttack;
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
