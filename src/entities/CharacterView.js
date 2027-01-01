import * as THREE from 'three';
import { AnimationController } from '../animation/AnimationController.js';
import { BodyClearance } from '../animation/BodyClearance.js';
import { damp, lerp, lerpAngle } from '../core/math.js';
import { createCharacterModel } from '../models/characterModel.js';

/** 以站立姿勢量測身體的最高點；武器不算，否則舉著長柄武器的角色名牌會飄得很高 */
function headTop({ group, weapons }) {
  const held = new Set(Object.values(weapons));
  const box = new THREE.Box3();
  let top = 0;
  const visit = (node) => {
    if (held.has(node)) return;
    if (node.isMesh) {
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      top = Math.max(top, box.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld).max.y);
    }
    node.children.forEach(visit);
  };
  group.updateMatrixWorld(true);
  visit(group);
  return top;
}

const UP = new THREE.Vector3(0, 1, 0);

/** 角色的畫面表現。只讀取 Character，不修改任何戰鬥資料。 */
export class CharacterView {
  #flash = 0;
  #onCue = null;
  #axis = new THREE.Vector3();
  #tilt = new THREE.Quaternion();

  constructor(character, scene) {
    this.character = character;
    this.model = createCharacterModel(character.config.appearance, character.weapon.id);
    this.animation = new AnimationController(this.model, character);
    this.clearance = new BodyClearance(this.model, character.weapon.id);
    /** 頭頂（含髮型與帽子）離腳底的高度，供頭頂名牌與鎖定標記使用 */
    this.height = headTop(this.model);
    /** 內插後的畫面位置，供鏡頭與 UI 使用 */
    this.position = new THREE.Vector3();
    scene.add(this.model.group);
    this.update(0, 1);
  }

  /** 播登場演出。@param {(power:number)=>void} onCue 落地或出招的瞬間 */
  enter(onCue) {
    this.#onCue = onCue;
    this.animation.enter();
    this.update(0, 1);
  }

  flash() {
    this.#flash = 1;
  }

  update(dt, alpha) {
    const { character, model, position } = this;
    const { previousPosition: a, position: b } = character;
    position.set(lerp(a.x, b.x, alpha), lerp(a.y, b.y, alpha), lerp(a.z, b.z, alpha));
    model.group.position.copy(position);
    model.group.rotation.set(0, lerpAngle(character.previousYaw, character.yaw, alpha), 0);
    this.#applyDodgeLean();
    this.#flash *= 1 - damp(24, dt);
    model.setFlash(this.#flash * 0.85);
    this.animation.update(dt);
    const offset = this.animation.entranceOffset;
    if (offset) {
      const cue = this.animation.takeCue();
      if (cue) this.#onCue(cue);
      model.group.position.add(this.#axis.set(...offset).applyAxisAngle(UP, character.yaw)); // 鏡頭看的是站立點，所以不跟著移動
    }
    this.clearance.update(character.isAlive);
  }

  #applyDodgeLean() {
    const lean = this.animation.dodgeLean;
    if (!lean) return;
    const { x, z } = this.character.dodgeDirection;
    this.#tilt.setFromAxisAngle(this.#axis.set(z, 0, -x), lean); // 朝閃避方向傾
    this.model.group.quaternion.premultiply(this.#tilt);
  }

  dispose() {
    this.animation.dispose();
    this.model.dispose();
  }
}
