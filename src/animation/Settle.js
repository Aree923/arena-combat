import * as THREE from 'three';

/**
 * 動作切換的銜接：新動作從第一格就完整播放，舊姿勢與它的差距則在很短的時間內平順地收掉。
 * 直接把兩個動作按比例混在一起時，第一格就會跳掉四成，劍的方向差很多時看起來像突然跑掉。
 */
export class Settle {
  #bones;
  #left = 0;
  #total = 1;
  #q = new THREE.Quaternion();
  #v = new THREE.Vector3();

  constructor(bones) {
    this.#bones = bones.map((bone) => ({ bone, shown: bone.quaternion.clone(), at: bone.position.clone(), size: bone.scale.x, turn: new THREE.Quaternion(), shift: new THREE.Vector3(), grow: 0 }));
  }

  /** 在動畫寫入骨骼之後呼叫。@param {number} restart 大於 0 表示剛換動作，值為收掉差距的秒數 */
  update(dt, restart) {
    if (restart > 0) {
      for (const b of this.#bones) {
        b.turn.copy(b.shown).multiply(this.#q.copy(b.bone.quaternion).invert());
        if (b.turn.w < 0) b.turn.set(-b.turn.x, -b.turn.y, -b.turn.z, -b.turn.w);
        b.shift.subVectors(b.at, b.bone.position);
        b.grow = b.size - b.bone.scale.x; // 只有搭在弦上的箭會縮放
      }
      this.#left = this.#total = restart;
    }
    this.#left = Math.max(0, this.#left - dt);
    const u = this.#left / this.#total;
    const keep = u * u * u * (u * (u * 6 - 15) + 10); // 頭尾速度都是 0
    for (const b of this.#bones) {
      if (keep > 0) {
        b.bone.quaternion.premultiply(this.#q.identity().slerp(b.turn, keep));
        b.bone.position.add(this.#v.copy(b.shift).multiplyScalar(keep));
        if (b.grow) b.bone.scale.addScalar(b.grow * keep);
      }
      b.shown.copy(b.bone.quaternion);
      b.at.copy(b.bone.position);
      b.size = b.bone.scale.x;
    }
  }
}
