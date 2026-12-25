import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FighterSpacing } from '../../src/animation/BodyClearance.js';
import { TIME } from '../../src/config/gameConfig.js';
import { CharacterView } from '../../src/entities/CharacterView.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { addAI, createBattle, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
const degrees = THREE.MathUtils.radToDeg;

function stage(player, enemy) {
  const sim = createBattle({ player, enemy });
  const scene = new THREE.Scene();
  const views = sim.characters.map((c) => new CharacterView(c, scene));
  const spacing = new FighterSpacing(...views);
  const draw = () => { for (const v of views) v.update(TIME.step, 1); spacing.update(TIME.step); };
  const rest = (seconds) => run(sim, seconds, () => { for (const c of sim.characters) setCommand(c); draw(); });
  const pose = () => views.map((v) => Object.fromEntries(Object.entries(v.model.bones).filter(([n]) => !/tail|pony/.test(n)).map(([n, b]) => [n, b.quaternion.clone()])));
  return { sim, views, draw, rest, pose };
}

describe('姿勢不會隨時間累積誤差', () => {
  it.each([
    [{ weapon: 'daggers', element: 'wind' }, { weapon: 'axe', element: 'physical' }],
    [{ weapon: 'sword', element: 'fire', gender: 'male' }, { weapon: 'bow', element: 'thunder', gender: 'male' }],
    [{ weapon: 'greatsword', element: 'earth', gender: 'male' }, { weapon: 'pistol', element: 'water' }],
  ])('對戰 90 秒，每次停下來頭與身體都回到開場的待機姿勢 %#', (player, enemy) => {
    const { sim, views, rest, draw, pose } = stage(player, enemy);
    rest(2);
    const start = pose();
    for (let round = 0; round < 3; round++) {
      addAI(sim, sim.player, sim.enemy, round + 1);
      addAI(sim, sim.enemy, sim.player, round + 11);
      run(sim, 30, () => { for (const c of sim.characters) c.hp = 2000; draw(); });
      sim.controllers.length = 0;
      rest(3); // 讓施放中的招式結束
      sim.combat.hazards.clear(); // 清掉場上殘留的技能，否則角色仍在受擊
      rest(4);
      expect(views.map((v) => v.animation.current)).toEqual(['idle', 'idle']);
      pose().forEach((now, k) => { for (const [name, q] of Object.entries(now)) expect(degrees(q.angleTo(start[k][name])), `${name} 第 ${round + 1} 輪`).toBeLessThan(9); });
    }
    sim.dispose();
  });
  it('持續側移繞圈時，頭部維持面向對手', () => {
    const { sim, views, draw } = stage({ weapon: 'sword' }, {});
    const [head, body] = [new THREE.Quaternion(), new THREE.Quaternion()];
    let worst = 0;
    run(sim, 20, (i) => {
      const { player: a, enemy: b } = sim;
      const [x, z] = [b.position.x - a.position.x, b.position.z - a.position.z];
      const d = Math.hypot(x, z);
      setCommand(a, { moveX: z / d, moveZ: -x / d, faceYaw: Math.atan2(x, z) });
      draw();
      if (i < 60) return;
      views[0].model.bones.head.getWorldQuaternion(head);
      views[0].model.group.getWorldQuaternion(body);
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(head.premultiply(body.invert()));
      worst = Math.max(worst, Math.abs(degrees(Math.atan2(f.x, f.z))));
    });
    expect(worst).toBeLessThan(35);
    sim.dispose();
  });
  it('往後偏右閃避、落地後往左側移再停下，頭仍朝正前方', () => {
    const { sim, views, draw, rest } = stage({ weapon: 'axe', element: 'physical' }, {});
    for (let round = 0; round < 3; round++) {
      run(sim, 0.85, (i) => {
        const { player: a, enemy: b } = sim;
        const facing = Math.atan2(b.position.x - a.position.x, b.position.z - a.position.z);
        const heading = facing + (i === 0 ? 2.97 : -1.7);
        setCommand(a, { moveX: Math.sin(heading), moveZ: Math.cos(heading), faceYaw: facing, dodge: i === 0 });
        draw();
      });
      rest(1.4);
      const [head, body] = [new THREE.Quaternion(), new THREE.Quaternion()];
      views[0].model.bones.head.getWorldQuaternion(head);
      views[0].model.group.getWorldQuaternion(body);
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(head.premultiply(body.invert()));
      expect(Math.abs(degrees(Math.atan2(f.x, f.z))), `第 ${round + 1} 次`).toBeLessThan(5);
    }
    sim.dispose();
  });
});
