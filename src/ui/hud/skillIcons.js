import { GLYPHS } from '../../effects/crests.js';
import { getLook } from '../../effects/skillLooks.js';
import { DODGE, PICTOGRAMS, WEAPONS } from './pictograms.js';

/**
 * 72 名角色的技能圖標，每人一列：第一技能｜第二技能｜大招。
 * 寫法為「符號 數量」，數量對應這一招實際的段數、枚數或柱數；同元素內不可重複（由測試檢查）。
 */
const table = (rows) => Object.freeze(Object.fromEntries(rows.trim().split('\n').map((line) => {
  const [id, ...cells] = line.split('|').map((s) => s.trim());
  const [skill1, skill2, ultimate] = cells.map((c) => { const [name, n] = c.split(' '); return Object.freeze({ name, n: n ? Number(n) : undefined }); });
  return [id, Object.freeze({ skill1, skill2, ultimate })];
})));

export const SKILL_ICONS = table(`
fire_sword_male | imbue | dashTrail 3 | field 2
fire_bow_male | burstArrow | arrowRain 3 | bird 3
fire_greatsword_male | pillars 3 | ramTrail | waves 2
fire_daggers_male | blinkBomb | detonate 5 | shadowForm
fire_pistol_male | orbBurst | slideShots 5 | sunfall 3
fire_axe_male | quake 2 | hookChain | volcano 3
fire_sword_female | nextHits 5 | crescents 2 | flurry 5
fire_bow_female | homing 3 | repel | phoenix
fire_greatsword_female | shockwave 3 | leapBlade | sunPull
fire_daggers_female | whirl 4 | passThrough | whirl 6
fire_pistol_female | fanShots 7 | orbiters 3 | beams 4
fire_axe_female | fissure 1 | tossGems 3 | meteors 4
wind_sword_male | dashTrail 3 | boomerang | crossCuts
wind_bow_male | powerArrow 2 | trapPull | arrowRain 4
wind_greatsword_male | fanSlash 3 | roar | tornado 3
wind_daggers_male | thrust 3 | blinkBomb | shadowsRing 7
wind_pistol_male | slideShots 6 | slowOrb | shrink
wind_axe_male | quake 2 | wheel | expand 4
wind_sword_female | steps 3 | orbitBells 4 | ringBlades 6
wind_bow_female | pierceArrow | liftWings | wings 3
wind_greatsword_female | shockwave 3 | whirl 3 | vortex 2
wind_daggers_female | clones 2 | blink | shadowsRing 9
wind_pistol_female | floatShots 5 | feathersTimed | updraft 3
wind_axe_female | tetherTornado | whirlAxe | eyeStorm
thunder_sword_male | thrust 1 | hangingSwords 3 | hangingSwords 7
thunder_greatsword_male | fissure 2 | leapBlade | pillars 4
thunder_daggers_male | shuttle 4 | darts 2 | shuttle 6
thunder_pistol_male | chainBolt 3 | pylon | matrix 9
thunder_axe_male | quake 2 | counter | storm 3
thunder_sword_female | steps 3 | orbiters 3 | sealRing
thunder_bow_female | burstArrow | homing 5 | wings 3
thunder_greatsword_female | pillars 2 | sweep | boundary
thunder_daggers_female | blinkBomb | whirl 2 | shuttle 5
thunder_pistol_female | twinArcs | slowOrb | starMatrix
thunder_axe_female | orbBurst | ram | risers 5
thunder_bow_male | chainArrow 3 | backShots 3 | storm 4
water_sword_male | flowRing | waves 1 | waves 3
water_bow_male | mirrors 3 | pierceArrow | lakeShots 3
water_greatsword_male | bigWave | leap | deepVortex
water_daggers_male | clones 2 | returnSlash | shadowsRing 8
water_pistol_male | orbBurst | slideShots 5 | downpour 4
water_axe_male | iceSheet | spikesRow 4 | cage 5
water_sword_female | orbitCrescents | crescents 2 | tideMoon
water_bow_female | splitArrows 5 | crossfire 4 | arrowDome 8
water_greatsword_female | dragDown | column | vortex 2
water_daggers_female | shadowBlade | whip | emerge 3
water_pistol_female | pool | trapOrb | rainHeal
water_axe_female | frostField 5 | whirl 2 | bigDrop
earth_sword_male | guardRing 5 | spikesRow 4 | arena 6
earth_bow_male | spikeBurst | pillars 3 | ringPillars 6
earth_greatsword_male | cage 5 | ram | pillars 4
earth_daggers_male | chaseFissure | slideMines 3 | risers 5
earth_pistol_male | sandRing 9 | veil | tornado 1
earth_axe_male | quake 2 | boulder | collapse 3
earth_sword_female | counter | greatSword | shrine 5
earth_bow_female | homing 3 | seeds | garden 3
earth_greatsword_female | fist | rowAdvance 4 | ringPillars 8
earth_daggers_female | pincer | claws 3 | eightWays 8
earth_pistol_female | farVortex | discReturn | tornado 3
earth_axe_female | shockwave 3 | ramTrail | crossfire 6
physical_sword_male | steps 3 | uppercut | flurry 6
physical_bow_male | powerArrow 2 | focus 1 | autoShots 3
physical_greatsword_male | heavySword | sweep | heavies 3
physical_daggers_male | flurry 7 | backCrescents 2 | syncStrike 3
physical_pistol_male | bullet | mark 5 | multiLock 8
physical_axe_male | cleave 2 | shout | final
physical_sword_female | strokes 3 | passThrough | crossCuts
physical_bow_female | twinArrows | kick | focus 3
physical_greatsword_female | shockwave 3 | slams 3 | dawn
physical_daggers_female | whirl 4 | shadowBlade | moonrise
physical_pistol_female | homing 5 | roll 3 | turretStar
physical_axe_female | smash | boomerangAxe | banners 3
`);

const DEFAULT = Object.freeze({ skill1: { name: 'thrust' }, skill2: { name: 'expand' }, ultimate: { name: 'detonate' } });

const round = (v) => Math.round(v * 10) / 10;
/** 把徽記（座標 [-1,1]、y 向上）轉成 SVG，與場上腳下的徽記是同一份圖案 */
export function crestMarkup(id, { x = 32, y = 32, size = 32, fill = 'm', back = 'd' } = {}) {
  const at = ([px, py]) => `${round(x + px * size)} ${round(y - py * size)}`;
  const path = (points, close) => `M${points.map(at).join('L')}${close ? 'Z' : ''}`;
  let out = '';
  const area = (points, c) => { out += `<path class="${c}" d="${path(points, true)}"/>`; };
  const line = (points, c, w = 0.09) => { out += `<path class="${c} s" stroke-width="${round(size * w)}" d="${path(points)}"/>`; };
  const circle = (px, py, r, c) => { out += `<circle class="${c}" cx="${round(x + px * size)}" cy="${round(y - py * size)}" r="${round(r * size)}"/>`; };
  GLYPHS[getLook(id).crest.glyph]({
    line: (p) => line(p, fill), fill: (p) => area(p, fill), dot: (a, b, r) => circle(a, b, r, fill),
    ring: (a, b, r) => { out += `<circle class="${fill} s" stroke-width="${round(size * 0.08)}" cx="${round(x + a * size)}" cy="${round(y - b * size)}" r="${round(r * size)}"/>`; },
    cut: (p) => area(p, back), cutDot: (a, b, r) => circle(a, b, r, back), cutLine: (p) => line(p, back, 0.07),
  });
  return out;
}

/** 元素底紋：淡淡地鋪在圖標後面，不看顏色也認得出元素 */
const TEXTURES = Object.freeze({
  fire: '<path d="M4 64C2 48 12 46 11 34C20 42 17 50 23 52C24 42 33 40 31 26C42 36 38 46 43 50C46 44 50 42 50 34C60 44 61 54 60 64Z"/>',
  wind: '<path class="s" stroke-width="4" d="M2 22C20 10 34 26 62 12M-2 40C18 28 40 46 66 30M4 56C22 46 40 60 62 48"/>',
  thunder: '<path class="s" stroke-width="3.4" d="M-2 18L14 24L10 34L28 38L22 52L40 56L36 66M34-2L42 12L52 10L66 26"/>',
  water: '<path d="M0 42C10 34 18 34 28 42S50 50 64 40L64 64L0 64Z"/><path class="s" stroke-width="2.6" d="M4 32C14 25 22 26 30 32S50 38 62 30"/>',
  earth: '<path d="M0 64L0 44L12 38L20 47L32 33L43 45L54 36L64 46L64 64Z"/><path class="s" stroke-width="2.4" d="M12 38L16 64M32 33L30 64M54 36L48 64"/>',
  physical: '<path d="M-4 52L52-4L60-4L-4 60ZM12 68L68 12L68 17L17 68Z"/>',
});
export const textureMarkup = (element) => `<g class="tx">${TEXTURES[element]}</g>`;

const ICE = new Set(['water_axe_male', 'water_axe_female']);
const wrap = (element, inner) => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${textureMarkup(element)}<g class="glyph">${inner}</g></svg>`;

/**
 * @param {{id:string, element:string, weapon:string}} config
 * @param {'attack'|'dodge'|'skill1'|'skill2'|'ultimate'} action
 */
export function iconMarkup({ id, element, weapon }, action) {
  // 普攻與閃避的動作人人相同，以角落的角色徽記區分是誰
  const badge = `<circle class="d" cx="50" cy="51" r="12.5"/><circle class="e s" stroke-width="1.8" cx="50" cy="51" r="12"/>${crestMarkup(id, { x: 50, y: 51, size: 14 })}`;
  if (action === 'attack') return wrap(element, WEAPONS[weapon]() + badge);
  if (action === 'dodge') return wrap(element, DODGE(element) + badge);
  const { name, n } = (SKILL_ICONS[id] ?? DEFAULT)[action];
  return wrap(element, PICTOGRAMS[name](ICE.has(id) ? 'ice' : element, n));
}

export const crestIcon = (id) => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${crestMarkup(id, { size: 44 })}</svg>`;
