import { Choreography } from './Choreography.js';
import { CrestMarks } from './CrestMarks.js';
import { getLook } from './skillLooks.js';

const HIT_GAP = 0.13; // 多段技能的命中編排最短間隔，避免蓋住對手

/** 每名角色、每一招自己的畫面：徽記展開 → 起手編排 → 施放 → 命中。資料在 skillLooks.js。 */
export class SkillSignature {
  #emit = 0;
  #time = 0;
  #released = new WeakSet();
  #lastHit = new Map();

  constructor(scene, events, views, emitter) {
    this.views = views;
    this.moves = new Choreography(emitter);
    this.crests = new CrestMarks(scene, views);
    events.on('skillReleased', (e) => this.#onReleased(e));
    events.on('hit', (e) => this.#onHit(e));
  }

  /** 專屬場景連起手與施放的徽記也自己演（顏色不同，疊在一起會亂） */
  #hushed(character, { id }) {
    const { model } = this.views.find((v) => v.character === character) ?? {};
    return Boolean(model?.stageHush && model.stageOwns.has(id));
  }

  #look({ config }, slot) {
    return getLook(config.id)[slot];
  }

  #onReleased({ character, skill }) {
    const { attack } = character;
    if (!skill.slot || skill.derived || !attack || this.#released.has(attack)) return; // 多段技能只在第一次施放時演出
    this.#released.add(attack);
    if (this.#hushed(character, skill)) return;
    const ultimate = skill.slot === 'ultimate';
    const size = Math.min(1.7, Math.max(0.85, (skill.radius ?? (ultimate ? 4.2 : 3)) / 3));
    this.moves.release(this.#look(character, skill.slot)[1], character, character.position, size);
  }

  #onHit({ attacker, target, direction, attack }) {
    if (!attack.slot || this.#time - (this.#lastHit.get(attacker) ?? -1) < HIT_GAP) return;
    const { model } = this.views.find((v) => v.character === attacker) ?? {};
    if (model?.stageOwns?.has(attack.id)) return; // 專屬場景自己演出
    this.#lastHit.set(attacker, this.#time);
    const name = this.#look(attacker, attack.slot)[2];
    this.moves.hit(name, attacker, target, direction);
    const finisher = attack.slot === 'ultimate' && attack.reaction === 'knockback';
    if (name === 'stamp' || finisher) this.crests.brand(attacker, target, finisher ? 1.25 : 0.85, finisher ? model?.crestLift : 0);
  }

  update(dt, camera) {
    this.#time += dt;
    this.moves.tick(dt);
    this.#emit += dt * 60;
    const bursts = Math.floor(this.#emit); // 粒子量與 FPS 無關
    this.#emit -= bursts;
    for (const { character, position } of this.views) {
      const { attack } = character;
      const def = attack?.def;
      if (!character.isAlive || !def?.slot || attack.elapsed >= def.windup || this.#hushed(character, def)) continue;
      const progress = attack.elapsed / def.windup;
      const ultimate = def.slot === 'ultimate';
      this.crests.draw(character, position, progress, ultimate ? 1.7 : 1.05);
      if (bursts) this.moves.cast(this.#look(character, def.slot)[0], character, position, progress, bursts, ultimate ? 1.5 : 1);
    }
    this.crests.update(dt, camera);
  }

  dispose() {
    this.crests.dispose();
  }
}
