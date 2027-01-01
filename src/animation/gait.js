import { TAU, foot } from './alderPoses.js';

/**
 * 步態：腳著地時以地面的速度往後退，因此不會滑步；離地時收腿、往前送。
 * @returns s：左腳在前時為正；up：身體的起伏
 * @param {{duty:number, reach:number, lift:number, bounce:number, lean:number, drop:number, kick:number, fold:number, roll:number, strike:number, width:number}} g duty 為著地時間的比例；reach 為前腳落點
 */
export function stride(phase, speed, period, g) {
  const travel = speed * period * g.duty;
  const step = (offset) => {
    const p = (((phase + offset) % 1) + 1) % 1;
    if (p < g.duty) {
      const u = p / g.duty;
      return { z: g.reach - travel * u, heel: Math.max(0, u - 0.45) ** 1.3 * g.roll, lift: 0, toe: Math.max(0, 0.18 - u) * g.strike };
    }
    const u = (p - g.duty) / (1 - g.duty);
    const s = u * u * (3 - 2 * u);
    return { z: g.reach - travel + travel * s - Math.sin(u * Math.PI) * g.kick * (1 - u), heel: g.roll * 0.46 * (1 - u) ** 1.5 + Math.sin(u * Math.PI) * g.fold, lift: Math.sin(Math.min(1, u * 1.12) * Math.PI) * g.lift * (1.15 - 0.45 * u), toe: Math.max(0, u - 0.75) * g.strike * 0.7 };
  };
  const L = step(0);
  const R = step(0.5);
  const s = Math.cos((phase - g.duty * 0.4) * TAU); // 左腳在前時為正
  const up = Math.cos((phase - g.duty * 0.5) * 2 * TAU); // 著地中點最低
  const f = ({ z, heel, lift, toe }, side) => foot(side * g.width, z, -side * 0.02, heel - toe, lift);
  return { s, up, footL: f(L, 1), footR: f(R, -1) };
}
