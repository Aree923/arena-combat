import { SHARDS, WEAPONS } from './hud/pictograms.js';

/** 關卡效果的圖標。元素與武器沿用戰鬥 HUD 的符號，其他是這裡的簡單圖形 */
const line = (d, w = 5) => `<path class="m s" stroke-width="${w}" d="${d}"/>`;
const fill = (d, c = 'm') => `<path class="${c}" d="${d}"/>`;
const SHAPES = {
  sword: WEAPONS.sword(),
  spark: fill('M32 6L38 25L58 32L38 39L32 58L26 39L6 32L26 25Z'),
  star: fill('M32 7L39 24L57 25L43 37L48 55L32 45L16 55L21 37L7 25L25 24Z'),
  charge: fill('M36 6L14 36L29 36L25 58L50 26L35 26Z'),
  dash: line('M8 20L30 20M4 32L26 32M8 44L30 44', 5) + fill('M34 14L58 32L34 50Z'),
  heart: fill('M32 54C10 38 8 24 16 16C23 10 30 14 32 21C34 14 41 10 48 16C56 24 54 38 32 54Z'),
  slow: line('M12 14L32 30L52 14M12 34L32 50L52 34', 6),
  clock: `<circle class="m s" stroke-width="5" cx="32" cy="32" r="23"/>${line('M32 18L32 33L43 39', 5)}`,
  crack: line('M36 6L24 24L38 32L26 44L32 58', 6) + line('M24 24L10 28M38 32L54 26M26 44L14 52', 4),
  area: `<circle class="m" cx="32" cy="32" r="8"/><circle class="m s" stroke-width="4" cx="32" cy="32" r="17"/><circle class="m s" stroke-width="4" stroke-dasharray="9 8" cx="32" cy="32" r="26"/>`,
};
const shape = (name) => (SHARDS[name] ? `<g transform="translate(32 32) scale(2.1)"><path class="m" d="${SHARDS[name]}"/></g>` : WEAPONS[name] ? WEAPONS[name]() : SHAPES[name]);

export function effectIcon(name) {
  const inner = shape(name);
  if (!inner) throw new Error(`Unknown effect icon: ${name}`);
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${inner}</svg>`;
}
