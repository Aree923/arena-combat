import { beforeAll, describe, expect, it } from 'vitest';
import { FixedStepAccumulator } from '../../src/core/GameLoop.js';
import { GAME_STATE as G, GameState } from '../../src/core/GameState.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { addAI, createBattle, run } from '../helpers.js';

beforeAll(initPhysics);

describe('遊戲流程狀態', () => {
  it('完整流程可走通', () => {
    const s = new GameState();
    for (const next of [G.LOADING, G.BATTLE, G.PAUSED, G.BATTLE, G.VICTORY, G.LOADING, G.BATTLE, G.DEFEAT, G.MENU]) {
      expect(s.change(next)).toBe(true);
    }
  });
  it('拒絕不合法的切換', () => {
    const s = new GameState();
    expect(s.change(G.PAUSED)).toBe(false);
    expect(s.change(G.VICTORY)).toBe(false);
    expect(s.current).toBe(G.MENU);
  });
});

describe('時間步長', () => {
  it('卡頓後不會爆量追趕', () => {
    const acc = new FixedStepAccumulator();
    let n = 0;
    acc.advance(5, () => (n += 1));
    expect(n).toBeLessThanOrEqual(6);
  });
});

describe('整場對戰', () => {
  it('AI 對 AI 一定會分出勝負，且過程無異常數值', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const sim = createBattle();
      addAI(sim, sim.player, sim.enemy, seed);
      addAI(sim, sim.enemy, sim.player, seed + 100);
      let guard = 0;
      while (!sim.outcome && guard++ < 60 * 180) {
        sim.step(1 / 60);
        for (const c of sim.characters) {
          if (!Number.isFinite(c.position.x + c.position.y + c.position.z)) throw new Error('NaN position');
        }
      }
      expect(sim.outcome).not.toBeNull();
      sim.dispose();
    }
  });
  it('反覆建立與釋放戰鬥，每次都從初始狀態開始', () => {
    for (let i = 0; i < 10; i++) {
      const sim = createBattle();
      expect(sim.player.hp).toBe(1000);
      expect(sim.elapsed).toBe(0);
      addAI(sim, sim.enemy, sim.player, i);
      run(sim, 4);
      sim.dispose();
    }
  });
});
