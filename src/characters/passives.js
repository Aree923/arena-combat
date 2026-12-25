import { RESOURCE_RULES } from '../elements/elementDefinitions.js';
import { SKILLS } from '../skills/skillDefinitions.js';

const CHAIN_WINDOW = 2.5; // 秒；超過就重新計算連續命中

/**
 * 被動技能。每個被動是一組事件掛勾，由 PassiveSystem 呼叫：
 *   onHit({ owner, target, def, hazards })
 *   onHurt / onEvade / onDodge({ owner, hazards })
 *   update({ owner, dt })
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
};

/** 為雙方角色掛上屬性資源規則與專屬被動 */
export class PassiveSystem {
  constructor(events, characters, hazards) {
    this.entries = characters.map((owner) => ({
      owner,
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
      t.passive.onHurt?.({ owner: target });
    });
    events.on('evaded', ({ target }) => {
      const t = of(target);
      t.owner.resource.gain(t.rules.evade ?? 0);
      t.passive.onEvade?.({ owner: target, hazards });
    });
    events.on('dodged', ({ character }) => of(character).passive.onDodge?.({ owner: character, hazards }));
  }

  #hitGain({ owner, rules }, def) {
    if (def.derived) return 0; // 被動衍生的傷害不再產生資源
    if (def.slot) return rules.skill ?? 0;
    if (def.heavy) return rules.heavy ?? 0;
    return (rules.basic ?? 0) + (def === owner.weapon.attacks.at(-1) ? rules.combo ?? 0 : 0);
  }

  update(dt) {
    for (const { owner, rules, passive } of this.entries) {
      if (!owner.isAlive) continue;
      if (rules.move) owner.resource.gain(rules.move * dt * Math.min(1, Math.hypot(owner.velocity.x, owner.velocity.z) / 5));
      passive.update?.({ owner, dt });
    }
  }
}

export function createPassive(id) {
  const create = PASSIVES[id];
  if (!create) throw new Error(`Unknown passive: ${id}`);
  return create();
}
