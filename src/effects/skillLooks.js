/**
 * 72 名角色的專屬視覺，每人一列。只影響畫面，不影響任何戰鬥數值。
 *
 *   crest   專屬徽記 [圖案, 外框, 外框數量]；起手時在腳下展開，全體不重複（crests.js）
 *   q e u   第一技能、第二技能、大招的編排 [起手, 施放, 命中, 大招姿勢]（Choreography.js）
 *
 * 粒子的形狀與運動由元素決定，這裡決定「怎麼排列」。
 * 同一種元素裡，任何兩招的編排都不可相同；同一名角色的三招起手方式也不重複（由測試檢查）。
 */
const looks = (rows) => Object.freeze(Object.fromEntries(rows.trim().split('\n').map((line) => {
  const [id, crest, ...skills] = line.split('|').map((part) => part.trim());
  const [glyph, frame, n] = crest.split(' ');
  const [q, e, u] = skills.map((s) => s.split(' '));
  return [id, Object.freeze({ crest: Object.freeze({ glyph, frame, n: Number(n) }), skill1: q, skill2: e, ultimate: u })];
})));

export const SKILL_LOOKS = looks(`
fire_sword_male | flame ring 1 | blade crescent slash | gather lance pierce | pulse vortex crown
fire_bow_male | feather rays 12 | focus lance bloom | rise rain pierce | wings float star spread
fire_greatsword_male | mountain teeth 14 | pulse column quake | rail sweep uplift | sink cone crown
fire_daggers_male | eclipse dash 10 | twinkle shatter slash | gather nova implode | orbit crescent crescent
fire_pistol_male | sun rays 16 | orbit ring star | rail twin pierce | halo rays bloom sky
fire_axe_male | chain poly 8 | corners ring quake | focus lance link | sink pillars implode
fire_sword_female | crescents double 2 | petals nova star | twinkle twin crescent | helix cross slash
fire_bow_female | wings petal 8 | fan cone uplift | rise skyward bloom | wings skyward crown clasp
fire_greatsword_female | sword poly 6 | rail cone pierce | sink column quake | cross pillars star point
fire_daggers_female | ribbon arcs 5 | helix vortex bloom | petals lance star | blade float uplift
fire_pistol_female | atom dots 12 | orbit cone stamp | halo ring link | focus rain stamp conduct
fire_axe_female | gem teeth 10 | pulse lance quake | corners shatter uplift | sink skyward quake
wind_sword_male | claw arcs 3 | gather lance pierce | blade crescent crescent | helix cross slash raise
wind_bow_male | feather arcs 6 | focus lance uplift | petals float implode | wings rain pierce sky
wind_greatsword_male | fan ring 1 | fan cone slash | pulse nova uplift | sink vortex crown
wind_daggers_male | slashes dash 16 | twinkle cross slash | rail shatter crescent | corners rays star
wind_pistol_male | spiral dots 8 | rise twin pierce | orbit ring bloom | halo pillars implode float
wind_axe_male | gear double 2 | sink ring quake | rail lance crown | pulse vortex quake
wind_sword_female | bell petal 6 | halo lance star | orbit ring star | helix float bloom spread
wind_bow_female | wings arcs 4 | helix lance crown | wings float pierce | rise cone star
wind_greatsword_female | ribbon ring 1 | fan sweep slash | helix twin crescent | orbit vortex implode conduct
wind_daggers_female | twin dash 12 | twinkle twin stamp | gather shatter slash | petals cross stamp
wind_pistol_female | star5 dots 10 | sink rain star | rise float uplift | halo skyward uplift clasp
wind_axe_female | anchor teeth 12 | pulse vortex implode | blade vortex uplift | corners skyward crown
thunder_sword_male | sword dash 8 | twinkle lance pierce | halo rain slash | corners rain stamp draw
thunder_bow_male | bird rays 8 | focus lance link | wings twin pierce | sink skyward quake sky
thunder_greatsword_male | hammer poly 6 | pulse lance quake | gather column uplift | corners pillars quake
thunder_daggers_male | dagger dash 14 | blade cross slash | focus twin stamp | twinkle shatter star
thunder_pistol_male | circuit poly 4 | orbit lance star | corners ring link | cross rays link seal
thunder_axe_male | bars double 2 | sink ring quake | gather nova implode | corners pillars implode cross
thunder_sword_female | gem arcs 6 | twinkle crescent slash | orbit ring star | helix vortex crown conduct
thunder_bow_female | wings dash 12 | wings lance uplift | fan cone bloom | sink float crown spread
thunder_greatsword_female | crown rays 10 | pulse column crown | blade sweep slash | halo skyward crown point
thunder_daggers_female | bolt ring 1 | rail shatter pierce | helix ring uplift | twinkle cross star
thunder_pistol_female | star4 dots 12 | orbit twin star | halo nova bloom | petals rays star clasp
thunder_axe_female | banner teeth 8 | cross ring uplift | gather cone pierce | wings column quake raise
water_sword_male | wave ring 1 | helix ring drip | blade sweep slash | sink cone crown
water_bow_male | mirror double 2 | halo shatter stamp | focus lance pierce | pulse float stamp clasp
water_greatsword_male | trident teeth 12 | sink cone quake | gather column uplift | pulse vortex implode seal
water_daggers_male | swallow arcs 4 | twinkle twin slash | rail crescent slash | wings cross pierce
water_pistol_male | umbrella dash 12 | orbit lance bloom | rail twin pierce | sink rain drip conduct
water_axe_male | icicle poly 6 | pulse rays quake | gather lance uplift | corners pillars implode
water_sword_female | crescents arcs 6 | orbit crescent crescent | blade twin crescent | halo vortex crown spread
water_bow_female | prism poly 8 | cross cone star | corners sweep stamp | focus rain star point
water_greatsword_female | shell ring 1 | gather column implode | sink column quake | helix vortex bloom float
water_daggers_female | mask dots 8 | petals shatter slash | fan sweep crescent | twinkle nova stamp cross
water_pistol_female | drop petal 5 | halo ring drip | orbit nova bloom | rise rain star sky
water_axe_female | snow poly 6 | cross rays star | helix ring star | petals pillars star raise
earth_sword_male | tower poly 4 | orbit nova uplift | blade lance pierce | corners ring quake
earth_bow_male | crystals rays 6 | focus lance star | corners pillars star | cross rays stamp cross
earth_greatsword_male | mountain poly 6 | corners pillars implode | gather cone uplift | sink skyward quake raise
earth_daggers_male | spiral dash 8 | rail lance quake | twinkle shatter pierce | pulse column uplift
earth_pistol_male | coin dots 16 | orbit vortex bloom | rail float pierce | helix vortex implode spread
earth_axe_male | crack ring 1 | sink ring quake | gather lance crown | pulse nova quake
earth_sword_female | star4 poly 4 | cross column star | halo rain crown | rise pillars crown
earth_bow_female | flower petal 8 | focus cone pierce | halo ring bloom | petals float bloom clasp
earth_greatsword_female | leaf arcs 3 | pulse column stamp | rail cone quake | rise skyward uplift
earth_daggers_female | arrows poly 8 | twinkle twin quake | blade cross slash | cross rays quake
earth_pistol_female | gear teeth 16 | helix vortex star | fan crescent crescent | orbit skyward implode
earth_axe_female | cross teeth 8 | fan sweep uplift | gather cone pierce | sink pillars crown
physical_sword_male | sword double 2 | blade cross slash | rise lance crescent | corners cone slash
physical_bow_male | eye rays 8 | rail lance pierce | focus ring stamp | wings float pierce
physical_greatsword_male | banner poly 4 | sink column quake | pulse cone uplift | fan ring quake
physical_daggers_male | crescent arcs 3 | twinkle crescent crescent | rail twin crescent | halo shatter slash
physical_pistol_male | crosshair dash 4 | focus nova pierce | cross rays stamp | corners rain stamp
physical_axe_male | slashes teeth 9 | gather column slash | fan nova uplift | pulse skyward quake
physical_sword_female | enso dots 3 | blade twin slash | rail crescent slash | orbit sweep slash draw
physical_bow_female | bird arcs 5 | wings twin pierce | sink lance uplift | focus skyward stamp
physical_greatsword_female | halfsun rays 9 | rise cone star | gather column quake | halo rays star
physical_daggers_female | moon ring 1 | helix crescent slash | twinkle shatter pierce | halo ring crescent
physical_pistol_female | star5 poly 5 | orbit lance star | petals float star | cross rays star point
physical_axe_female | note petal 7 | fan cone uplift | blade vortex slash | cross skyward crown sky
`);

const DEFAULT = Object.freeze({ crest: Object.freeze({ glyph: 'star4', frame: 'ring', n: 1 }), skill1: ['pulse', 'ring', 'star'], skill2: ['gather', 'lance', 'slash'], ultimate: ['halo', 'nova', 'crown'] });
/** @param {string} id 角色 id，例如 fire_sword_male */
export const getLook = (id) => SKILL_LOOKS[id] ?? DEFAULT;

/** 每種施放方式留在地面的輪廓（elementShaders.js 的 IMPACT_FORMS） */
const RELEASE_FORMS = Object.freeze({
  cone: 'uplift', ring: 'round', cross: 'cross', column: 'stamp', nova: 'bloom', lance: 'pierce', twin: 'link', rays: 'rays', vortex: 'swirl',
  shatter: 'jagged', float: 'implode', sweep: 'slash', rain: 'drip', crescent: 'crescent', pillars: 'pillars', skyward: 'star',
});
export const getReleaseForm = (release) => RELEASE_FORMS[release] ?? 'round';
