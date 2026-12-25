import { ELEMENTS, ELEMENT_DODGE, genericSkills, getElement } from '../elements/elementDefinitions.js';
import { WEAPONS, getWeapon } from '../weapons/weaponDefinitions.js';
import { BASE_STATS, DODGE } from '../config/balanceConfig.js';
import { ELEMENT_FACES } from '../face/faceParams.js';
import { CHARACTER_DATABASE } from './characterDatabase.js';

export const GENDERS = Object.freeze({
  female: Object.freeze({ id: 'female', name: '女性' }),
  male: Object.freeze({ id: 'male', name: '男性' }),
});

const NAMES = Object.freeze({
  fire: ['緋夜', '炎真'], wind: ['嵐音', '翠嵐'], thunder: ['紫苑', '雷牙'],
  water: ['澪', '滄瀾'], earth: ['琥珀', '岩鋒'], physical: ['白鷺', '玄鐵'],
});

/** 玩家外觀：淺色外衣搭配元素主色 */
const PALETTES = Object.freeze({
  fire: { hair: 0xc8323a, hairDark: 0x8e1f33, eyes: '#e8662a', trim: 0xc22f35, boots: 0x4a2230 },
  wind: { hair: 0x4fb08a, hairDark: 0x2c7a63, eyes: '#2fa57c', trim: 0x2f8f6b, boots: 0x24463f },
  thunder: { hair: 0x6b45b8, hairDark: 0x452a86, eyes: '#8f4df0', trim: 0x6a3fc4, boots: 0x2d2150 },
  water: { hair: 0x3f86d6, hairDark: 0x275a9c, eyes: '#2f86e6', trim: 0x2a6fc0, boots: 0x1f3558 },
  earth: { hair: 0x8a5a2c, hairDark: 0x5e3a1b, eyes: '#b9791f', trim: 0xa96a1e, boots: 0x46301c },
  physical: { hair: 0x4a4a55, hairDark: 0x2c2c35, eyes: '#5f6b80', trim: 0x6b7280, boots: 0x2a2a30 },
});

/** 對手外觀：深色外衣與銀髮，避免選到相同組合時無法分辨 */
const RIVAL = Object.freeze({ hair: 0xdfe4f2, hairDark: 0xb7c1e2, coat: 0x343a63, inner: 0x1b1d33, legs: 0x23264a, boots: 0x15172b, metal: 0xc4cfe6 });

/** 雙方同元素時，對手改用洋紅色特效，才能分辨是誰的招式 */
const MIRROR_GLOW = Object.freeze({ glow: 0xff3f8f, light: 0xffd6e6 });

function createAppearance(gender, element, rival, mirror, twin, look) {
  const p = PALETTES[element.id];
  const base = {
    gender, skin: gender === 'male' ? 0xf7d3b8 : 0xffe0cc, hair: p.hair, hairDark: p.hairDark, eyes: p.eyes,
    coat: 0xf4efe9, coatTrim: p.trim, inner: 0x2b2433, legs: 0x2b2433, boots: p.boots, metal: 0xe3b866,
    blade: 0xffecd2, glow: element.glow, light: element.light,
    hairStyle: gender === 'male' ? 'short' : 'ponytail', ...look,
    face: Object.freeze({ ...ELEMENT_FACES[element.id], ...look?.face }),
  };
  // 專屬角色當對手時保留自己的外觀：同屬性只換特效色，同一名角色才換成銀髮深衣
  if (!rival || (look && !mirror)) return Object.freeze(base);
  if (look && !twin) return Object.freeze({ ...base, ...MIRROR_GLOW });
  return Object.freeze({ ...base, ...RIVAL, ...(mirror && MIRROR_GLOW), blade: 0xdfe8ff, hairStyle: gender === 'male' ? 'short' : 'bob' });
}

/** 武器重量對閃避的影響 */
const WEAPON_DODGE = Object.freeze({
  sword: {}, bow: {}, pistol: { distance: 1.05 },
  daggers: { cooldown: 0.8, distance: 1.05 }, greatsword: { cooldown: 1.15, distance: 0.95 }, axe: { cooldown: 1.1 },
});

/** 閃避參數：基準 → 屬性特色 → 武器重量；專屬角色可再完全覆寫 */
function createDodge(elementId, weaponId, own) {
  const base = { ...DODGE, ...ELEMENT_DODGE[elementId] };
  const scale = WEAPON_DODGE[weaponId];
  return Object.freeze({
    ...base, distance: base.distance * (scale.distance ?? 1), cooldown: base.cooldown * (scale.cooldown ?? 1), ...own,
  });
}

/**
 * 角色工廠。角色使用資料庫裡的專屬技能、被動與能力值；
 * 72 名都已收錄；屬性通用技能只留給測試當基準（generic: true）。
 * @param {{gender:string, element:string, weapon:string, rival?:boolean, mirror?:boolean, twin?:boolean, generic?:boolean}} choice
 *   mirror 雙方同屬性；twin 雙方是同一名角色；generic 忽略專屬設計，只用屬性通用技能（測試基準）
 */
export function createCharacterConfig({ gender, element: elementId, weapon: weaponId, rival = false, mirror = false, twin = false, generic = false }) {
  if (!GENDERS[gender]) throw new Error(`Unknown gender: ${gender}`);
  const element = getElement(elementId);
  const weapon = getWeapon(weaponId);
  const id = `${elementId}_${weaponId}_${gender}`;
  const entry = generic ? undefined : CHARACTER_DATABASE[id];
  const genericName = rival ? '暮衛' : NAMES[elementId][gender === 'male' ? 1 : 0];
  return Object.freeze({
    id, exclusive: !!entry, gender, element: elementId, weapon: weaponId,
    name: entry?.name ?? genericName,
    number: entry?.number ?? null,
    difficulty: entry?.difficulty ?? '普通',
    title: `${element.name}・${weapon.name}`,
    role: entry?.role ?? `${element.role}・${weapon.role}`,
    playstyle: entry?.playstyle ?? null,
    passive: entry?.passive ?? null,
    skills: entry?.skills ?? genericSkills(elementId),
    combo: entry?.combo ?? null,
    dodge: createDodge(elementId, weaponId, entry?.dodge),
    stats: Object.freeze({ ...BASE_STATS, ...entry?.stats }),
    appearance: createAppearance(gender, element, rival, mirror, twin, entry?.look),
  });
}

export const DEFAULT_CHOICE = Object.freeze({ gender: 'male', element: 'fire', weapon: 'sword' });

/** 所有可選組合（2 × 6 × 6 = 72） */
export function allChoices() {
  return Object.keys(GENDERS).flatMap((gender) =>
    Object.keys(ELEMENTS).flatMap((element) => Object.keys(WEAPONS).map((weapon) => ({ gender, element, weapon }))),
  );
}

export function randomChoice(random = Math.random) {
  const choices = allChoices();
  return choices[Math.floor(random() * choices.length)];
}
