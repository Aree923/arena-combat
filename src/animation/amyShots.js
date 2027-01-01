import { GUARD, kick, gunPose } from './amyPoses.js';

/** 雨星・艾米開槍的節奏，普攻與技能共用。時間讀自攻擊定義：後座開始的瞬間就是判定產生子彈的瞬間 */
const JUMP = 0.035; // 開槍後多久後座到頂
const LOWER = 0.17; // 收招最後多久把槍放下

/** 一槍或連續多槍。ready：接續連段時已經舉著槍，不從備戰姿勢重新舉起；raise：舉槍途中的姿勢 */
export function gunKeys(def, { full, ready, raise, power = 0.6, settle = {} }) {
  const { windup: w, active: v, recovery: r } = def;
  const { count, interval } = def.waves ?? { count: 1, interval: 1 };
  const end = w + v + r;
  const shotAt = (i) => (typeof full === 'function' ? full(i) : full);
  const keys = ready ? [[0, ready]] : [[0, GUARD]];
  if (raise) keys.push([w * 0.45, raise]);
  keys.push([w * 0.8, shotAt(0)], [w, shotAt(0)]);
  for (let i = 0; i < count; i++) {
    const t = w + i * interval;
    const last = i === count - 1;
    if (i) keys.push([t, shotAt(i)]);
    keys.push([t + Math.min(JUMP, interval * 0.45), kick(shotAt(i), power)]);
    if (last) keys.push([Math.min(t + JUMP + 0.11 + power * 0.04, end - LOWER - 0.02), gunPose(shotAt(i), settle)]);
  }
  if (end - LOWER > keys.at(-1)[0] + 0.01) keys.push([end - LOWER, gunPose(shotAt(count - 1), settle)]);
  return [...keys, [end, GUARD]];
}
