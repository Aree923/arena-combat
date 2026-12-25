/**
 * 穿模稽核：用真實 AI 對戰與真實動畫姿勢，逐幀量測身體體積的穿入深度（公分）。
 * 用法：node tools/clipAudit.mjs [每場秒數] [melee|ai] [own|屬性]；own 只測專屬角色，填屬性（例如 fire）則只測該屬性，每人配三名對手；melee 為其中一方貼身連打，模擬玩家打法
 */
import * as THREE from 'three';
import { BattleSimulation } from '../src/combat/BattleSimulation.js';
import { allChoices, createCharacterConfig } from '../src/characters/characterFactory.js';
import { AIController } from '../src/controllers/AIController.js';
import { DIFFICULTY } from '../src/ai/difficultyProfiles.js';
import { createRng } from '../src/core/math.js';
import { createCommand } from '../src/entities/Character.js';
import { FighterSpacing } from '../src/animation/BodyClearance.js';
import { CharacterView } from '../src/entities/CharacterView.js';
import { BLADES, SOLE, closestPoints, createBodyVolumes, updateBodyVolumes } from '../src/models/bodyVolumes.js';
import { initPhysics } from '../src/physics/PhysicsWorld.js';

await initPhysics();
const seconds = +(process.argv[2] ?? 25);
const melee = process.argv[3] === 'melee';
const scope = process.argv[4]; // own 或屬性名稱
const pairs = [];
const all = allChoices();
if (scope) {
  const own = all.filter((c) => createCharacterConfig(c).exclusive);
  const mine = scope === 'own' ? own : own.filter((c) => c.element === scope);
  for (const [i, p] of mine.entries()) for (const k of [1, 5, 9]) pairs.push([p, own[(own.indexOf(p) + k + i % 2) % own.length]]);
} else for (let i = 0; i < all.length; i += 3) pairs.push([all[i], all[(i * 7 + 11) % all.length]]);

const a = new THREE.Vector3(), b = new THREE.Vector3();
const blade = new Map(), rest = new Map(), floor = new Map(), flowing = new Map(), near = new Map(); let bladeFrames = 0, restFrames = 0, floorFrames = 0, flowFrames = 0;
const body = new Map(), self = new Map(), cloth = new Map(), dead = [];
const note = (map, key, depth) => { const m = map.get(key) ?? { n: 0, max: 0, sum: 0 }; m.n += 1; m.max = Math.max(m.max, depth); m.sum += depth; map.set(key, m); };
let shiftJump = 0, lastShift = 0, jumps = 0, worstJump = 0, frames = 0, touching = 0, deep = 0, clothFrames = 0, selfFrames = 0, distances = [];
const SELF = [['fore', 'chest'], ['fore', 'pelvis'], ['fore', 'head'], ['hand', 'chest'], ['hand', 'pelvis'], ['hand', 'head'], ['hand', 'thighL'], ['hand', 'thighR'], ['armL', 'head'], ['armR', 'head']];

for (const [index, [one, two]] of pairs.entries()) {
  const sim = new BattleSimulation({ playerConfig: createCharacterConfig(one), enemyConfig: createCharacterConfig({ ...two, rival: true }) });
  if (melee) sim.controllers.push({ update() {
    const { player: me, enemy: foe } = sim;
    const [x, z] = [foe.position.x - me.position.x, foe.position.z - me.position.z];
    const d = Math.hypot(x, z) || 1;
    Object.assign(me.command, createCommand(), { moveX: x / d, moveZ: z / d, faceYaw: Math.atan2(x, z), attack: d < 2.2 });
  } });
  for (const [c, t, s] of melee ? [[sim.enemy, sim.player, 2]] : [[sim.player, sim.enemy, 1], [sim.enemy, sim.player, 2]]) sim.controllers.push(new AIController({ character: c, target: t, profile: DIFFICULTY.normal, hazards: sim.combat.hazards, random: createRng(index * 10 + s) }));
  const scene = new THREE.Scene();
  const views = sim.characters.map((c) => new CharacterView(c, scene));
  const spacing = new FighterSpacing(...views);
  const volumes = views.map((v) => createBodyVolumes(v.model.bones));
  const last = {};
  for (let f = 0; f < seconds * 60; f++) {
    sim.step(1 / 60);
    if (!sim.outcome) for (const c of sim.characters) c.hp = Math.max(c.hp, 500);
    for (const v of views) v.update(1 / 60, 1);
    spacing.update(1 / 60);
    shiftJump = Math.max(shiftJump, Math.abs(spacing.shift - lastShift)); lastShift = spacing.shift;
    scene.updateMatrixWorld(true);
    volumes.forEach(updateBodyVolumes);
    frames += 1;
    const names = views.map((v) => v.animation.current);
    distances.push(Math.hypot(sim.player.position.x - sim.enemy.position.x, sim.player.position.z - sim.enemy.position.z));
    if (distances.at(-1) < 0.95) note(near, names.join(' × ') + ` 牆距 ${(13 - Math.max(Math.hypot(sim.player.position.x, sim.player.position.z), Math.hypot(sim.enemy.position.x, sim.enemy.position.z))).toFixed(1)} 高度差 ${Math.abs(sim.player.position.y - sim.enemy.position.y).toFixed(1)}`, 1 - distances.at(-1));
    let worst = 0, label = '';
    for (const u of volumes[0]) for (const w of volumes[1]) { const d = u.radius + w.radius - closestPoints(u.p, u.q, w.p, w.q, a, b); if (d > worst) { worst = d; label = `${u.name}–${w.name}`; } }
    if (worst > 0.02) { touching += 1; note(body, names.slice().sort().join(' × '), worst); }
    if (worst > 0.06) deep += 1;
    views.forEach((v, k) => { // 抖動：同一動作中，骨節單幀轉動過大
      for (const n of ['tailL', 'tailR', 'tailL3', 'tailR3', 'thighL', 'thighR', 'shinL', 'shinR', 'armL', 'armR']) {
        const q = v.model.bones[n].quaternion, key = `${k}${n}`, old = last[key];
        if (old && old.clip === v.animation.current && sim.hitStop <= 0 && !n.startsWith('arm')) { const j = old.q.angleTo(q); worstJump = Math.max(worstJump, j); if (j > 0.35) jumps += 1; }
        last[key] = { q: q.clone(), clip: v.animation.current };
      }
    });
    views.forEach((v, k) => {
      const find = (n) => volumes[k].find((x) => x.name === n);
      let bad = 0;
      for (const [limb, part] of SELF) for (const s of limb.length > 4 || /[LR]$/.test(limb) ? [''] : ['L', 'R']) {
        const u = find(limb + s), w = find(part); const d = u.radius + w.radius - closestPoints(u.p, u.q, w.p, w.q, a, b);
        if (d > 0.03) { bad = 1; note(self, `${v.character.weapon.id}/${v.animation.current} ${limb}${s}–${part}`, d); }
      }
      selfFrames += bad;
      let cut = 0;
      for (const [s, from, to] of BLADES[v.character.weapon.id]) {
        const m = v.model.bones[`hand${s}`].matrixWorld;
        const [p, q] = [new THREE.Vector3(...from).applyMatrix4(m), new THREE.Vector3(...to).applyMatrix4(m)];
        for (const w of volumes[k]) { if (/arm|fore|hand/.test(w.name)) continue; const d = w.radius - closestPoints(p, q, w.p, w.q, a, b); if (d > 0.01) { cut = 1; note(blade, `${v.character.weapon.id}/${v.animation.current} ${s}–${w.name}`, d); } }
      }
      bladeFrames += cut;
      let sunk = 0;
      if (v.animation.current !== 'defeated') for (const s of ['L', 'R']) {
        const m = v.model.bones[`foot${s}`].matrixWorld;
        const low = -Math.min(...SOLE.map((o) => new THREE.Vector3(...o).applyMatrix4(m).y));
        if (low > 0.02) { sunk = 1; note(floor, `${v.character.weapon.id}/${v.animation.current} foot${s}`, low); }
      }
      floorFrames += sunk;
      if (!v.character.attack) { // 沒有出招時，武器不該插在對手身上
        let stuck = 0;
        for (const [s, from, to] of BLADES[v.character.weapon.id]) {
          const m = v.model.bones[`hand${s}`].matrixWorld;
          const [p, q] = [new THREE.Vector3(...from).applyMatrix4(m), new THREE.Vector3(...to).applyMatrix4(m)];
          for (const w of volumes[1 - k]) { const d = w.radius - closestPoints(p, q, w.p, w.q, a, b); if (d > 0.01) { stuck = 1; note(rest, `${v.character.weapon.id}/${v.animation.current}–${w.name}`, d); } }
        }
        restFrames += stuck;
      }
      let hit = 0;
      const { bones } = v.model;
      for (const s of ['L', 'R']) {
        const chain = [`tail${s}`, `tail${s}2`, `tail${s}3`].map((n) => bones[n].getWorldPosition(new THREE.Vector3()));
        chain.push(new THREE.Vector3(0, -0.16, -0.035).applyMatrix4(bones[`tail${s}3`].matrixWorld));
        for (let i = 1; i < 4; i++) for (const n of ['thighL', 'thighR', 'shinL', 'shinR']) {
          const w = find(n); const d = w.radius + 0.012 - closestPoints(chain[i - 1], chain[i], w.p, w.q, a, b);
          if (d > 0.015) { hit = 1; note(cloth, `${v.animation.current} tail${s}${i} ${n}`, d); }
        }
      }
      clothFrames += hit;
      let mane = 0;
      for (const { names, tip, avoid } of v.clearance.cloth.slice(2)) {
        const line = names.map((n) => bones[n].getWorldPosition(new THREE.Vector3()));
        line.push(tip.clone().applyMatrix4(bones[names.at(-1)].matrixWorld));
        for (let i = 1; i < line.length; i++) for (const w of avoid) { const d = w.radius - closestPoints(line[i - 1], line[i], w.p, w.q, a, b); if (d > 0.01) { mane = 1; note(flowing, `${names[i - 1]} ${w.name} ${v.animation.current}`, d); } }
      }
      flowFrames += mane;
    });
  }
  views.forEach((v) => v.dispose()); sim.dispose();
}
const pct = (n, m) => `${((n / m) * 100).toFixed(1)}%`;
const top = (map, n = 12) => [...map].sort((x, y) => y[1].sum - x[1].sum).slice(0, n).map(([k, v]) => `  ${k}  ${v.n} 幀  最深 ${(v.max * 100).toFixed(1)} cm`).join('\n');
distances.sort((x, y) => x - y);
console.log(`${pairs.length} 場、${frames} 幀；距離 最近 ${distances[0].toFixed(2)}，5% ${distances[Math.floor(frames * 0.05)].toFixed(2)}，中位 ${distances[Math.floor(frames / 2)].toFixed(2)} m`);
console.log(`兩人身體互穿 >2cm：${pct(touching, frames)}；>6cm：${pct(deep, frames)}\n${top(body)}`);
console.log(`手臂穿過自己 >3cm：${pct(selfFrames, frames * 2)}\n${top(self, 24)}`);
console.log(`衣襬穿過腿 >1.5cm：${pct(clothFrames, frames * 2)}\n${top(cloth)}`);
console.log(`衣襬與雙腿單幀轉動 >20°：${pct(jumps, frames * 16)}，最大 ${(worstJump * 57.3).toFixed(0)}°`);
console.log(`武器劃過自己 >1cm：${pct(bladeFrames, frames * 2)}\n${top(blade, 20)}`);
if (near.size) console.log(`距離小於 0.95 m：\n${top(near)}`);
console.log(`兩人推開的單幀最大位移 ${(shiftJump * 100).toFixed(1)} cm`);
console.log(`未出招時武器插在對手身上 >1cm：${pct(restFrames, frames * 2)}\n${top(rest, 14)}`);
console.log(`腳陷入地板 >2cm：${pct(floorFrames, frames * 2)}\n${top(floor, 20)}`);
console.log(`披帶與長髮穿過身體 >1cm：${pct(flowFrames, frames * 2)}\n${top(flowing)}`);
