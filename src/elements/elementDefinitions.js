/** 元素定義。目前只有火；其他元素於 Milestone 5 加入。 */
export const ELEMENTS = Object.freeze({
  fire: Object.freeze({
    id: 'fire',
    name: '火',
    /** 技能命中時附加的狀態 */
    status: 'burn',
    skills: Object.freeze({ skill1: 'fire_dash', skill2: 'fire_ring', ultimate: 'fire_wave' }),
  }),
});

export function getElement(id) {
  const element = ELEMENTS[id];
  if (!element) throw new Error(`Unknown element: ${id}`);
  return element;
}
