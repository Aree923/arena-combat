import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { AnimationController } from '../../src/animation/AnimationController.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { Character } from '../../src/entities/Character.js';
import { AMY_ART, ELSA_ART, ETHAN_ART, PHIL_ART } from '../../src/models/artSpecs.js';
import { createSkeleton } from '../../src/models/skeleton.js';

const DT = 1 / 60;
const at = (bone) => bone.getWorldPosition(new THREE.Vector3());
const turned = (bone) => bone.getWorldQuaternion(new THREE.Quaternion());

const SHOOTERS = [
  ['雷羽・伊森', ETHAN_ART, { element: 'thunder', weapon: 'bow', gender: 'male' }],
  ['鳳羽・菲爾', PHIL_ART, { element: 'fire', weapon: 'bow', gender: 'female' }],
  ['水鏡・艾莎', ELSA_ART, { element: 'water', weapon: 'bow', gender: 'female' }],
  ['雨星・艾米', AMY_ART, { element: 'water', weapon: 'pistol', gender: 'female' }],
];
let ART, pick; // 目前測的角色

/** 只有骨架的角色，用真正的動畫控制器播放 */
function actor({ steps = true } = {}) {
  const character = new Character({ id: 'a', config: createCharacterConfig(pick), spawn: { x: 0, z: 0, yaw: 0 }, events: { emit() {} } });
  const { bones, root } = createSkeleton({ extra: ART.bones });
  const group = new THREE.Group().add(root);
  group.scale.setScalar(ART.scale);
  const model = { group, bones, flow: [], steps: steps && { ...ART.steps, scale: ART.scale }, createClips: (c, speed) => ART.createClips(c, { ...speed, scale: ART.scale }) };
  const animation = new AnimationController(model, character);
  const state = { current: C.IDLE, time: 0, is: (...s) => s.includes(state.current) };
  Object.defineProperty(character, 'state', { value: state });
  /** 每一幀：設定狀態與速度、更新動畫，並照速度移動整個人 */
  const step = (current, { def, elapsed, speed = 0, way = 0 }) => {
    state.current = current;
    character.attack = def ? { def, elapsed } : null;
    character.velocity = { x: Math.sin(way) * speed, y: 0, z: Math.cos(way) * speed };
    animation.update(DT);
    group.position.x += character.velocity.x * DT;
    group.position.z += character.velocity.z * DT;
    group.updateMatrixWorld(true);
  };
  const shoot = (def, options, visit) => { for (let t = 0; t < def.windup + def.active + def.recovery; t += DT) { step(C.ATTACKING, { def, elapsed: t, ...options }); visit?.(t); } };
  return { character, bones, group, step, shoot };
}
const ways = [0, 45, 90, 135, 180, -135, -90, -45].map((d) => [d, THREE.MathUtils.degToRad(d)]);

describe.each(SHOOTERS)('邊移動邊射擊：%s', (_who, art, choice) => {
  beforeEach(() => { [ART, pick] = [art, choice]; });

  it.each(ways)('往 %i 度走：雙腳輪流踏步，著地的腳幾乎不滑', (_, way) => {
    const { character, bones, shoot } = actor();
    const def = character.weapon.attacks[0];
    const speed = character.stats.moveSpeed * def.moveScale;
    shoot(def, { speed, way });
    let last = null;
    const slips = [];
    const lead = [];
    const visit = () => {
      const now = { L: at(bones.footL), R: at(bones.footR) };
      lead.push((now.L.x - now.R.x) * Math.sin(way) + (now.L.z - now.R.z) * Math.cos(way));
      // 支撐腳：腳踝較低的那一隻
      if (last) { const k = now.L.y < now.R.y ? 'L' : 'R'; slips.push(Math.hypot(now[k].x - last[k].x, now[k].z - last[k].z) / DT); }
      last = now;
    };
    for (let i = 0; i < 3; i++) shoot(def, { speed, way }, visit);
    expect(Math.max(...lead)).toBeGreaterThan(0.2);
    expect(Math.min(...lead)).toBeLessThan(-0.2);
    expect(slips.sort((a, b) => a - b)[slips.length >> 1]).toBeLessThan(speed * 0.35);
  });

  // 前 0.12 秒是從待機銜接到出手（AnimationController 的 SETTLE_TIME），箭都還沒離弦；之後必須在 1 度以內
  it('瞄準不受腳步影響：胸口與雙手的方向和站定時相同', () => {
    for (const [, way] of ways) {
      const [a, b] = [actor(), actor()];
      for (const def of a.character.weapon.attacks) {
        const still = [];
        a.shoot(def, {}, () => still.push(['chest', 'handL', 'handR', 'head'].map((n) => turned(a.bones[n]))));
        let i = 0;
        b.shoot(def, { speed: 2, way }, () => { ['chest', 'handL', 'handR', 'head'].forEach((n, k) => expect(THREE.MathUtils.radToDeg(turned(b.bones[n]).angleTo(still[i][k])), `${def.id} ${n}`).toBeLessThan(i * DT < 0.12 ? 2 : 1)); i += 1; });
      }
    }
  });

  it('走路中出手、射完繼續走，腳都不會突然跳開', () => {
    const { character, bones, group, step, shoot } = actor();
    const def = character.weapon.attacks[0];
    let last = null;
    const visit = () => {
      const now = ['footL', 'footR'].map((n) => at(bones[n]).sub(group.position));
      if (last) now.forEach((p, i) => expect(p.distanceTo(last[i])).toBeLessThan(0.16)); // 跑步時擺動腳一格最多約 0.14
      last = now;
    };
    for (let i = 0; i < 60; i++) { step(C.MOVING, { speed: 4.5 }); if (i > 30) visit(); }
    shoot(def, { speed: 2.3 }, visit);
    for (let i = 0; i < 40; i++) { step(C.MOVING, { speed: 4.5 }); visit(); }
    shoot(def, { speed: 2.3 }, visit);
    shoot(def, {}, visit); // 停下來繼續射
  });

  it.each([[90, -90], [-90, 90], [0, 180], [45, -135], [90, 180]])('邊射邊從 %i 度改往 %i 度：腳不會突然跳開', (from, to) => {
    const { character, bones, group, shoot } = actor();
    const def = character.weapon.attacks[0];
    const options = { speed: character.stats.moveSpeed * def.moveScale, way: THREE.MathUtils.degToRad(from) };
    shoot(def, options);
    let last = null;
    const jumps = [];
    shoot(def, options, (t) => {
      const now = ['footL', 'footR'].map((n) => at(bones[n]).sub(group.position));
      if (last) now.forEach((p, i) => jumps.push(p.distanceTo(last[i])));
      last = now;
      if (t > 0.1) options.way = THREE.MathUtils.degToRad(to);
    });
    expect(Math.max(...jumps)).toBeLessThan(0.16);
  });

  it('站著射箭與原本的動作完全相同', () => {
    const [a, b] = [actor(), actor({ steps: false })];
    for (const def of a.character.weapon.attacks) {
      const want = [];
      b.shoot(def, {}, () => want.push(Object.values(b.bones).map((x) => x.quaternion.toArray())));
      let i = 0;
      a.shoot(def, {}, () => expect(Object.values(a.bones).map((x) => x.quaternion.toArray())).toEqual(want[i++]));
    }
  });
});
