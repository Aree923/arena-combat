import { RESOURCE_RULES } from '../elements/elementDefinitions.js';
import { horizontalDistance } from '../core/math.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { FIRE_PASSIVES } from './firePassives.js';
import { ROSTER_PASSIVES } from './rosterPassives.js';
import { hypot } from '../core/exactMath.js';

const CHAIN_WINDOW = 2.5; // 秒；超過就重新計算連續命中

/**
 * 被動技能。每個被動是一組事件掛勾，由 PassiveSystem 呼叫：
 *   onHit({ owner, target, def, hazards })
 *   onHurt / onEvade / onDodge / onStagger({ owner, foe, hazards })
 *   onRelease({ owner, foe, attack, index, hazards })   每次放出投射物、打擊或範圍的瞬間
 *   update({ owner, foe, hazards, dt })   可寫入 owner.bonus（傷害與削韌倍率）
 * 只能透過角色與戰場的公開方法作用，不改動核心戰鬥程式。
 */
const PASSIVES = {
  /** 19 焰心・阿爾 */
  ember_heart: () => {
    let chain = 0;
    let timer = 0;
    return {
      onHit({ owner, target, def, hazards }) {
        chain = timer > 0 ? chain + 1 : 1;
        timer = CHAIN_WINDOW;
        owner.resource.gain(Math.min(8, (chain - 1) * 2));
        const finisher = def === owner.weapon.attacks.at(-1);
        if (finisher && owner.status.has('ember_edge') && target.isAlive) {
          hazards.spawnStrike(owner, SKILLS.ember_burst, target.position);
        }
      },
      onHurt() {
        chain = 0;
      },
      /** 閃避特色「焰步」：起步處留下火焰 */
      onDodge({ owner, hazards }) {
        hazards.spawnZone(owner, SKILLS.ember_step, owner.position);
      },
      update({ dt }) {
        timer = Math.max(0, timer - dt);
      },
    };
  },

  /** 08 雷羽・伊森：箭矢疊雷印，傳雷箭消耗雷印引發傳導 */
  thunder_mark: () => ({
    onHit({ owner, target, def, hazards }) {
      if (!target.isAlive) return;
      if (def.id === 'ethan_chain') {
        const bolts = target.status.remove('thunder_mark') + 1;
        const arc = SKILLS.ethan_arc;
        for (let i = 0; i < bolts; i++) {
          hazards.spawnStrike(owner, { ...arc, strike: { ...arc.strike, delay: arc.strike.delay + i * 0.17 } }, target.position);
        }
      } else if (!def.derived || def.id === 'ethan_bolt') target.status.apply('thunder_mark', owner);
    },
    onEvade({ owner, foe }) {
      if (foe.isAlive) foe.status.apply('thunder_mark', owner);
    },
  }),

  /** 27 山嶽・多恩：血量充足時更強；閃避特色「踏岩」起步踏出震波 */
  mountain_heart: () => ({
    onDodge({ owner, hazards }) {
      hazards.spawnStrike(owner, SKILLS.dorn_step, owner.position);
    },
    update({ owner }) {
      const steady = owner.hp > owner.stats.maxHp * 0.6;
      owner.bonus.damage = steady ? 1.12 : 1;
      owner.bonus.poise = steady ? 1.3 : 1;
    },
  }),

  /** 40 幻風・莉絲：閃避後的下一次普攻由風影追擊 */
  wind_shadow: () => {
    let echoes = 1;
    return {
      onDodge({ owner }) {
        echoes = 1;
        owner.status.apply('wind_shadow', owner);
      },
      onEvade() {
        echoes = 2;
      },
      onHit({ owner, target, def, hazards }) {
        if (def.slot || !owner.status.has('wind_shadow') || !target.isAlive) return;
        owner.status.remove('wind_shadow');
        const shadow = SKILLS.lise_shadow;
        for (let i = 0; i < echoes; i++) {
          hazards.spawnStrike(owner, { ...shadow, strike: { ...shadow.strike, delay: shadow.strike.delay + i * 0.14 } }, target.position);
        }
      },
    };
  },

  /** 53 雨星・艾米：在自己的水域中傷害提高；閃避特色「滑水」留下水窪 */
  rain_domain: () => ({
    onDodge({ owner, hazards }) {
      hazards.spawnZone(owner, SKILLS.amy_puddle, owner.position);
    },
    update({ owner, foe, hazards }) {
      const inside = (z) => z.owner === owner && [owner, foe].some((c) => horizontalDistance(z.position, c.position) <= z.radius);
      owner.bonus.damage = hazards.zones.some(inside) ? 1.2 : 1;
    },
  }),

  /** 72 戰歌・蕾雅：重攻擊大量累積戰意，戰意高時更容易打出失衡 */
  war_song: () => ({
    onHit({ owner, def }) {
      if (def.heavy) owner.resource.gain(18);
    },
    update({ owner }) {
      owner.bonus.poise = owner.resource.value >= 50 ? 1.25 : 1;
    },
  }),
  ...FIRE_PASSIVES,
  ...ROSTER_PASSIVES,
};

/** 為雙方角色掛上屬性資源規則與專屬被動 */
export class PassiveSystem {
  constructor(events, characters, hazards) {
    this.hazards = hazards;
    this.entries = characters.map((owner) => ({
      owner,
      foe: characters.find((c) => c !== owner),
      rules: RESOURCE_RULES[owner.config.element],
      passive: owner.config.passive ? createPassive(owner.config.passive.id) : {},
    }));
    const of = (character) => this.entries.find((e) => e.owner === character);
    events.on('hit', ({ attacker, target, attack: def }) => {
      const a = of(attacker);
      a.owner.resource.gain(this.#hitGain(a, def));
      a.passive.onHit?.({ owner: attacker, target, def, hazards });
      const t = of(target);
      t.owner.resource.gain(t.rules.hurt ?? 0);
      t.passive.onHurt?.({ owner: target, foe: t.foe, hazards, def });
    });
    events.on('evaded', ({ target }) => {
      const t = of(target);
      t.owner.resource.gain(t.rules.evade ?? 0);
      t.passive.onEvade?.({ owner: target, foe: t.foe, hazards });
    });
    events.on('released', ({ character, attack, index }) => of(character).passive.onRelease?.({ owner: character, foe: of(character).foe, attack, index, hazards }));
    events.on('staggered', ({ attacker, target }) => of(attacker).passive.onStagger?.({ owner: attacker, foe: target, hazards }));
    events.on('dodged', ({ character }) => of(character).passive.onDodge?.({ owner: character, foe: of(character).foe, hazards }));
  }

  #hitGain({ owner, rules }, def) {
    if (def.derived) return 0; // 被動衍生的傷害不再產生資源
    if (def.slot) return rules.skill ?? 0;
    if (def.heavy) return rules.heavy ?? 0;
    return (rules.basic ?? 0) + (def === owner.weapon.attacks.at(-1) ? rules.combo ?? 0 : 0);
  }

  update(dt) {
    for (const { owner, foe, rules, passive } of this.entries) {
      if (!owner.isAlive) continue;
      if (rules.move) owner.resource.gain(rules.move * dt * Math.min(1, hypot(owner.velocity.x, owner.velocity.z) / 5));
      passive.update?.({ owner, foe, hazards: this.hazards, dt });
    }
  }
}

export function createPassive(id) {
  const create = PASSIVES[id];
  if (!create) throw new Error(`Unknown passive: ${id}`);
  return create();
}
