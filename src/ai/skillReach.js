import { HIT_KIND } from '../skills/skillFactory.js';

const ANYWHERE = 16; // 落在對手腳下的招式沒有距離限制；取場地內實際會出現的最遠距離
const MARGIN = 0.4; // 留一點餘裕，避免剛好打在邊緣

/** 這一招實際打得到多遠；判斷不出來（例如純強化）時回傳 null */
function span(def) {
  const step = (def.dash > 0 ? def.dash : 0) + (def.lunge ?? 0);
  const lastWave = (def.waves?.count ?? 1) - 1;
  if (def.zone?.place === 'target') return ANYWHERE;
  if (def.strike) {
    const { place, spacing = 0, radius = 0 } = def.strike;
    if (place === 'target') return ANYWHERE;
    if (place === 'self' || place === 'trace') return step + radius;
    return spacing * (lastWave + 1) + radius * 0.6; // 往前推進的一排
  }
  if (def.projectile) return def.projectile.range * 0.92;
  if (def.blink) return def.blink.distance + (def.range ?? def.radius ?? 0);
  if (def.kind === HIT_KIND.AREA) return step + def.radius + ((def.multiHit?.count ?? 1) - 1) * (def.multiHit?.growth ?? 0);
  if (def.kind === HIT_KIND.MELEE) return step + def.range;
  return null;
}

const cache = new WeakMap();

/**
 * AI 考慮施放的距離 [最近, 最遠]。技能資料的 ai 是設計時的建議；最遠距離改以招式實際的觸及範圍為準，
 * 所以帶遠程招式的近戰角色不必走到面前才放，Boss 放大過的範圍也會自動算進去。
 */
export function skillReach(def) {
  if (cache.has(def)) return cache.get(def);
  const [min, max] = def.ai;
  const actual = span(def);
  const far = actual === null ? max : def.projectile ? actual - MARGIN : Math.max(max, actual - MARGIN);
  const reach = Object.freeze([Math.min(min, far), far]);
  cache.set(def, reach);
  return reach;
}

/** 隔著距離也打得到，不必先貼身 */
export const isLongRange = (def, distance) => span(def) !== null && skillReach(def)[1] >= distance;
