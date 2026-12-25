// 把遊戲的動作片段與莉絲專屬的展示動作取樣成 JSON，交給 Blender 烘焙成真正的骨架動畫
import * as THREE from 'three'; import fs from 'fs';
import { createClips } from '../arena-combat/src/animation/animationClips.js';
import * as P from '../arena-combat/src/animation/poses.js';
import { createCharacterConfig } from '../arena-combat/src/characters/characterFactory.js';
import { getWeapon } from '../arena-combat/src/weapons/weaponDefinitions.js';
import { SKILLS } from '../arena-combat/src/skills/skillDefinitions.js';
const cfg = createCharacterConfig({ gender: 'female', element: 'wind', weapon: 'daggers' });
const w = getWeapon('daggers');
const clips = createClips([...cfg.combo, w.heavy, w.dash, ...Object.values(cfg.skills).map((s) => SKILLS[s])], cfg.dodge);
const pose = (o) => ({ ...P.STANCE, ...o });
// 展示動作：重心放一側、手叉腰、刀尖靠近臉旁 → 前傾歪頭，像剛捉弄完人
const A = pose({ at: [-.035, -.012, 0], hips: [0, -.12, .07], spine: [0, .04, -.045], chest: [-.03, .06, -.025], neck: [0, .01, 0], head: [.03, .01, 0],
  armR: [-.42, .1, -.5], foreR: [-2.0, 0, 0], handR: [.55, -.35, 0], armL: [.38, 0, .62], foreL: [-1.0, 0, -1.15], handL: [2.3, 0, 0],
  thighL: [-.14, .3, .16], shinL: [.16, 0, 0], footL: [0, .1, -.16], thighR: [.02, -.12, -.1], shinR: [.02, 0, 0], footR: [-.02, 0, .04] });
const B = pose({ at: [.02, -.035, -.03], hips: [.2, .1, -.06], spine: [.12, -.04, .03], chest: [.08, -.06, .03], neck: [-.16, 0, 0], head: [-.18, 0, -.09],
  armR: [.38, 0, -.55], foreR: [-.9, 0, 1.0], handR: [2.3, 0, 0], armL: [-.35, 0, .5], foreL: [-1.9, 0, 0], handL: [.5, .45, 0],
  thighL: [-.2, .05, .02], shinL: [.03, 0, 0], footL: [0, 0, 0], thighR: [-.22, -.16, -.08], shinR: [.34, 0, 0], footR: [.02, 0, 0] });
const smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);
const mix = (a, b, t) => Object.fromEntries(Object.keys(P.STANCE).map((k) => [k, a[k].map((v, i) => v + (b[k][i] - v) * t)]));
const show = (t) => { // 7 秒循環
  const k = t < 2.4 ? 0 : t < 3.2 ? smooth((t - 2.4) / .8) : t < 5.6 ? 1 : t < 6.4 ? 1 - smooth((t - 5.6) / .8) : 0;
  const p = mix(A, B, k); const b = Math.sin(t / 7 * Math.PI * 2 * 3);
  p.chest = [p.chest[0] + b * .02, p.chest[1], p.chest[2]]; p.at = [p.at[0], p.at[1] + b * .004, p.at[2]]; p.armR = [p.armR[0] + b * .025, p.armR[1], p.armR[2]]; return p;
};
const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(); const HIPS = .9;
const out = {};
const FPS = 30, r = (v) => +v.toFixed(5);
{ const n = 7 * FPS, o = { duration: 7, times: [], q: {}, hips: [] }; for (const b of Object.keys(P.STANCE)) if (b !== 'at') o.q[b] = [];
  for (let i = 0; i <= n; i++) { const t = i / FPS, p = show(t); o.times.push(r(t)); for (const b in o.q) o.q[b].push(q.setFromEuler(e.set(...p[b])).toArray().map(r)); o.hips.push(p.at.map(r)); } out.showcase = o; }
for (const c of clips) { const n = Math.max(2, Math.round(c.duration * FPS)); const o = { duration: c.duration, times: [], q: {}, hips: [] };
  const it = c.tracks.map((t) => [t.name.split('.'), t.createInterpolant()]);
  for (let i = 0; i <= n; i++) { const t = c.duration * i / n; o.times.push(r(t)); for (const [[bone, prop], f] of it) { const v = [...f.evaluate(t)].map(r); if (prop === 'position') o.hips.push([v[0], r(v[1] - HIPS), v[2]]); else (o.q[bone] ??= []).push(v); } }
  out[c.name] = o; }
fs.writeFileSync('clips.json', JSON.stringify(out)); console.log(Object.entries(out).map(([k, v]) => k + ':' + v.duration.toFixed(2)).join(' '));
