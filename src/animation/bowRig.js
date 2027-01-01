import * as THREE from 'three';
import { BRACE, GRIP, LIMB, REST, TILT, TIP, fromBow } from './bowBones.js';
import { bakeReach, shouldersOf, solve } from './reachRig.js';

/**
 * 拿弓的姿勢：寫明握把在哪裡、箭指向哪裡、弦拉開多少，再換算成雙手的位置。
 * grip：握把的位置；aim：箭的方向；up：弓的上端朝哪裡（都以角色腳底為原點，+Z 往前）
 * pull：弦拉開多少公尺。有寫時右手扣在弦上；沒寫時右手用 hand/blade/elbow 自由擺放（見 reachRig.js）
 * fingers：右手扣弦時指尖的方向，預設順著箭
 * hold：弦跟著右手的程度（放箭的瞬間歸零）；arrow：搭在弦上的箭，0 看不見、1 完整
 */
const vec = (a) => new THREE.Vector3(...a);
const untilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -TILT);
const tilt = untilt.clone().invert();
const HOOK = new THREE.Vector3(0.012, -0.068, 0.008); // 扣弦的手指，右手骨座標
const ONE = new THREE.Vector3(1, 1, 1);

/** 手骨的方向：-Y 朝 down，+Z 盡量朝 z */
function facing(down, z) {
  const y = vec(down).normalize().negate();
  const k = vec(z).addScaledVector(y, -y.dot(vec(z))).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, k), y, k));
}

export function bowPose(base, { grip, aim, up, pull, fingers = aim, thumb = up, ...rest }) {
  const p = { ...base, ...rest };
  if (rest.hand && !grip) delete p.palm;
  if (!grip) return p;
  const { L, R } = shouldersOf(p);
  const bow = facing(aim, up);
  const hand = bow.clone().multiply(untilt);
  Object.assign(p, { handL: vec(grip).sub(vec(GRIP).applyQuaternion(hand)).sub(L).toArray(), palmL: hand.toArray(), bladeL: up, edgeL: [0, 1, 0] });
  if (pull === undefined) {
    delete p.palm;
    return p;
  }
  const palm = facing(fingers, thumb);
  const nock = new THREE.Vector3(0, BRACE + pull, 0).applyQuaternion(bow).add(vec(grip));
  return Object.assign(p, { hand: nock.sub(HOOK.clone().applyQuaternion(palm)).sub(R).toArray(), palm: palm.toArray(), blade: thumb, edge: [0, 1, 0], hold: [1] });
}

const unit = (v) => v.normalize();
const LENGTH = Math.hypot(TIP[1], TIP[0] - BRACE); // 半條弦的長度
/** 弦拉到 (y, z) 時弓臂彎多少，弓梢到弦中點的距離才等於半條弦 */
function flex(y, z, s) {
  const [a, b] = [TIP[0] - LIMB[0], TIP[1] - LIMB[1]];
  const gap = (t) => Math.hypot(LIMB[0] + a * Math.cos(t) + b * Math.sin(t) - y, (LIMB[1] + b * Math.cos(t) - a * Math.sin(t)) * s - z) - LENGTH;
  let [lo, hi] = [0, 0.6];
  if (gap(0) <= 0) return 0;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (gap(mid) > 0) lo = mid; else hi = mid; }
  return lo;
}

/** 弓弦、箭與弓臂在這個姿勢裡的位置（左手骨座標） */
export function stringOf(p) {
  const { left, grip, palm } = solve(p);
  const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.spin[0]);
  const bowHand = spin.clone().multiply(left.palm);
  const still = fromBow(0, BRACE, 0);
  const pulled = HOOK.clone().applyQuaternion(spin.clone().multiply(palm)).add(grip).sub(left.grip).applyQuaternion(bowHand.clone().invert());
  const nock = still.lerp(pulled, p.hold[0]);
  const local = nock.clone().sub(vec(GRIP)).applyQuaternion(untilt); // 弓身座標
  const shaft = new THREE.Quaternion().setFromUnitVectors(unit(new THREE.Vector3(0, -1, 0).applyQuaternion(tilt)), unit(vec(REST).sub(local).applyQuaternion(tilt)));
  const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(tilt);
  const bend = (s) => new THREE.Quaternion().setFromAxisAngle(axis, -s * flex(local.y, local.z, s));
  return { nock, shaft, limbU: bend(1), limbD: bend(-1), arrow: Math.max(0.001, Math.min(1, p.arrow[0])), draw: local.y - BRACE };
}

/** 取樣函式 → AnimationClip，多了弦、箭與弓臂的軌道 */
export function bakeBow(name, duration, sample) {
  const clip = bakeReach(name, duration, sample);
  const { times } = clip.tracks[0];
  const out = { nock: [], size: [], shaft: [], limbU: [], limbD: [] };
  for (const t of times) {
    const s = stringOf(sample(t));
    out.nock.push(...s.nock.toArray());
    out.size.push(...ONE.clone().multiplyScalar(s.arrow).toArray());
    for (const k of ['shaft', 'limbU', 'limbD']) out[k].push(...s[k].toArray());
  }
  clip.tracks.push(
    new THREE.VectorKeyframeTrack('nock.position', times, out.nock), new THREE.VectorKeyframeTrack('shaft.scale', times, out.size),
    ...['shaft', 'limbU', 'limbD'].map((k) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, times, out[k])),
  );
  return clip;
}
