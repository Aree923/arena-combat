import * as THREE from 'three';
import { BLADES, SOLE, closestPoints, createBodyVolumes, updateBodyVolumes } from '../models/bodyVolumes.js';

/** 避免穿模的設定，單位公尺。只調整畫面姿勢，不影響命中判定。 */
export const CLEARANCE = Object.freeze({
  limb: 0.012, // 手臂與自己身體可接受的接觸深度
  cloth: 0.03, // 衣襬的厚度
  fighters: 0.01, // 兩名角色可接受的接觸深度
  maxShift: 0.45, // 為了避開對方，畫面最多偏移多少
  shiftSpeed: 9, // 推開的速度上限（公尺／秒），避免瞬間跳開
  blade: 0.012, // 武器與自己身體的間隙
});

const LIMBS = ['L', 'R'].map((s) => ({ side: s, sign: s === 'L' ? 1 : -1, parts: [`fore${s}`, `hand${s}`] }));
const TORSO = ['chest', 'pelvis', 'head', 'thighL', 'thighR'];
const LEGS = ['thighL', 'thighR', 'shinL', 'shinR'];
const OWN = [...TORSO, 'shinL', 'shinR'];
const TAILS = ['L', 'R'].map((s) => [`tail${s}`, `tail${s}2`, `tail${s}3`]);
const [HEEL, TOE] = SOLE.map((p) => new THREE.Vector3(...p));
const TAIL_TIP = new THREE.Vector3(0, -0.16, -0.035);
const ROUNDS = 3;
const CLOTH_ROUNDS = 5;
const REACH = 3.2; // 超過這個距離，任何姿勢都碰不到對方

const [a, b, normal, pivot, end, side, u, v] = Array.from({ length: 8 }, () => new THREE.Vector3());
const turn = new THREE.Quaternion();
const parent = new THREE.Quaternion();
const footTurn = new THREE.Quaternion();

/** 讓骨骼繞自己的關節旋轉，使世界座標 from 移到 to 的方向 */
function swing(bone, from, to) {
  bone.getWorldPosition(pivot);
  u.subVectors(from, pivot);
  v.subVectors(to, pivot);
  if (u.lengthSq() < 1e-6 || v.lengthSq() < 1e-6) return;
  rotate(bone, turn.setFromUnitVectors(u.normalize(), v.normalize()));
}

/** 套用世界座標的旋轉 */
function rotate(bone, rotation) {
  bone.parent.getWorldQuaternion(parent);
  // 世界旋轉換算成局部：P⁻¹ · R · P · 原本的局部旋轉
  bone.quaternion.premultiply(parent).premultiply(rotation).premultiply(parent.invert());
  bone.updateMatrixWorld(true);
}

/** 一名角色的防穿模處理，在動畫與布料飄動之後執行 */
export class BodyClearance {
  constructor(model, weapon) {
    this.model = model;
    this.blades = BLADES[weapon].map(([hand, from, to]) => ({ hand: model.bones[`hand${hand}`], from: new THREE.Vector3(...from), to: new THREE.Vector3(...to) }));
    this.volumes = createBodyVolumes(model.bones);
    this.byName = Object.fromEntries(this.volumes.map((x) => [x.name, x]));
    this.own = OWN.map((name) => this.byName[name]);
    // 每條飄動骨鏈：要避開的部位、作為左右軸的骨骼、讓開的方向（1 往後、-1 往前）
    const pick = (names) => names.map((name) => this.byName[name]);
    this.cloth = [
      ...TAILS.map((names, i) => ({ names, tip: model.hemTip ?? TAIL_TIP, pad: model.hemPad ?? CLEARANCE.cloth, corner: model.hemSpread && (model.hemTip ?? TAIL_TIP).clone().setX(model.hemSpread * (i ? -1 : 1)), avoid: pick(LEGS), pivot: 'hips', sign: 1 })),
      ...model.flow.filter((f) => f.avoid).map(({ bones: names, avoid }) => ({
        names, pad: CLEARANCE.cloth, avoid: pick(avoid === 'front' ? ['chest', 'pelvis'] : ['chest', 'pelvis', ...LEGS]), pivot: 'chest', sign: avoid === 'front' ? -1 : 1,
        tip: model.bones[names.at(-1)].position.clone(), // 末節沒有子骨骼，沿用上一節的長度
      })),
    ];
  }

  /** @param {boolean} standing 倒地時不處理雙腳 */
  update(standing = true) {
    this.model.group.updateMatrixWorld(true);
    if (standing) this.#plantFeet();
    updateBodyVolumes(this.volumes);
    this.#clearArms();
    this.#clearBlades();
    this.#clearCloth();
    updateBodyVolumes(this.volumes);
  }

  /** 腳低於地面時，先把腳掌轉平，再彎膝把腳踝抬起來；骨盆與腳的落點不變 */
  #plantFeet() {
    const { bones } = this.model;
    for (const s of ['L', 'R']) {
      const [thigh, shin, foot] = [bones[`thigh${s}`], bones[`shin${s}`], bones[`foot${s}`]];
      const heel = a.copy(HEEL).applyMatrix4(foot.matrixWorld);
      const toe = b.copy(TOE).applyMatrix4(foot.matrixWorld);
      if (Math.min(heel.y, toe.y) >= 0) continue;
      const [low, high] = toe.y < heel.y ? [toe, heel] : [heel, toe];
      // 轉平：把較低的一端抬到地面，最多抬到與另一端同高
      swing(foot, low, end.copy(low).setY(Math.min(0, high.y)));
      const depth = -Math.min(u.copy(HEEL).applyMatrix4(foot.matrixWorld).y, v.copy(TOE).applyMatrix4(foot.matrixWorld).y);
      if (depth <= 1e-4) continue;
      foot.getWorldQuaternion(footTurn);
      // 兩節骨的反向運動學：膝蓋留在原本彎曲的平面上
      const hip = thigh.getWorldPosition(new THREE.Vector3());
      const knee = shin.getWorldPosition(new THREE.Vector3());
      const ankle = foot.getWorldPosition(new THREE.Vector3());
      const [upper, lower] = [hip.distanceTo(knee), knee.distanceTo(ankle)];
      const goal = ankle.clone().setY(ankle.y + depth);
      const reach = Math.min(goal.distanceTo(hip), (upper + lower) * 0.999);
      const line = goal.clone().sub(hip).normalize();
      const bend = knee.clone().sub(hip);
      bend.addScaledVector(line, -bend.dot(line));
      if (bend.lengthSq() < 1e-6) bend.setFromMatrixColumn(bones.hips.matrixWorld, 2).addScaledVector(line, -bend.dot(line));
      const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
      const out = Math.sqrt(Math.max(0, upper * upper - along * along));
      swing(thigh, knee, hip.clone().addScaledVector(line, along).addScaledVector(bend.normalize(), out));
      swing(shin, foot.getWorldPosition(new THREE.Vector3()), goal);
      // 腳掌維持原本的世界方向
      foot.quaternion.copy(foot.parent.getWorldQuaternion(parent).invert().multiply(footTurn));
      foot.updateMatrixWorld(true);
    }
  }

  /** 前臂與手碰到軀幹、頭或大腿時，由肩膀把整隻手臂往外帶 */
  #clearArms() {
    const { bones, group } = this.model;
    side.setFromMatrixColumn(group.matrixWorld, 0).normalize();
    for (const { side: s, sign, parts } of LIMBS) for (let round = 0; round < ROUNDS; round++) {
      let worst = CLEARANCE.limb;
      let found = false;
      for (const part of parts) for (const name of TORSO) {
        const limb = this.byName[part];
        const body = this.byName[name];
        const distance = closestPoints(limb.p, limb.q, body.p, body.q, u, v);
        const depth = limb.radius + body.radius - distance;
        if (depth <= worst) continue;
        worst = depth;
        found = true;
        a.copy(u);
        normal.subVectors(u, v);
      }
      if (!found) break;
      // 軸線幾乎相交時方向不可靠，改往該側外面推
      if (normal.lengthSq() < 4e-4) normal.addScaledVector(side, sign * 0.05);
      swing(bones[`arm${s}`], a, b.copy(a).addScaledVector(normal.normalize(), worst - CLEARANCE.limb * 0.5));
      updateBodyVolumes(this.volumes);
    }
  }

  /** 沒有出招時，武器也要避開對手；出招中的刀刃本來就該穿過目標 */
  keepBladesOff(other) {
    this.#clearBlades(other.volumes);
    updateBodyVolumes(this.volumes);
  }

  /** 武器會劃過指定的身體部位時，轉動手腕讓開；預設為自己的頭、軀幹與腿 */
  #clearBlades(volumes = this.own) {
    for (const { hand, from, to } of this.blades) for (let round = 0; round < ROUNDS; round++) {
      pivot.copy(from).applyMatrix4(hand.matrixWorld);
      end.copy(to).applyMatrix4(hand.matrixWorld);
      let worst = 0.001;
      let found = false;
      for (const body of volumes) {
        const depth = body.radius + CLEARANCE.blade - closestPoints(pivot, end, body.p, body.q, u, v);
        if (depth <= worst) continue;
        worst = depth;
        found = true;
        a.copy(u);
        normal.subVectors(u, v);
      }
      if (!found) break;
      swing(hand, a, b.copy(a).addScaledVector(normal.normalize(), worst));
    }
  }

  /** 衣襬、披帶與長髮由根部到末端逐節避開身體，一律往指定的方向讓開，不會被腿帶到前面 */
  #clearCloth() {
    const { bones } = this.model;
    for (const { names, tip, pad, corner, avoid, pivot: anchor, sign } of this.cloth) names.forEach((name, link) => {
      side.setFromMatrixColumn(bones[anchor].matrixWorld, 0).normalize(); // 側移時骨盆會轉向，必須用骨骼自己的方向
      const bone = bones[name];
      for (let round = 0; round < CLOTH_ROUNDS; round++) {
        bone.getWorldPosition(pivot);
        a.copy(pivot);
        if (link < names.length - 1) bones[names[link + 1]].getWorldPosition(end);
        else end.copy(tip).applyMatrix4(bone.matrixWorld);
        let angle = 0;
        const measure = () => { for (const w of avoid) {
          const depth = w.radius + pad - closestPoints(a, end, w.p, w.q, u, v);
          if (depth > 0.002) angle = Math.max(angle, depth / Math.max(0.07, u.distanceTo(pivot)));
        } };
        measure();
        if (corner && link === names.length - 1) { end.copy(corner).applyMatrix4(bone.matrixWorld); measure(); } // 寬裙片：外側下角也要避開
        if (angle === 0) break;
        rotate(bone, turn.setFromAxisAngle(side, Math.min(0.5, angle) * sign));
      }
    });
  }
}

/**
 * 兩名角色的畫面分離：依目前姿勢的身體體積，把兩個模型沿水平方向稍微推開。
 * 模擬位置不變，因此不影響距離、命中與鏡頭。
 */
export class FighterSpacing {
  #shift = 0;
  #axis = new THREE.Vector3(1, 0, 0);

  constructor(first, second) {
    this.pair = [first, second];
  }

  /** 目前畫面上兩人被推開的距離 */
  get shift() { return this.#shift; }

  update(dt) {
    const [one, two] = this.pair;
    this.#axis.set(two.position.x - one.position.x, 0, two.position.z - one.position.z);
    const near = this.#axis.length() < REACH;
    if (this.#axis.lengthSq() < 1e-6) this.#axis.set(1, 0, 0);
    this.#axis.normalize();
    // 先套用上一幀的距離並慢慢收回，再補足目前姿勢還差的部分
    const before = this.#shift;
    this.#shift = 0;
    this.#place(one, two, before * Math.exp(-7 * dt));
    for (let round = 0; near && round < ROUNDS; round++) {
      const depth = this.#depth(one, two);
      if (depth <= CLEARANCE.fighters) break;
      // 沿兩人連線推開；接觸面傾斜時需要推得更遠
      const facing = Math.max(0.45, Math.abs(normal.normalize().dot(this.#axis)));
      const limit = Math.min(CLEARANCE.maxShift, before + CLEARANCE.shiftSpeed * dt);
      const goal = Math.min(limit, this.#shift + depth / facing);
      if (goal <= this.#shift) break;
      this.#place(one, two, goal - this.#shift);
    }
    if (!near) return;
    if (!one.character.attack) one.clearance.keepBladesOff(two.clearance);
    if (!two.character.attack) two.clearance.keepBladesOff(one.clearance);
  }

  #depth(one, two) {
    let depth = 0;
    for (const p of one.clearance.volumes) for (const q of two.clearance.volumes) {
      const d = p.radius + q.radius - closestPoints(p.p, p.q, q.p, q.q, u, v);
      if (d > depth) { depth = d; normal.subVectors(v, u); }
    }
    return depth;
  }

  /** 在目前位置上再把兩人推開 amount；每幀開始時 CharacterView 會把模型放回模擬位置 */
  #place(one, two, amount) {
    this.#shift += amount;
    if (amount < 1e-5) return;
    for (const [view, sign] of [[one, -0.5], [two, 0.5]]) {
      view.model.group.position.addScaledVector(this.#axis, amount * sign);
      view.model.group.updateMatrixWorld(true);
      updateBodyVolumes(view.clearance.volumes);
    }
  }
}
