import { horizontalDistance } from '../core/math.js';
import { ATTACK_PHASE } from '../combat/AttackAction.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { chainAt, empowerNext, fill, isBasic, isDirect, isFinisher, isMoving, isWeighty, shoot, strikeAt } from './passiveKit.js';

const near = (a, b) => horizontalDistance(a.position, b.position);
const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const REEL_SETTLE = 0.22; // 加上打擊本身的延遲，約 0.34 秒，已經幾乎停在面前
const hpRatio = (c) => Math.min(1, c.hp / c.stats.maxHp);

/** 風、雷、水、土、物理角色的被動。介面說明見 passives.js */
export const ROSTER_PASSIVES = {
  // ── 風 ──
  /** 01 凱爾：第三次連續命中後加速；加速時傷害提高 */
  kyle_chase: () => ({
    onHit({ owner, def }) { if (isDirect(def) && fill(owner, 'kyle_step', owner, 3)) owner.status.apply('tailwind', owner); },
    update({ owner }) { owner.bonus.damage = owner.status.has('tailwind') ? 1.1 : 1; },
  }),
  /** 02 艾文：沒有大幅移動時逐漸蓄風，箭命中時一次放出 */
  ivan_still: () => {
    let calm = 0;
    return {
      update({ owner, dt }) {
        calm = isMoving(owner, 3.4) ? 0 : calm + dt;
        if (calm < 0.75) return;
        calm = 0;
        owner.status.apply('ivan_wind', owner);
      },
      onHit({ owner, target, def, hazards }) {
        if (isBasic(def) && isWeighty(owner, def)) chainAt(hazards, owner, 'ivan_gust', target.position, owner.status.remove('ivan_wind'));
      },
    };
  },
  /** 03 洛克：重的攻擊壓縮風壓，三層後的終結技或重攻擊再推出一道風壓 */
  rock_press: () => ({
    onHit({ owner, def, hazards }) {
      if (def.derived || def.poise < 34) return;
      if (isWeighty(owner, def) && owner.status.stacks('rock_wind') >= 2) {
        owner.status.remove('rock_wind');
        shoot(hazards, owner, 'rock_gale');
      } else owner.status.apply('rock_wind', owner);
    },
  }),
  /** 04 席恩：連續命中越多越痛，被擊退就中斷 */
  sean_flow: () => ({
    onHit({ owner, def }) { if (isDirect(def)) owner.status.apply('sean_chain', owner); },
    onHurt({ owner, def }) { if (def.reaction === 'knockback') owner.status.remove('sean_chain'); },
    update({ owner }) { owner.bonus.damage = 1 + owner.status.stacks('sean_chain') * 0.025; },
  }),
  /** 05 諾亞：移動中命中累積浮能，五層放出三顆追蹤彈 */
  noah_drift: () => ({
    onHit({ owner, def, hazards }) {
      if (!isBasic(def) || !isMoving(owner, 1) || !fill(owner, 'noah_lift', owner, 5)) return;
      for (const a of [-0.7, 0.7, 0]) shoot(hazards, owner, 'noah_drift', a);
    },
  }),
  /** 06 格雷：重的攻擊累積風壓，滿三層以自身為中心洩壓 */
  gray_core: () => ({
    onHit({ owner, def, hazards }) {
      if (isDirect(def) && def.poise >= 28 && fill(owner, 'gray_storm', owner, 4)) strikeAt(hazards, owner, 'gray_vent', owner.position);
    },
  }),
  /** 37 艾莉亞：連擊越長風壓回得越快，每六次命中引發共鳴 */
  aria_bell: () => {
    let chain = 0;
    let timer = 0;
    return {
      onHit({ owner, target, def, hazards }) {
        if (def.derived) return;
        chain = timer > 0 ? chain + 1 : 1;
        timer = 2.5;
        owner.resource.gain(Math.min(8, chain));
        if (chain % 6 === 0) strikeAt(hazards, owner, 'aria_toll', target.position);
      },
      update({ dt }) { timer = Math.max(0, timer - dt); },
    };
  },
  /** 38 菲娜：蓄力箭放出時帶出翠羽，蓄得越滿越多 */
  fina_feathers: () => ({
    onRelease({ owner, attack, hazards }) {
      if (!attack.def.heavy) return;
      const count = 1 + Math.round(attack.chargeRatio * 3);
      for (let i = 0; i < count; i++) shoot(hazards, owner, 'fina_feather', (i - (count - 1) / 2) * 0.5);
    },
  }),
  /** 39 薇拉：終結技颳起風暴強化，重攻擊延長它 */
  vera_storm: () => ({
    onHit({ owner, def }) { if (isWeighty(owner, def)) owner.status.apply('vera_storm', owner, def.heavy ? 3 : 0); },
    update({ owner }) { owner.bonus.poise = owner.status.has('vera_storm') ? 1.15 : 1; },
  }),
  /** 41 諾薇：移動時傷害較高，也累積更多風壓 */
  nova_light: () => ({
    onHit({ owner, def }) { if (isBasic(def) && isMoving(owner, 1)) owner.resource.gain(5); },
    update({ owner }) { owner.bonus.damage = isMoving(owner, 1) ? 1.12 : 1; },
  }),
  /** 42 蕾娜：重攻擊與終結技在對手腳下留下小旋風 */
  rena_eye: () => ({
    onHit({ owner, target, def, hazards }) { if (isWeighty(owner, def)) hazards.spawnZone(owner, SKILLS.rena_twister, target.position); },
  }),

  // ── 雷 ──
  /** 07 凜夜：命中留下雷痕，雷貫命中時全部引爆 */
  rinya_mark: () => ({
    onHit({ owner, target, def, hazards }) {
      if (def.id === 'rinya_q') chainAt(hazards, owner, 'rinya_mark', target.position, target.status.remove('rinya_scar'));
      else if (isDirect(def) && target.isAlive) target.status.apply('rinya_scar', owner);
    },
  }),
  /** 09 布萊恩：重的攻擊累積雷鳴，三層落雷並麻痺 */
  brian_thunder: () => ({
    onHit({ owner, target, def, hazards }) {
      if (isDirect(def) && def.poise >= 34 && fill(owner, 'brian_rumble', owner, def.heavy ? 2 : 3)) strikeAt(hazards, owner, 'brian_thunderclap', target.position);
    },
  }),
  /** 10 凱恩：每四次命中觸發電弧；大招結尾引爆所有雷痕 */
  kain_arc: () => {
    let count = 0;
    return {
      onHit({ owner, target, def, hazards }) {
        if (def.id === 'kain_end') chainAt(hazards, owner, 'kain_arc', target.position, target.status.remove('kain_mark'), 0.09, { power: 1.4 });
        if (def.derived) return;
        count += 1;
        if (count % 4 === 0) strikeAt(hazards, owner, 'kain_arc', target.position);
      },
    };
  },
  /** 11 艾洛：連續命中讓對手帶電，終結彈一次洩放 */
  ilo_static: () => ({
    onHit({ owner, target, def, hazards }) {
      if (isWeighty(owner, def)) {
        const load = target.status.remove('ilo_load');
        if (load) strikeAt(hazards, owner, 'ilo_dump', target.position, { power: 0.3 + load * 0.16 });
      } else if (isDirect(def) && target.isAlive) target.status.apply('ilo_load', owner);
    },
  }),
  /** 12 維克：挨打累積怨氣，重的攻擊把怨氣還回去；「以牙還牙」期間每次挨打都落雷 */
  vik_grudge: () => ({
    onHurt({ owner, foe, hazards, def }) {
      if (def.derived && !def.slot) return;
      owner.status.apply('vik_grudge', owner);
      if (owner.status.has('vik_vengeance')) strikeAt(hazards, owner, 'vik_return', foe.position);
    },
    onHit({ owner, target, def, hazards }) {
      if (isDirect(def) && def.poise >= 40) chainAt(hazards, owner, 'vik_grudge', target.position, owner.status.remove('vik_grudge'), 0.1);
    },
  }),
  /** 43 伊芙：打完整套連段後，下一個技能大幅增傷 */
  eve_overload: () => {
    const next = empowerNext('eve_overload', 1.35);
    return { ...next, onHit({ owner, def }) { if (isFinisher(owner, def)) owner.status.apply('eve_overload', owner); } };
  },
  /** 44 希雅：連鎖標記滿四層自動放電 */
  sia_link: () => ({
    onHit({ owner, target, def, hazards }) {
      if (isDirect(def) && target.isAlive && fill(target, 'sia_link', owner, 4)) {
        chainAt(hazards, owner, 'sia_chain', target.position, 3, 0.14);
        target.status.apply('shock', owner);
      }
    },
  }),
  /** 45 露娜：重攻擊與終結技儲存雷鳴，下一個技能命中時逐層轟落；閃避留下電場 */
  luna_reign: () => ({
    onDodge({ owner, hazards }) { hazards.spawnZone(owner, SKILLS.luna_field, owner.position); },
    onHit({ owner, target, def, hazards }) {
      if (isWeighty(owner, def)) owner.status.apply('luna_peal', owner);
      else if (def.slot && isDirect(def)) chainAt(hazards, owner, 'luna_peal', target.position, owner.status.remove('luna_peal'), 0.16);
    },
  }),
  /** 46 米雅：連續命中加快出招 */
  mia_charge: () => ({
    onHit({ owner, def }) { if (isDirect(def)) owner.status.apply('mia_volt', owner); },
    update({ owner }) { owner.stats.attackSpeed = 1 + owner.status.stacks('mia_volt') * 0.035; },
  }),
  /** 47 艾琳：命中畫上星標；技能命中時每顆星都落雷，並回復大招能量 */
  erin_stars: () => ({
    onHit({ owner, target, def, hazards }) {
      if (def.slot && isDirect(def)) {
        const stars = target.status.remove('erin_star');
        chainAt(hazards, owner, 'erin_star', target.position, stars, 0.11);
        owner.skills.gainEnergy(stars * 2);
      } else if (isDirect(def) && target.isAlive) target.status.apply('erin_star', owner);
    },
  }),
  /** 48 芙蕾：閃避成功充滿雷能，下一次命中追加迴雷 */
  freya_riposte: () => ({
    onEvade({ owner }) {
      owner.resource.gain(35);
      for (let i = 0; i < 2; i++) owner.status.apply('freya_surge', owner);
    },
    onHit({ owner, target, def, hazards }) {
      if (isDirect(def) && owner.status.has('freya_surge')) {
        owner.status.consume('freya_surge');
        strikeAt(hazards, owner, 'freya_riposte', target.position);
      }
    },
  }),

  // ── 水 ──
  /** 13 亞倫：潮汐滿了就化為滿潮：回復並沖開對手 */
  aaron_tide: () => ({
    update({ owner, hazards }) {
      if (owner.resource.value < 100) return;
      owner.resource.drain();
      owner.heal(owner.stats.maxHp * 0.045);
      strikeAt(hazards, owner, 'aaron_surge', owner.position);
    },
  }),
  /** 14 西爾：蓄力射擊補充水鏡；持有水鏡時箭會分裂 */
  sil_mirror: () => ({
    onRelease({ owner, attack, index, hazards }) {
      const { def } = attack;
      if (!isBasic(def) || index > 0) return;
      if (def.heavy) { for (let i = 0; i < Math.round(attack.chargeRatio * 2); i++) owner.status.apply('sil_mirror', owner); }
      if (!owner.status.has('sil_mirror')) return;
      owner.status.consume('sil_mirror');
      for (const a of [-0.22, 0.22]) shoot(hazards, owner, 'sil_split', a);
    },
  }),
  /** 15 奧斯：重的攻擊累積水壓，三層噴出湧泉並減速 */
  oz_abyss: () => ({
    onHit({ owner, target, def, hazards }) {
      if (!isDirect(def) || def.poise < 34) return;
      target.status.apply('soaked', owner);
      if (fill(owner, 'oz_pressure', owner, 3)) strikeAt(hazards, owner, 'oz_geyser', target.position);
    },
  }),
  /** 16 米洛：閃避得到水影，之後的普攻各由水影補一刀；閃避成功得到三層 */
  milo_shadow: () => ({
    onDodge({ owner }) { owner.status.apply('milo_shadow', owner); },
    onEvade({ owner }) { for (let i = 0; i < 2; i++) owner.status.apply('milo_shadow', owner); },
    onHit({ owner, target, def, hazards }) {
      if (!isBasic(def) || !owner.status.has('milo_shadow')) return;
      owner.status.consume('milo_shadow');
      strikeAt(hazards, owner, 'milo_shadow', target.position);
    },
  }),
  /** 17 艾德：連續命中讓對手越來越濕；三層減速，五層短暫動不了 */
  ed_drench: () => ({
    onHit({ owner, target, def }) {
      if (!isDirect(def) || !target.isAlive) return;
      if (fill(target, 'ed_wet', owner, 6)) target.status.apply('rooted', owner);
      else if (target.status.stacks('ed_wet') >= 3) target.status.apply('soaked', owner);
    },
    update({ owner, foe }) { owner.bonus.damage = foe.status.has('soaked') ? 1.12 : 1; },
  }),
  /** 18 羅恩：命中累積寒流，滿四層凍結對手 */
  ron_chill: () => ({
    onHit({ owner, target, def, hazards }) {
      if (isDirect(def) && target.isAlive && fill(target, 'ron_chill', owner, def.heavy ? 3 : 4)) strikeAt(hazards, owner, 'ron_freeze', target.position);
    },
  }),
  /** 49 莉雅：每打完一套連段月相推進：新月加速、弦月回復、滿月重擊 */
  lia_phases: () => {
    let phase = 0;
    return {
      onHit({ owner, target, def, hazards }) {
        if (!isWeighty(owner, def)) return;
        phase = (phase + 1) % 3;
        if (phase === 1) owner.status.apply('haste', owner);
        else if (phase === 2) owner.heal(owner.stats.maxHp * 0.04);
        else strikeAt(hazards, owner, 'lia_full', target.position);
      },
    };
  },
  /** 50 艾莎：蓄力越久，折射出的箭越多 */
  elsa_prism: () => ({
    onRelease({ owner, attack, hazards }) {
      if (!attack.def.heavy) return;
      const count = 2 + Math.round(attack.chargeRatio * 2) * 2;
      for (let i = 0; i < count; i++) shoot(hazards, owner, 'elsa_split', (i - (count - 1) / 2) * 0.16);
    },
  }),
  /** 51 娜塔：每次命中加重水壓，層數越高削韌越強；技能命中時壓潰 */
  nata_pressure: () => ({
    onHit({ owner, target, def, hazards }) {
      if (def.slot && isDirect(def)) {
        const layers = target.status.remove('nata_depth');
        const far = near(owner, target);
        // 被牽引拉走的對手：等他快停下來，在停下的位置壓潰，才不會打在原地落空
        if (def.reel && far > def.reel) chainAt(hazards, owner, 'nata_crush', between(owner.position, target.position, def.reel / far), layers, 0.12, { delay: REEL_SETTLE });
        else chainAt(hazards, owner, 'nata_crush', target.position, layers, 0.12);
      }
      else if (isDirect(def) && target.isAlive) target.status.apply('nata_depth', owner);
    },
    update({ owner, foe }) { owner.bonus.poise = 1 + foe.status.stacks('nata_depth') * 0.08; },
  }),
  /** 52 希露：閃避在原地留下替身出刀；同步水影期間每次普攻都有影子 */
  siro_decoy: () => ({
    onDodge({ owner, hazards }) { strikeAt(hazards, owner, 'siro_decoy', owner.position); },
    onEvade({ owner, foe, hazards }) { strikeAt(hazards, owner, 'siro_decoy', foe.position, { delay: 0.15 }); },
    onHit({ owner, target, def, hazards }) { if (isBasic(def) && owner.status.has('siro_sync')) strikeAt(hazards, owner, 'siro_echo', target.position); },
  }),
  /** 54 瑟琳：重攻擊與終結技讓對手結霜，下一次命中就碎裂 */
  serin_rime: () => ({
    onHit({ owner, target, def, hazards }) {
      if (def.derived) return;
      if (target.status.remove('serin_rime')) strikeAt(hazards, owner, 'serin_shatter', target.position);
      else if (isWeighty(owner, def) && target.isAlive) { target.status.apply('serin_rime', owner); target.status.apply('frost', owner); }
    },
  }),

  // ── 土 ──
  /** 25 奎恩：挨打與重攻擊疊岩層，重攻擊命中時全數引爆；岩環期間挨打會擲出岩塊 */
  quinn_layers: () => ({
    onHurt({ owner, foe, hazards, def }) {
      if (!def.poise) return;
      owner.status.apply('quinn_layer', owner);
      if (owner.status.has('quinn_ring')) { owner.status.remove('quinn_ring'); chainAt(hazards, owner, 'quinn_hurl', foe.position, 2, 0.2); }
    },
    onHit({ owner, target, def, hazards }) {
      if (isWeighty(owner, def)) chainAt(hazards, owner, 'quinn_layer', target.position, owner.status.remove('quinn_layer'), 0.1);
    },
  }),
  /** 26 艾瑟：晶標三層後碎裂 */
  aisa_mark: () => ({
    onHit({ owner, target, def, hazards }) {
      if (isDirect(def) && target.isAlive && fill(target, 'aisa_shard', owner, 3)) strikeAt(hazards, owner, 'aisa_crack', target.position);
    },
  }),
  /** 28 凱：每五次命中，地脈稍後在對手腳下湧出 */
  kai_vein: () => ({
    onHit({ owner, target, def, hazards }) { if (isDirect(def) && fill(owner, 'kai_vein', owner, 5)) strikeAt(hazards, owner, 'kai_pulse', target.position); },
  }),
  /** 29 奧利：命中累積砂晶，每層增傷；滿六層化為追砂 */
  oli_sand: () => ({
    onHit({ owner, def, hazards }) {
      if (isDirect(def) && fill(owner, 'oli_sand', owner, 6)) for (const a of [-1, -0.4, 0.4, 1]) shoot(hazards, owner, 'oli_shard', a);
    },
    update({ owner }) { owner.bonus.damage = 1 + owner.status.stacks('oli_sand') * 0.03; },
  }),
  /** 30 塔洛：重的攻擊累積地震值，滿三層引發餘震 */
  taro_quake: () => ({
    onHit({ owner, def, hazards }) { if (isDirect(def) && def.poise >= 28 && fill(owner, 'taro_quake', owner, def.heavy ? 3 : 4)) strikeAt(hazards, owner, 'taro_after', owner.position); },
  }),
  /** 61 艾蓮：挨打累積岩晶；岩晶過半時更強。誓約期間挨打召喚晶刺並回復 */
  elen_core: () => ({
    onHurt({ owner, foe, hazards, def }) {
      if (!def.poise) return;
      owner.resource.gain(5);
      if (!owner.status.has('elen_vow')) return;
      owner.heal(owner.stats.maxHp * 0.012);
      strikeAt(hazards, owner, 'elen_answer', foe.position);
    },
    update({ owner }) { owner.bonus.damage = owner.resource.value >= 50 ? 1.15 : 1; },
  }),
  /** 62 薇琪：命中植入晶瓣，每層持續造成傷害 */
  vicky_seed: () => ({
    onHit({ owner, target, def }) { if (isDirect(def) && target.isAlive) target.status.apply('vicky_petal', owner); },
  }),
  /** 63 塔莉：血量高時削韌強，血量低時傷害高 */
  tali_spirit: () => ({
    update({ owner }) {
      const steady = hpRatio(owner) > 0.6;
      owner.bonus.poise = steady ? 1.3 : 1;
      owner.bonus.damage = steady ? 1.04 : 1.2;
    },
  }),
  /** 64 莉可：命中在對手身上埋線，閃避時一次拉動 */
  rico_wire: () => ({
    onHit({ owner, target, def }) { if (isDirect(def) && target.isAlive) target.status.apply('rico_wire', owner); },
    onDodge({ owner, foe, hazards }) { chainAt(hazards, owner, 'rico_snap', foe.position, foe.status.remove('rico_wire'), 0.08); },
  }),
  /** 65 艾妲：每第三發普攻從兩側補上砂彈 */
  ada_drones: () => {
    let shots = 0;
    return {
      onRelease({ owner, attack, index, hazards }) {
        if (!isBasic(attack.def) || index > 0) return;
        shots += 1;
        if (shots % 3 === 0) for (const a of [-0.9, 0.9]) shoot(hazards, owner, 'ada_side', a);
      },
    };
  },
  /** 66 瑪格：重的攻擊疊崩能，滿四層後削韌大增 */
  marg_break: () => ({
    onHit({ owner, def }) { if (isDirect(def) && def.poise >= 26 && !owner.status.has('marg_break') && fill(owner, 'marg_stress', owner, 4)) owner.status.apply('marg_break', owner); },
    update({ owner }) {
      const on = owner.status.has('marg_break');
      owner.bonus.poise = on ? 1.4 : 1;
      owner.bonus.damage = on ? 1.12 : 1;
    },
  }),

  // ── 物理 ──
  /** 31 亞瑟：打完整套連段，下一個技能傷害提高四成 */
  arthur_form: () => {
    const next = empowerNext('arthur_form', 1.4);
    return { ...next, onHit({ owner, def }) { if (isFinisher(owner, def)) owner.status.apply('arthur_form', owner); } };
  },
  /** 32 艾里斯：在遠距離命中才會累積專注 */
  iris_focus: () => ({
    onHit({ owner, target, def }) { if (isDirect(def) && near(owner, target) > 5) owner.status.apply('iris_focus', owner); },
    onHurt({ owner }) { owner.status.consume('iris_focus'); },
    update({ owner }) {
      const hawk = owner.status.has('iris_hawk');
      owner.bonus.damage = (1 + owner.status.stacks('iris_focus') * 0.04) * (hawk ? 1.1 : 1);
      owner.stats.attackSpeed = hawk ? 1.18 : 1;
    },
  }),
  /** 33 霍爾：對手韌性越高削得越多；打出失衡後傷害提高 */
  hal_breaker: () => ({
    onStagger({ owner }) { owner.status.apply('hal_opening', owner); },
    update({ owner, foe }) {
      owner.bonus.poise = foe.poise > 70 ? 1.45 : 1.1;
      owner.bonus.damage = owner.status.has('hal_opening') ? 1.2 : 1;
    },
  }),
  /** 34 西洛：閃避成功累積殘月，每層提高傷害；極速期間出招更快 */
  silo_moon: () => ({
    onEvade({ owner }) { owner.status.apply('silo_wane', owner); },
    update({ owner }) {
      owner.bonus.damage = 1 + owner.status.stacks('silo_wane') * 0.07;
      owner.stats.attackSpeed = owner.status.has('silo_rush') ? 1.28 : 1;
    },
  }),
  /** 35 諾爾：連續命中提高精準；標定期間每次命中追加射擊 */
  nor_precision: () => ({
    onHit({ owner, target, def, hazards }) {
      if (def.derived) return;
      owner.status.apply('nor_aim', owner);
      if (def.id === 'nor_e' || !target.status.has('nor_lock')) return;
      if (owner.status.stacks('nor_shots') >= 4) { target.status.remove('nor_lock'); owner.status.remove('nor_shots'); } else owner.status.apply('nor_shots', owner);
      strikeAt(hazards, owner, 'nor_tap', target.position);
    },
    update({ owner }) { owner.bonus.damage = 1 + owner.status.stacks('nor_aim') * 0.03; },
  }),
  /** 36 格倫：重攻擊大量累積戰意；血越少出手越快 */
  glen_blood: () => ({
    onHit({ owner, def }) { if (isWeighty(owner, def)) owner.resource.gain(def.heavy ? 20 : 8); },
    onHurt({ owner }) { owner.resource.gain(3); },
    update({ owner }) {
      owner.stats.attackSpeed = 1 + 0.18 * (1 - hpRatio(owner));
      owner.bonus.damage = owner.status.has('glen_rage') ? 1.15 : 1;
    },
  }),
  /** 67 艾莉絲：打完整套連段後，下一個技能命中多補三筆 */
  alice_ink: () => ({
    onHit({ owner, target, def, hazards }) {
      if (isFinisher(owner, def)) owner.status.apply('alice_ink', owner);
      else if (def.slot && isDirect(def) && owner.status.remove('alice_ink')) chainAt(hazards, owner, 'alice_stroke', target.position, 3, 0.14);
    },
  }),
  /** 68 薇妮：打中正在出招的對手時命中要害 */
  winnie_weak: () => ({
    onHit({ owner, target, def, hazards }) {
      if (def.derived || !owner.status.has('winnie_spot')) return;
      strikeAt(hazards, owner, 'winnie_weak', target.position);
    },
    /** 命中的瞬間對手的動作已被打斷，因此每步先記下對手是否露出破綻 */
    update({ owner, foe }) {
      if (foe.attack && foe.attack.phase !== ATTACK_PHASE.DONE) owner.status.apply('winnie_spot', owner);
      const zone = owner.status.has('winnie_zone');
      owner.stats.attackSpeed = zone ? 1.2 : 1;
      owner.bonus.damage = zone ? 1.1 : 1;
    },
  }),
  /** 69 凱莉：打出失衡時回復並進入破曉狀態 */
  carrie_dawn: () => ({
    onStagger({ owner }) {
      owner.heal(owner.stats.maxHp * 0.05);
      owner.status.apply('carrie_dawn', owner);
    },
    update({ owner, foe }) {
      owner.bonus.poise = foe.poise > 70 ? 1.35 : 1.1;
      owner.stats.attackSpeed = owner.status.has('carrie_dawn') ? 1.15 : 1;
      owner.bonus.damage = owner.status.has('carrie_dawn') ? 1.12 : 1;
    },
  }),
  /** 70 米蕾：閃避成功後的四次命中都由月影追擊 */
  mirei_moon: () => ({
    onEvade({ owner }) { for (let i = 0; i < 4; i++) owner.status.apply('mirei_moon', owner); },
    onHit({ owner, target, def, hazards }) {
      if (def.derived || !owner.status.has('mirei_moon')) return;
      owner.status.consume('mirei_moon');
      strikeAt(hazards, owner, 'mirei_counter', target.position);
    },
    update({ owner }) { owner.stats.attackSpeed = owner.status.has('mirei_rush') ? 1.25 : 1; },
  }),
  /** 71 艾可：每五次命中召來一次星擊 */
  aiko_star: () => ({
    onHit({ owner, target, def, hazards }) { if (isDirect(def) && fill(owner, 'aiko_sight', owner, 5)) strikeAt(hazards, owner, 'aiko_star', target.position); },
  }),
};
