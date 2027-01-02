import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
const { reel, ai } = SKILLS.nata_q;
/** 娜塔在 distance 公尺外施放 Q；回傳每一步的距離與命中紀錄 */
const pulled = (distance, { command = () => ({}), before, seconds = 1.5 } = {}) => {
  const sim = createBattle({ player: { element: 'water', weapon: 'greatsword', gender: 'female' } });
  const { player, enemy } = sim;
  place(sim, player, 0, -4, 0);
  place(sim, enemy, 0, distance - 4, Math.PI);
  enemy.hp = enemy.stats.maxHp = 1e6;
  before?.(sim);
  const hits = [], gaps = [];
  sim.events.on('hit', ({ attack }) => hits.push(attack.id));
  run(sim, seconds, (i) => {
    setCommand(player, { skill1: i === 0 });
    setCommand(enemy, command(i));
    gaps.push(Math.hypot(enemy.position.x - player.position.x, enemy.position.z - player.position.z));
  });
  sim.dispose();
  return { hits, gaps, end: gaps.at(-1) };
};

describe('水壓牽引：把人拉到面前', () => {
  it('不論打中時多遠，都停在面前同一個位置，途中不會被往外推', () => {
    for (let d = 2; d <= 8; d += 0.25) {
      const { hits, gaps, end } = pulled(d);
      expect(hits, `${d}`).toEqual(['nata_q']);
      expect(end, `${d}`).toBeCloseTo(reel, 1);
      expect(Math.max(...gaps), `${d}`).toBeLessThan(d + 0.05);
    }
  });
  it('已經比停止的位置更近時不會移動', () => {
    expect(pulled(1.4).end).toBeCloseTo(1.4, 1);
  });
  it('閃避躲得掉，不會被拉', () => {
    for (const d of [3, 5, ai[1]]) expect(pulled(d, { command: (i) => ({ moveZ: 1, dodge: i === 20 }) }).hits, `${d}`).toEqual([]);
  });
  it('霸體中只受傷，不會被拉走', () => {
    const { hits, end } = pulled(5, { before: ({ enemy }) => enemy.status.apply('resolve', enemy), seconds: 0.9 });
    expect(hits).toEqual(['nata_q']);
    expect(end).toBeCloseTo(5, 1);
  });
  it('水壓疊滿時，四次壓潰都落在被拉到的位置上', () => {
    for (const d of [2, 4, 6, 8]) {
      const { hits, end } = pulled(d, { before: ({ player, enemy }) => { for (let i = 0; i < 4; i++) enemy.status.apply('nata_depth', player); }, seconds: 2.2 });
      expect(hits.filter((id) => id === 'nata_crush'), `${d}`).toHaveLength(4);
      expect(end, `${d}`).toBeLessThan(3.1); // 普攻搆得到
    }
  });
});
