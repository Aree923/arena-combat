import { describe, expect, it } from 'vitest';
import { BATTLE_COUNTDOWN, Countdown } from '../../src/core/Countdown.js';

const create = () => { const log = []; return { log, c: new Countdown({ onCount: (n) => log.push(n), onGo: () => log.push('go') }) }; };
const run = (c, seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) c.update(1 / 60); };

describe('開戰倒數', () => {
  it('依序數 3、2、1，每個數字一秒，然後開戰一次', () => {
    const { c, log } = create();
    c.start(BATTLE_COUNTDOWN);
    run(c, 0.9); expect(log).toEqual([3]);
    run(c, 1); expect(log).toEqual([3, 2]);
    run(c, 1); expect(log).toEqual([3, 2, 1]);
    expect(c.active).toBe(true);
    run(c, 2); expect(log).toEqual([3, 2, 1, 0, 'go']);
    expect(c.active).toBe(false);
  });
  it('畫面停頓不會跳過數字', () => {
    const { c, log } = create();
    c.start(3);
    for (let i = 0; i < 12; i++) c.update(5);
    expect(log).toEqual([3, 2, 1, 0, 'go']);
  });
  it('真人對戰：停在 1 等伺服器；斷線收起數字後可以重新數', () => {
    const { c, log } = create();
    c.wait(); run(c, 5); expect(log).toEqual([]);
    c.start(3, { hold: true }); run(c, 1.5);
    c.wait(); run(c, 5);
    c.start(3, { hold: true }); run(c, 9);
    expect(log).toEqual([3, 2, 0, 3, 2, 1]);
    expect(c.active).toBe(true);
    c.finish(); c.finish();
    expect(log).toEqual([3, 2, 0, 3, 2, 1, 0, 'go']);
  });
  it('離開對戰：取消後不會開戰', () => {
    const { c, log } = create();
    c.start(3); run(c, 1.5); c.cancel(); run(c, 5);
    expect(log).toEqual([3, 2, 0]);
  });
});
