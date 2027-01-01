import * as THREE from 'three';
import { HIPS_HEIGHT, createSkeleton } from '../models/skeleton.js';

export { HIPS_HEIGHT };

/**
 * 以「落點」設計的姿勢：寫明手在哪裡、劍指向哪裡、腳踩在哪裡，再換算成骨骼角度。
 * 座標以角色腳底為原點，+Z 為前方、+X 為左側，單位公尺（骨架原尺寸）。
 *
 * at/hips/spine/chest：臀部位移與軀幹旋轉（弧度，順序 YXZ）
 * look：[俯仰, 左右]，頭實際看的方向，不受軀幹轉動影響
 * hand/blade/elbow：右手腕相對於右肩的位置、劍尖方向、手肘朝向（手臂全長 ARM，離肩膀越近手肘越彎）
 * edge：前臂與劍接近一直線時，決定手掌轉向的備用方向；其餘時候手掌順著前臂，手腕不會扭轉
 * left：左臂 [往前擺、往外張、前臂往內收、手肘彎曲]（弧度），跟著上身轉。用角度而不是位置，手才會繞著肩膀走弧線
 * grab：0～1，左手握住劍柄的程度（雙手劈砍）
 * gap：左手握在右手後方多遠（公尺），預設 0.105；大劍的握把長，兩手分得比較開
 * elbowL：雙手握同一把劍時，左手肘的朝向（跟著胸口轉），預設往外下方
 * wide：肩寬比標準骨架每側多多少（公尺），和 createSkeleton 的 shoulder 相同
 * span：雙手握長柄武器時，左手握在右手下方多遠（公尺）；沒有時用劍柄的距離
 * pole：雙手握持時左手肘朝向（相對於胸口）；沒有時用預設的方向
 * handL/bladeL/edgeL/elbowL：雙手各拿一把時，左手也用位置與方向指定（意義與右手相同），這時不看 left 與 grab
 * footL/footR：[x, z, 外張角, 腳跟抬起角, 離地高度]
 * spin：整個姿勢繞身體中心轉的角度
 * hold/arrow：弓專用，見 bowRig.js
 */
export const CHANNELS = Object.freeze({ at: 3, hips: 3, spine: 3, chest: 3, look: 2, hand: 3, blade: 3, edge: 3, elbow: 3, left: 4, grab: 1, gap: 1, wide: 1, span: 1, pole: 3, handL: 3, bladeL: 3, edgeL: 3, elbowL: 3, footL: 5, footR: 5, spin: 1, hold: 1, arrow: 1 });
const FPS = 60;
const ANKLE = 0.09;
export const ARM = 0.45;
const FIST = 0.045; // 手腕到拳心，和武器掛在手上的位置相同
const TOE = 0.13; // 腳踝到前腳掌
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

const rest = (() => {
  const { bones } = createSkeleton();
  const bone = (name) => { const v = bones[name].position.clone(); return { length: v.length(), offset: v, tilt: new THREE.Quaternion().setFromUnitVectors(v.clone().normalize(), DOWN) }; };
  return Object.fromEntries(['spine', 'chest', 'neck', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'].map((n) => [n, bone(n)]));
})();

const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const turn = ([x, y, z], into = new THREE.Quaternion()) => into.setFromEuler(euler.set(x, y, z));
const vec = (a) => new THREE.Vector3(...a);
const basis = new THREE.Matrix4();

/** 骨骼沿 -Y 延伸、+X 為彎曲軸時的世界旋轉 */
function along(direction, front) {
  const y = direction.clone().negate();
  const x = new THREE.Vector3().crossVectors(y, front).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
}

/** 兩節骨骼的反向運動。front 為彎曲時中間關節「正面」的方向 */
function limb(root, target, pole, a, b, knee) {
  const to = target.clone().sub(root);
  const reach = Math.min((a.length + b.length) * 0.998, Math.max(Math.abs(a.length - b.length) + 0.03, to.length()));
  to.normalize();
  const side = pole.clone().addScaledVector(to, -pole.dot(to));
  if (side.lengthSq() < 1e-8) side.set(0, 0, knee ? 1 : -1);
  side.normalize();
  const cos = (a.length ** 2 + reach ** 2 - b.length ** 2) / (2 * a.length * reach);
  const joint = root.clone().addScaledVector(to, a.length * cos).addScaledVector(side, a.length * Math.sqrt(Math.max(0, 1 - cos * cos)));
  const end = root.clone().addScaledVector(to, reach);
  const front = knee ? side : side.clone().negate();
  const first = joint.clone().sub(root).normalize();
  const second = end.clone().sub(joint).normalize();
  return { end, second, upper: along(first, front).multiply(a.tilt), lower: along(second, front).multiply(b.tilt) };
}

/** 握劍的手：劍指向 blade，手掌朝前臂的方向張開，手腕只往劍的方向彎，不會側折或扭轉 */
function palmOf(forearm, blade, edge) {
  const z = vec(blade).normalize();
  const y = vec(edge).normalize().multiplyScalar(0.12).sub(forearm);
  y.addScaledVector(z, -y.dot(z)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
}

/** 肩關節相對於胸骨的位置 */
const armRoot = (s, wide) => rest[`arm${s}`].offset.clone().add(new THREE.Vector3((s === 'L' ? 1 : -1) * (wide?.[0] ?? 0), 0, 0));

/** 寬護臂用：手腕扭轉超過 120 度後，分給前臂的部分逐漸收回，到 180 度剛好為 0，正轉與反轉才接得起來，護臂不會突然翻面 */
const shareOf = (twist) => { const angle = 2 * Math.acos(Math.min(1, twist.w)); const limit = (2 * Math.PI) / 3; return angle <= limit ? 0.5 : Math.max(0, Math.PI - angle) / angle; };

/** 握著武器的手臂：由手腕位置與刀尖方向反算三節骨骼 */
function armed(s, chest, chestAt, { hand: to, elbow, blade, edge, palm, wide }, memo) {
  const shoulder = armRoot(s, wide).applyQuaternion(chest).add(chestAt);
  const limbs = limb(shoulder, vec(to).add(shoulder), vec(elbow), rest[`fore${s}`], rest[`hand${s}`], false);
  const hand = palm ? new THREE.Quaternion(...palm).normalize() : palmOf(limbs.second, blade, edge);
  // 手腕的扭轉分一半給前臂，袖口才不會像毛巾一樣擰在一起
  const local = limbs.lower.clone().invert().multiply(hand);
  const twist = new THREE.Quaternion(0, local.y, 0, local.w).normalize();
  if (twist.w < 0) twist.set(0, -twist.y, 0, -twist.w);
  const half = new THREE.Quaternion().slerp(twist, wide ? shareOf(twist) : 0.5);
  if (memo && !wide) { // 接著上一格算：扭轉超過 180 度時，前臂才不會突然翻到另一面（寬護臂由 shareOf 處理）
    let angle = 2 * Math.atan2(twist.y, twist.w);
    angle += Math.round((memo.twist - angle) / (Math.PI * 2)) * Math.PI * 2;
    memo.twist = angle;
    half.setFromAxisAngle(UP, angle / 2);
  }
  const lower = limbs.lower.clone().multiply(half);
  return { upper: limbs.upper, lower, hand, grip: limbs.end, z: new THREE.Vector3(0, 0, 1).applyQuaternion(hand) };
}

/** 兩肩在這個姿勢裡的位置（還沒算 spin），用來把「手在空間裡的位置」換成相對於肩膀 */
export function shouldersOf(p) {
  const hips = turn(p.hips);
  const spine = hips.clone().multiply(turn(p.spine));
  const chest = spine.clone().multiply(turn(p.chest));
  const at = new THREE.Vector3(p.at[0], HIPS_HEIGHT + p.at[1], p.at[2]).add(rest.spine.offset.clone().applyQuaternion(hips)).add(rest.chest.offset.clone().applyQuaternion(spine));
  return Object.fromEntries(['L', 'R'].map((s) => [s, armRoot(s, p.wide).applyQuaternion(chest).add(at)]));
}

/** @returns {{fores:THREE.Vector3[][], waist:object, position:THREE.Vector3, rotation:Record<string, THREE.Quaternion>, grip:THREE.Vector3, blade:THREE.Vector3}} 每根骨骼的局部旋轉，以及握劍的位置與劍的方向。fores：左右前臂的兩端（還沒算 spin）。memo：連續計算同一段動作時共用的紀錄 */
export function solve(p, memo) {
  const spin = new THREE.Quaternion().setFromAxisAngle(UP, p.spin[0]);
  const out = {};
  const hipsAt = new THREE.Vector3(p.at[0], HIPS_HEIGHT + p.at[1], p.at[2]);
  const hips = turn(p.hips);
  const spine = hips.clone().multiply(turn(p.spine));
  const chest = spine.clone().multiply(turn(p.chest));
  const chestAt = hipsAt.clone().add(rest.spine.offset.clone().applyQuaternion(hips)).add(rest.chest.offset.clone().applyQuaternion(spine));
  out.spine = turn(p.spine);
  out.chest = turn(p.chest);

  // 頭：先看向目標，再把轉動分給脖子和頭
  const gaze = turn([p.look[0], p.look[1], 0]);
  const neck = chest.clone().slerp(gaze, 0.45);
  const head = chest.clone().slerp(gaze, 0.92);
  out.neck = chest.clone().invert().multiply(neck);
  out.head = neck.clone().invert().multiply(head);

  // 右臂與劍
  const R = armed('R', chest, chestAt, p, memo);
  const { hand, z } = R;
  out.armR = chest.clone().invert().multiply(R.upper);
  out.foreR = R.upper.clone().invert().multiply(R.lower);
  out.handR = R.lower.clone().invert().multiply(hand);

  const L = p.handL && armed('L', chest, chestAt, { hand: p.handL, elbow: p.elbowL, blade: p.bladeL, edge: p.edgeL, palm: p.palmL, wide: p.wide });
  const [upperL, lowerL, handL] = L ? [L.upper, L.lower, L.hand] : freeArm(p, chest, chestAt, R.grip, z, hand);
  out.armL = chest.clone().invert().multiply(upperL);
  out.foreL = upperL.clone().invert().multiply(lowerL);
  out.handL = lowerL.clone().invert().multiply(handL);

  const wrist = (s, upper, lower) => { const from = armRoot(s, p.wide).applyQuaternion(chest).add(chestAt).add(rest[`fore${s}`].offset.clone().applyQuaternion(upper)); return [from, rest[`hand${s}`].offset.clone().applyQuaternion(lower).add(from)]; };
  const fores = [wrist('L', upperL, lowerL), wrist('R', R.upper, R.lower)];

  legs(p, hips, hipsAt, out);
  out.hips = spin.clone().multiply(hips);
  const held = ({ grip, z: to }) => ({ grip: grip.clone().applyQuaternion(spin), blade: to.clone().applyQuaternion(spin) });
  return { fores, waist: { at: hipsAt.clone(), turn: spine }, position: hipsAt.applyQuaternion(spin), rotation: out, ...held(R), palm: hand, left: L && { ...held(L), palm: L.hand } };
}

/** 左臂：像鐘擺一樣繞肩膀擺動，手肘只會往前彎 */
function freeArm(p, chest, chestAt, grip, z, hand) {
  const [swing, open, inward, bend] = p.left;
  const upperL = chest.clone().multiply(turn([-swing, 0, 0])).multiply(turn([0, 0, open])).multiply(turn([0, -inward, 0]));
  const lowerL = upperL.clone().multiply(turn([-bend, 0, 0]));
  const handL = lowerL.clone().multiply(turn([-0.1, 0, 0.05]));
  if (p.grab[0] > 0.001) {
    const root = armRoot('L', p.wide).applyQuaternion(chest).add(chestAt);
    const pole = vec(p.pole ?? p.elbowL ?? [0.8, -0.5, 0.1]).applyQuaternion(chest);
    const palmAt = (forearm) => {
      const y = new THREE.Vector3().sub(forearm);
      if (p.span) y.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(hand), 0.45); // 前臂幾乎和柄平行時，跟著右手的方向，手掌才不會翻面
      y.addScaledVector(z, -y.dot(z)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    };
    const hilt = grip.clone().addScaledVector(z, -(p.span?.[0] ?? p.gap?.[0] ?? 0.105));
    let G = limb(root, hilt, pole, rest.foreL, rest.handL, false);
    let held = palmAt(G.second);
    if (p.span || p.gap) { // 柄穿過拳心（手腕下方 FIST），不在手腕上：兩手的前臂方向不同，要用拳心對準，左拳才會真的握住
      hilt.add(new THREE.Vector3(0, -FIST, 0).applyQuaternion(hand));
      for (let i = 0; i < (p.span ? 3 : 6); i++) { G = limb(root, new THREE.Vector3(0, FIST, 0).applyQuaternion(held).add(hilt), pole, rest.foreL, rest.handL, false); held = palmAt(G.second); }
    }
    upperL.slerp(G.upper, p.grab[0]);
    lowerL.slerp(G.lower, p.grab[0]);
    handL.slerp(held, p.grab[0]);
  }
  return [upperL, lowerL, handL];
}

/** 由腳的落點反算雙腿。@param hips 臀部的世界旋轉 @param hipsAt 臀部的位置 */
export const solveLegs = (p, hips, hipsAt) => { const out = {}; legs(p, hips, hipsAt, out); return out; };

function legs(p, hips, hipsAt, out) {
  for (const side of ['L', 'R']) {
    const [x, footZ, yaw, heel, lift] = p[`foot${side}`];
    const flat = turn([heel, yaw, 0]);
    // 腳跟抬起時以前腳掌為支點，腳踝會往上、往前
    const ankle = new THREE.Vector3(x, ANKLE + lift, footZ);
    const pivot = new THREE.Vector3(0, -ANKLE, TOE);
    if (heel > 0) ankle.add(pivot.clone().applyQuaternion(turn([0, yaw, 0]))).sub(pivot.clone().applyQuaternion(flat));
    const root = rest[`thigh${side}`].offset.clone().applyQuaternion(hips).add(hipsAt);
    const forward = new THREE.Vector3(Math.sin(yaw), 0.12, Math.cos(yaw)).add(new THREE.Vector3(0, 0, 0.8).applyQuaternion(hips));
    const leg = limb(root, ankle, forward, rest[`shin${side}`], rest[`foot${side}`], true);
    out[`thigh${side}`] = hips.clone().invert().multiply(leg.upper);
    out[`shin${side}`] = leg.upper.clone().invert().multiply(leg.lower);
    out[`foot${side}`] = leg.lower.clone().invert().multiply(flat);
  }
}

/** 單調三次內插：經過每個關鍵姿勢、不會衝過頭，速度也連續 */
function curve(times, values) {
  const n = times.length;
  const slope = times.slice(1).map((t, i) => (values[i + 1] - values[i]) / (t - times[i]));
  const m = values.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const [a, b] = [slope[i - 1], slope[i]];
    if (a * b <= 0) return 0;
    const [h0, h1] = [times[i] - times[i - 1], times[i + 1] - times[i]];
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  });
  return (t) => {
    if (t <= times[0]) return values[0];
    if (t >= times[n - 1]) return values[n - 1];
    let i = 1;
    while (times[i] < t) i += 1;
    const h = times[i] - times[i - 1];
    const s = (t - times[i - 1]) / h;
    const [a, b] = [values[i - 1], values[i]];
    return a + (b - a) * s * s * (3 - 2 * s) + h * (m[i - 1] * s * (1 - s) ** 2 - m[i] * s * s * (1 - s));
  };
}

/** 各部位先後動的時間差（秒，正值較早）：腰先轉、胸跟上、劍最後，左手與頭稍晚 */
const LEAD = { at: 0.012, hips: 0.03, spine: 0.02, chest: 0.01, left: -0.03 };

/**
 * 關鍵姿勢 → 取樣函式。@param {[number, object][]} keys [秒, 姿勢]
 * 握劍的方向在每個關鍵姿勢先算成四元數再內插：逐格重算時，前臂與劍一接近直線手掌就會翻面，劍看起來會突然跑掉
 */
export function choreograph(keys, { lead = 1 } = {}) {
  const times = keys.map(([t]) => t);
  const solved = keys.map(([, p]) => solve(p));
  const palm = smoothPalms(keys, solved.map((s) => s.palm));
  const palmL = solved[0].left && smoothPalms(keys, solved.map((s) => s.left.palm));
  const tracks = Object.entries(CHANNELS).filter(([name]) => keys[0][1][name]).map(([name, size]) => [name, (LEAD[name] ?? 0) * lead, Array.from({ length: size }, (_, i) => curve(times, keys.map(([, p]) => p[name][i])))]);
  return (t) => ({ ...Object.fromEntries(tracks.map(([name, ahead, list]) => [name, list.map((f) => f(t + ahead))])), palm: palm(t), ...(palmL ? { palmL: palmL(t) } : {}) });
}

/** 手掌方向在關鍵姿勢之間平順地轉 */
function smoothPalms(keys, palms) {
  const times = keys.map(([t]) => t);
  // roll：這個姿勢只先轉完幾成手腕，剩下的留給下一個姿勢，避免在一兩格之內整個翻面
  keys.forEach(([, { roll = 1 }], i) => {
    if (!i || roll === 1) return;
    const axis = (q, v) => new THREE.Vector3(...v).applyQuaternion(q);
    const [blade, up] = [axis(palms[i], [0, 0, 1]), axis(palms[i], [0, 1, 0])];
    const before = axis(palms[i - 1], [0, 1, 0]).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axis(palms[i - 1], [0, 0, 1]), blade));
    const angle = Math.atan2(new THREE.Vector3().crossVectors(before, up).dot(blade), before.dot(up));
    palms[i].premultiply(new THREE.Quaternion().setFromAxisAngle(blade, -angle * (1 - roll)));
  });
  palms.forEach((q, i) => { if (i && q.dot(palms[i - 1]) < 0) q.set(-q.x, -q.y, -q.z, -q.w); });
  const curves = [0, 1, 2, 3].map((k) => curve(times, palms.map((q) => q.toArray()[k])));
  return (t) => curves.map((f) => f(t));
}

/** 取樣函式 → AnimationClip；與原本的片段使用相同的軌道，可以互相混合 */
export function bakeReach(name, duration, sample) {
  const frames = Math.max(2, Math.round(duration * FPS) + 1);
  const times = new Float32Array(frames);
  const hips = new Float32Array(frames * 3);
  const rotations = {};
  const memo = { twist: -0.35 }; // 起點取最接近自然握法的那一邊
  for (let i = 0; i < frames; i++) {
    times[i] = (i / (frames - 1)) * duration;
    const p = sample(times[i]);
    const { position, rotation } = solve(p, p.span && memo);
    position.toArray(hips, i * 3);
    for (const [bone, q] of Object.entries(rotation)) {
      const track = (rotations[bone] ??= new Float32Array(frames * 4));
      if (i > 0 && q.x * track[i * 4 - 4] + q.y * track[i * 4 - 3] + q.z * track[i * 4 - 2] + q.w * track[i * 4 - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      q.toArray(track, i * 4);
    }
  }
  const tracks = Object.entries(rotations).map(([bone, values]) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
  tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, hips));
  return new THREE.AnimationClip(name, duration, tracks);
}
