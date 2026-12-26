import { horizontalDistance } from '../core/math.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { hypot } from '../core/exactMath.js';

const isBasic = (def) => !def.slot && !def.heavy;
const isFinisher = (owner, def) => def === owner.weapon.attacks.at(-1);

/** 依層數接連引爆：每層一次，間隔固定 */
function chainBurst(hazards, owner, target, id, count, interval, power = 1) {
  const def = SKILLS[id];
  for (let i = 0; i < count; i++) {
    hazards.spawnStrike(owner, { ...def, multiplier: def.multiplier * power, strike: { ...def.strike, delay: def.strike.delay + i * interval } }, target.position);
  }
}

/** 火屬性角色的被動。介面說明見 passives.js */
export const FIRE_PASSIVES = {
  /** 20 索恩：蓄力箭依蓄力程度爆炸；閃避後的下一箭必定爆炸 */
  fire_hunter: () => ({
    onHit({ owner, target, def, hazards }) {
      const pop = SKILLS.thorne_pop;
      if (def.heavy) {
        const charge = def.charge ?? 0;
        hazards.spawnStrike(owner, { ...pop, multiplier: 0.3 + 0.55 * charge, strike: { ...pop.strike, radius: 1.3 + 1.7 * charge } }, target.position);
      } else if (isBasic(def) && owner.status.has('hunter')) {
        owner.status.remove('hunter');
        hazards.spawnStrike(owner, pop, target.position);
      }
    },
    onDodge({ owner }) {
      owner.status.apply('hunter', owner);
    },
  }),

  /** 21 德洛：重擊累積熔核，滿三層後由連段終結技迸裂 */
  molten_core: () => ({
    onHit({ owner, target, def, hazards }) {
      if (isFinisher(owner, def) && owner.status.stacks('molten') >= 3) {
        owner.status.remove('molten');
        hazards.spawnStrike(owner, SKILLS.delo_core, target.position);
      } else if (def.heavy || (!def.derived && def.poise >= 38)) owner.status.apply('molten', owner);
    },
  }),

  /** 22 卡洛：普攻與殘影疊燼痕；引燼與終燼一次引爆 */
  cinder_mark: () => ({
    onHit({ owner, target, def, hazards }) {
      if (def.id === 'calo_ignite' || def.id === 'calo_end') {
        chainBurst(hazards, owner, target, 'calo_pop', target.status.remove('cinder'), 0.09);
      } else if (isBasic(def) && target.isAlive) target.status.apply('cinder', owner);
    },
  }),

  /** 23 雷恩：熱能六成以上時過熱增傷；移動會散熱 */
  solar_heat: () => ({
    update({ owner, dt }) {
      const speed = hypot(owner.velocity.x, owner.velocity.z);
      if (!owner.attack) owner.resource.gain(-3.5 * dt * Math.min(1, speed / 5));
      owner.bonus.damage = owner.resource.value >= 60 ? 1.18 : 1;
    },
  }),

  /** 24 布魯克：重擊與終結技留下烙印，與燃燒同時跳動 */
  inferno_brand: () => ({
    onHit({ owner, target, def }) {
      if (target.isAlive && (def.heavy || isFinisher(owner, def))) target.status.apply('brand', owner);
    },
  }),

  /** 55 艾娜：焰紋逐次引爆；熱能足夠時，整套連段以火柱收尾 */
  crimson_pride: () => ({
    onHit({ owner, target, def, hazards }) {
      if (!isBasic(def)) return;
      const left = owner.status.stacks('blaze');
      if (left > 0) {
        owner.status.consume('blaze');
        hazards.spawnStrike(owner, SKILLS.aina_spark, target.position);
      }
      if (isFinisher(owner, def) && owner.resource.canSpend(40)) {
        owner.resource.drain(40);
        hazards.spawnStrike(owner, SKILLS.aina_pillar, target.position);
      }
    },
  }),

  /** 56 菲爾：蓄力箭留下火場；HP 首次低於三成時浴火重生（每場一次） */
  phoenix_ember: () => {
    let reborn = false;
    return {
      onHit({ owner, target, def, hazards }) {
        if (!def.heavy) return;
        const ash = SKILLS.phil_ash;
        const charge = def.charge ?? 0;
        hazards.spawnZone(owner, { ...ash, zone: { ...ash.zone, radius: 1.3 + 1.5 * charge, duration: 2.4 + 1.2 * charge } }, target.position);
      },
      update({ owner, hazards }) {
        if (reborn || owner.hp > owner.stats.maxHp * 0.3) return;
        reborn = true;
        owner.heal(owner.stats.maxHp * 0.1);
        owner.status.apply('rekindle', owner);
        hazards.spawnStrike(owner, SKILLS.phil_rebirth, owner.position);
      },
    };
  },

  /** 57 薇恩：重擊命中或閃避成功時點亮日輪，灼傷身邊的對手 */
  sun_crest: () => {
    const light = (owner, hazards) => {
      const wheel = hazards.zones.find((z) => z.owner === owner && z.def.id === 'vayne_wheel');
      if (wheel) wheel.remaining = wheel.def.zone.duration;
      else hazards.spawnZone(owner, SKILLS.vayne_wheel, owner.position);
    };
    return {
      onHit({ owner, def, hazards }) {
        if (def.heavy || isFinisher(owner, def)) light(owner, hazards);
      },
      onEvade({ owner, hazards }) {
        light(owner, hazards);
      },
    };
  },

  /** 58 莉娜：每命中兩次疊一層舞步，每層加快出招；被擊退會亂掉 */
  fire_steps: () => {
    let beat = 0;
    return {
      onHit({ owner, def }) {
        if (def.derived) return;
        beat += 1;
        if (beat % 2 === 0) owner.status.apply('tempo', owner);
      },
      onHurt({ owner, def }) {
        if (def.reaction === 'knockback') owner.status.remove('tempo');
      },
      update({ owner }) {
        owner.stats.attackSpeed = 1 + owner.status.stacks('tempo') * 0.05;
      },
    };
  },

  /** 59 艾薇：連續命中校準準星，每層傷害提高；三秒沒命中就重來 */
  calibration: () => ({
    onHit({ owner, def }) {
      if (!def.derived) owner.status.apply('calibrated', owner);
    },
    update({ owner }) {
      owner.bonus.damage = 1 + owner.status.stacks('calibrated') * 0.03;
    },
  }),

  /** 60 芮卡：重擊與終結技採到熔晶（最多三顆），火山地裂命中時全部引爆 */
  magma_miner: () => ({
    onHit({ owner, target, def, hazards }) {
      if (def.id === 'rika_fissure') chainBurst(hazards, owner, target, 'rika_shard', owner.status.remove('magma'), 0.16);
      else if (def.heavy || isFinisher(owner, def)) owner.status.apply('magma', owner);
    },
    /** 帶著熔晶時重量增加，貼身對手更容易被削韌 */
    update({ owner, foe }) {
      owner.bonus.poise = owner.status.has('magma') && horizontalDistance(owner.position, foe.position) < 3 ? 1.12 : 1;
    },
  }),
};
