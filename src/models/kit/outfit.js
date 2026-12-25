import { armFrame, legFrame, neck } from './anatomy.js';
import { hairdo } from './hairdo.js';

/**
 * 由髮型、服裝零件與武器組成一套造型，回傳 designs/index.js 需要的格式。
 * 零件依序建立；帶有骨鏈的零件（披風、圍巾、飄帶）自動登記骨骼與飄動。
 * @param {{sex:'male'|'female', shoulder?:number, bulk?:number, armBulk?:number, legBulk?:number, neckSize?:number, scale?:number, hair:object, parts:Array, weapon:Function, offhand?:Function}} o
 */
export function outfit({ sex, shoulder = 0, bulk = 1, armBulk = bulk, legBulk = 1, neckSize = sex === 'male' ? 0.037 : 0.033, scale = 1, hair, parts, weapon, hand = 'right', offhand }) {
  const style = hairdo(hair);
  const list = parts.flat().filter(Boolean).map((p) => (typeof p === 'function' ? { build: p } : p));
  const arms = Object.fromEntries([['L', 1], ['R', -1]].map(([side, s]) => [side, armFrame(side, s, { shoulder, bulk: armBulk })]));
  const legs = Object.fromEntries([['L', 1], ['R', -1]].map(([side, s]) => [side, legFrame(side, s, { bulk: legBulk })]));
  const body = { sex, shoulder, bulk, ab: armBulk, lb: legBulk, arm: (side) => arms[side], leg: (side) => legs[side] };
  return Object.freeze({
    shoulder, scale,
    bones: [...style.bones, ...list.flatMap((p) => p.bones ?? [])],
    flow: [...style.flow, ...list.flatMap((p) => p.flow ?? [])],
    weapons: { [hand]: weapon, ...(offhand && { left: offhand }) },
    hair: (kit) => style.build(kit),
    body: (kit) => { neck(kit, neckSize); for (const p of list) p.build(kit, body); },
  });
}
