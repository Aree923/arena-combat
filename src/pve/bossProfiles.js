import { DIFFICULTY } from '../ai/difficultyProfiles.js';
import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { parseId } from './stages.js';

/**
 * Boss 的 AI 設定。只調整反應、時機與策略；HP、傷害、速度、冷卻都和玩家使用同一名角色時相同。
 * 最後的設定＝難度 × 武器打法 × 元素傾向。
 */
const { easy: _practiceOnly, ...PRACTICE } = DIFFICULTY;

// 困難與極限會主動衝上去追遠程角色；躲子彈的機率則低於 AI 練習，留給射擊一點效果
export const BOSS_DIFFICULTY = Object.freeze({
  normal: Object.freeze({ id: 'normal', name: '普通', summary: '會閃避、脫身與反擊，留給你足夠的空檔。', profile: PRACTICE.normal }),
  hard: Object.freeze({ id: 'hard', name: '困難', summary: '反應更快，專抓出招後的空檔，大招留到你露出破綻。', profile: Object.freeze({ ...PRACTICE.hard, dodgeShotChance: 0.45, pressure: 0.6, chase: 0.18 }) }),
  extreme: Object.freeze({
    id: 'extreme', name: '極限', summary: '幾乎不停手，能把大招接在連段後面，每個失誤都會付出代價。',
    profile: Object.freeze({
      ...PRACTICE.hard,
      openingDelay: 0.25, reaction: [0, 0.04], rest: [0, 0.1], comboLength: [0.02, 0.06, 0.92],
      dodgeReaction: [0.03, 0.09], dodgeChance: 0.93, dodgeSkillChance: 0.94, escapeChance: 0.98, punishChance: 0.98,
      openingChance: 0.98, openingReaction: [0.03, 0.08], comboSkillChance: 0.85,
      skillInterval: 0.2, skillChance: 0.75, comboUltimate: true, heavyChance: 0.3, counterChance: 0.95, retreat: 0.7,
      dodgeShotChance: 0.45, pressure: 0.6, chase: 0.25, spacing: 0.7,
    }),
  }),
});

/** 數字是倍率；keepDistance 是加減公尺 */
const WEAPON_STYLE = Object.freeze({
  sword: { name: '攻守均衡', tip: '進退都很穩，連段後常接技能。', comboSkillChance: 1.2, openingChance: 1.05 },
  bow: { name: '遠射牽制', tip: '保持距離射擊，被貼近就後撤。', strafeSpeed: 1.1, retreat: 1.4, escapeChance: 1.1 },
  pistol: { name: '走位射擊', tip: '邊繞圈邊開火，很少站在原地。', strafeSpeed: 1.3, rest: 0.8, retreat: 1.2 },
  daggers: { name: '高速突襲', tip: '閃避頻繁，閃過就立刻反擊。', rest: 0.7, dodgeChance: 1.1, punishChance: 1.15, strafeSpeed: 1.2, heavyChance: 0.5, keepDistance: -0.4 },
  greatsword: { name: '伺機重擊', tip: '看準空檔才蓄力，小心出招後的破綻。', heavyChance: 1.5, openingChance: 1.15 },
  axe: { name: '強攻壓制', tip: '不退讓，被打中也會還手。', heavyChance: 1.3, counterChance: 1.1, retreat: 0.3, reaction: 0.8 },
});
const ELEMENT_TEMPER = Object.freeze({
  wind: { name: '游走', strafeSpeed: 1.15, dodgeChance: 1.05 },
  thunder: { name: '連招', comboSkillChance: 1.3, skillInterval: 0.85 },
  water: { name: '消耗', keepDistance: 0.4, skillChance: 1.1, retreat: 1.2 },
  fire: { name: '猛攻', rest: 0.85, retreat: 0.6 },
  earth: { name: '後發制人', counterChance: 1.1, openingChance: 1.15 },
  physical: { name: '搶攻', reaction: 0.8, punishChance: 1.1 },
});

const isChance = (key) => /Chance$/.test(key) || key === 'retreat' || key === 'resourceSense';
const LIMIT = 0.98;

function tune(profile, changes) {
  for (const [key, value] of Object.entries(changes)) {
    if (typeof value !== 'number') continue;
    const now = profile[key];
    if (key === 'keepDistance') profile[key] = now + value;
    else if (Array.isArray(now)) profile[key] = now.map((v) => v * value);
    else profile[key] = isChance(key) ? Math.min(LIMIT, now * value) : now * value;
  }
}

const bossStyle = (characterId) => { const { weapon, element } = parseId(characterId); return [WEAPON_STYLE[weapon], ELEMENT_TEMPER[element]]; };

/** 顯示在關卡資訊的打法說明 */
export function describeBoss(characterId) {
  const [weapon, temper] = bossStyle(characterId);
  return { style: `${weapon.name}・${temper.name}`, tip: weapon.tip };
}

export function bossProfile(characterId, difficultyId) {
  const { profile: base, name } = BOSS_DIFFICULTY[difficultyId];
  const profile = { ...base, id: difficultyId, name };
  for (const changes of bossStyle(characterId)) tune(profile, changes);
  // 靠累積資源或疊層的角色，更懂得等到最划算的時候
  const { skills } = CHARACTER_DATABASE[characterId];
  if ([skills.skill1, skills.skill2].some((id) => SKILLS[id].spend || SKILLS[id].wants)) profile.resourceSense = Math.min(1, profile.resourceSense + 0.2);
  return Object.freeze(profile);
}
