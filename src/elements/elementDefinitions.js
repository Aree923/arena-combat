const element = (id, name, glow, light, role, summary) =>
  Object.freeze({
    id, name, glow, light, role, summary,
    skills: Object.freeze({ skill1: `${id}_1`, skill2: `${id}_2`, ultimate: `${id}_3` }),
  });

/** 元素決定三個技能與特效色。glow 為主色，light 為高光色。 */
export const ELEMENTS = Object.freeze({
  fire: element('fire', '火', 0xff6a24, 0xffe2a0, '爆發', '燃燒與地面火焰，大招三道追蹤火浪。'),
  wind: element('wind', '風', 0x3fcf9a, 0xe2fff0, '機動', '遠程風刃、自身加速，大招以颶風牽引對手。'),
  thunder: element('thunder', '雷', 0x9a5cff, 0xf1e2ff, '速攻', '極速突進與落雷，麻痺會拖慢對手。'),
  water: element('water', '水', 0x2f9bff, 0xdff4ff, '續戰', '減速水彈、護盾與回復，大招雙重巨浪。'),
  earth: element('earth', '土', 0xc98a2b, 0xffe9b8, '防禦', '岩刺突襲、減傷霸體，大招震裂大範圍。'),
  physical: element('physical', '物理', 0xe6e9f2, 0xffffff, '武技', '不靠狀態效果，純粹的連續重擊。'),
});

export function getElement(id) {
  const found = ELEMENTS[id];
  if (!found) throw new Error(`Unknown element: ${id}`);
  return found;
}
