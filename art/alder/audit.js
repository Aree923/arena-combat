// 網格穿模與變形量測：用真正的頂點位置，不是骨骼膠囊。兩個模型用同一套分類與門檻，才能互相比較
import * as THREE from 'three';
import { puppets } from './motion.js';
export const LIMITS = { arm: 10, cloth: 15, legs: 15, hair: 10, flame: 10, sole: 20 }; // 公釐
const SKULL = [0, 1.50, -0.01, 0.088, 0.118, 0.098]; // 頭骨座標系裡的橢球（靜止位置，公尺）
const setups = new Map();
function setup(kind) {
  if (setups.has(kind)) return setups.get(kind);
  const { model } = puppets[kind], parts = [];
  model.group.traverse((o) => { if (o.isSkinnedMesh && o.material.isMeshToonMaterial) parts.push(o); });
  const P = [], I = [], W = [], F = []; let names;
  for (const m of parts) { const g = m.geometry, p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), n = P.length / 3; names = m.skeleton.bones.map((b) => b.name); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); for (const f of ['getX', 'getY', 'getZ', 'getW']) { I.push(si[f](i)); W.push(sw[f](i)); } } const ix = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i), dr = g.drawRange; for (let i = 0; i < ix.length; i++) F.push(ix[i] + n); }
  const N = P.length / 3, dom = [], key = new Map(), rep = new Int32Array(N);
  for (let i = 0; i < N; i++) { let b = 0; for (let k = 1; k < 4; k++) if (W[i * 4 + k] > W[i * 4 + b]) b = k; dom.push(names[I[i * 4 + b]]); const q = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`; if (!key.has(q)) key.set(q, i); rep[i] = key.get(q); }
  const R = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], leg = (i, s) => { const [x, y, z] = R(i); return /^(thigh|shin)/.test(dom[i]) && dom[i].endsWith(s) && Math.hypot(x - (s === 'L' ? 1 : -1) * 0.083, z) < (y > 0.5 ? 0.092 : 0.085) && y > 0.12; };
  const tail = (i) => /^tail/.test(dom[i]) || ((/^thigh/.test(dom[i]) || dom[i] === 'hips') && !leg(i, 'L') && !leg(i, 'R') && R(i)[1] < 0.96 && Math.hypot(R(i)[0], R(i)[2]) > 0.13);
  const trunk = (i) => { const [x, y, z] = R(i); return /^(spine|chest|hips)$/.test(dom[i]) && y > 0.88 && y < 1.33 && Math.hypot(x, z) < 0.175; };
  const pick = (f) => [...new Set([...Array(N).keys()].filter((i) => rep[i] === i && f(i)))], tris = (f) => { const o = []; for (let i = 0; i < F.length; i += 3) if (f(F[i]) && f(F[i + 1]) && f(F[i + 2])) o.push([F[i], F[i + 1], F[i + 2]]); return o; };
  const edges = new Map(); for (let i = 0; i < F.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = rep[F[i + a]], v = rep[F[i + b]]; if (u === v || /^(shaft|nock)$/.test(dom[u]) || /^(shaft|nock)$/.test(dom[v])) continue; /* 弦與箭本來就會伸縮 */ const l = Math.hypot(...R(u).map((c, k) => c - R(v)[k])); if (l > 0.006) edges.set(u < v ? `${u},${v}` : `${v},${u}`, [u, v, l]); }
  const rim = (list) => { const e = new Map(); for (const t of list) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = rep[t[a]], v = rep[t[b]], k = u < v ? `${u},${v}` : `${v},${u}`; e.set(k, (e.get(k) ?? 0) + 1); } const o = new Set(); for (const [k, c] of e) if (c === 1) k.split(',').forEach((v) => o.add(+v)); return list.map((t) => Object.assign(t, { rim: t.map((v) => o.has(rep[v])) })); }; // 開口邊緣：最近點落在這裡時，不能判斷內外
  const vol = { trunk: rim(tris(trunk)), legL: rim(tris((i) => leg(i, 'L'))), legR: rim(tris((i) => leg(i, 'R'))), guard: rim(tris((i) => dom[i] === 'armL' && R(i)[1] > 1.2 && R(i)[1] < 1.36 && R(i)[0] > 0.15)) };
  const pts = { fore: pick((i) => /^(fore|hand)/.test(dom[i]) && R(i)[1] < 1.03), tail: pick((i) => tail(i) && R(i)[1] < 0.84), legL: pick((i) => leg(i, 'L') && R(i)[1] < 0.72), hair: pick((i) => dom[i] === 'head' && R(i)[1] < 1.52 && (Math.abs(R(i)[0]) > 0.05 || R(i)[2] < -0.03)), flame: pick((i) => dom[i] === 'armL' && R(i)[1] > 1.34), sole: pick((i) => /^foot/.test(dom[i]) && R(i)[1] < 0.03) };
  const s = { model, parts, P: Float64Array.from(P), I, W, N, names, dom, edges: [...edges.values()], vol, pts, rep, R }; setups.set(kind, s); return s;
}
function skin(s) {
  const sk = s.parts[0].skeleton, M = sk.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i]).elements), k = 1 / s.model.group.scale.x, O = new Float64Array(s.N * 3); // 除以顯示倍率，單位與靜止模型相同
  for (let i = 0; i < s.N; i++) { if (s.rep[i] !== i) continue; const x = s.P[i * 3], y = s.P[i * 3 + 1], z = s.P[i * 3 + 2]; let a = 0, b = 0, c = 0; for (let j = 0; j < 4; j++) { const w = s.W[i * 4 + j]; if (!w) continue; const m = M[s.I[i * 4 + j]]; a += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); b += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); c += w * (m[2] * x + m[6] * y + m[10] * z + m[14]); } O[i * 3] = a * k; O[i * 3 + 1] = b * k; O[i * 3 + 2] = c * k; }
  for (let i = 0; i < s.N; i++) if (s.rep[i] !== i) for (let j = 0; j < 3; j++) O[i * 3 + j] = O[s.rep[i] * 3 + j]; return O;
}
const T = new THREE.Triangle(), q = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), bc = new THREE.Vector3(), L3 = new THREE.Line3();
/** 點在封閉表面內的深度（公釐）；回傳 [最深, 超過門檻的點數比例, 最深的點] */
function inside(O, points, tris, limit, rep, axis) {
  if (!tris.length || !points.length) return [0, 0, -1];
  const lo = [9, 9, 9], hi = [-9, -9, -9], info = tris.map((t) => { const m = [0, 0, 0]; for (const v of t) for (let k = 0; k < 3; k++) { const x = O[v * 3 + k]; m[k] += x / 3; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); } let r = 0; for (const v of t) r = Math.max(r, Math.hypot(O[v * 3] - m[0], O[v * 3 + 1] - m[1], O[v * 3 + 2] - m[2])); return [t, m, r]; });
  const vn = new Map(); for (const t of tris) { T.a.fromArray(O, t[0] * 3); T.b.fromArray(O, t[1] * 3); T.c.fromArray(O, t[2] * 3); T.getNormal(n).multiplyScalar(T.getArea()); for (const v of t) { const k = rep[v], m = vn.get(k) ?? [0, 0, 0]; m[0] += n.x; m[1] += n.y; m[2] += n.z; vn.set(k, m); } } // 頂點的平均法線：最近點在稜角上時，用它判斷內外才不會反
  let max = 0, bad = 0, at = -1;
  for (const p of points) {
    const x = O[p * 3], y = O[p * 3 + 1], z = O[p * 3 + 2]; if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) continue;
    q.set(x, y, z); if (axis && !axis.some(([u, v]) => L3.set(u, v).closestPointToPoint(q, true, c).distanceTo(q) < 0.092)) continue; // 離骨頭比腿的最大半徑還遠，不可能在裡面
    let best = 0.068, d = 0; // 腿的半徑約 6.6 公分，更深的一定是誤判
    for (const [t, m, r] of info) { if (Math.hypot(m[0] - x, m[1] - y, m[2] - z) - r > best) continue; T.a.fromArray(O, t[0] * 3); T.b.fromArray(O, t[1] * 3); T.c.fromArray(O, t[2] * 3); T.closestPointToPoint(q, c); const e = c.distanceTo(q); if (e < best) { best = e; T.getNormal(n); T.getBarycoord(c, bc); const open = (t.rim[0] ? bc.x : 0) + (t.rim[1] ? bc.y : 0) + (t.rim[2] ? bc.z : 0) > 0.5; c.sub(q); const f = n.dot(c); let g = 0; t.forEach((v, k) => { const m = vn.get(rep[v]), w = [bc.x, bc.y, bc.z][k] / (Math.hypot(...m) || 1); g += w * (m[0] * c.x + m[1] * c.y + m[2] * c.z); }); d = !open && f > 1e-5 * e && g > 0.2 * e ? e : 0; } }
    if (d * 1000 > limit) bad += 1; if (d * 1000 > max) { max = d * 1000; at = p; }
  }
  return [max, bad / points.length, at];
}
export function audit(kind, clip, samples = 30, tamper = null) {
  const s = setup(kind), p = puppets[kind], out = {}; const hb = s.model.bones.head, headInv = s.parts[0].skeleton.boneInverses[s.names.indexOf('head')];
  const note = (k, v, frac, t, where = '') => { const o = out[k] ??= { max: 0, frac: 0, n: 0, t: 0, where: '' }; if (v > o.max) Object.assign(o, { max: v, t, where }); o.frac = Math.max(o.frac, frac); if (v > (LIMITS[k] ?? 1e9)) { o.n += 1; (o.over ??= []).push(`${t.toFixed(2)}:${v.toFixed(0)} ${where}`); } };
  for (let f = 0; f < samples; f++) {
    const t = f / (samples - 1); p.pose(clip, t, { warm: f === 0 }); if (tamper) { s.model.bones[tamper[0]].rotateZ(tamper[1]); s.model.group.updateMatrixWorld(true); } const O = skin(s), w = (i) => (i < 0 ? '' : `${s.dom[i]} (${s.R(i).map((v) => v.toFixed(2))})`);
    const at = (b) => s.model.bones[b].getWorldPosition(new THREE.Vector3()).divideScalar(s.model.group.scale.x), axes = Object.fromEntries(['L', 'R'].map((d) => [d, [[at(`thigh${d}`), at(`shin${d}`)], [at(`shin${d}`), at(`foot${d}`)]]]));
    let bad = 0, hiR = 1, loR = 1, wh = ''; for (const [u, v, l] of s.edges) { const r = Math.hypot(O[u * 3] - O[v * 3], O[u * 3 + 1] - O[v * 3 + 1], O[u * 3 + 2] - O[v * 3 + 2]) / l; if (r > 2 || r < 0.5) bad += 1; if (r > hiR) { hiR = r; wh = w(u); } loR = Math.min(loR, r); }
    note('stretch', hiR, bad / s.edges.length, t, wh);
    for (const [k, a, b] of [['arm', 'fore', 'trunk'], ['arm', 'fore', 'legL'], ['arm', 'fore', 'legR'], ['cloth', 'tail', 'legL'], ['cloth', 'tail', 'legR'], ['legs', 'legL', 'legR'], ['hair', 'hair', 'guard'], ['hair', 'hair', 'trunk']]) { const [m, fr, at] = inside(O, s.pts[a], s.vol[b], LIMITS[k], s.rep, b.startsWith('leg') ? axes[b.slice(-1)] : null); note(k, m, fr, t, `${w(at)}→${b}`); }
    const inv = new THREE.Matrix4().multiplyMatrices(hb.matrixWorld, headInv).invert(), sc = s.model.group.scale.x; let fl = 0, fa = -1; for (const i of s.pts.flame) { q.set(O[i * 3] * sc, O[i * 3 + 1] * sc, O[i * 3 + 2] * sc).applyMatrix4(inv); const e = Math.hypot((q.x - SKULL[0]) / SKULL[3], (q.y - SKULL[1]) / SKULL[4], (q.z - SKULL[2]) / SKULL[5]); const d = (1 - e) * 90; if (d > fl) { fl = d; fa = i; } } note('flame', fl, 0, t, w(fa));
    if (clip !== 'defeated') { let y = 0; for (const i of s.pts.sole) y = Math.min(y, O[i * 3 + 1]); note('sole', -y * 1000, 0, t); }
  }
  return out;
}
export const counts = (kind) => { const s = setup(kind); return { edges: s.edges.length, ...Object.fromEntries(Object.entries(s.vol).map(([k, v]) => [k, v.length])), ...Object.fromEntries(Object.entries(s.pts).map(([k, v]) => [`p_${k}`, v.length])) }; };
export function stretchMap(kind, clip, samples = 12) {
  const s = setup(kind), p = puppets[kind], out = {}; for (let f = 0; f < samples; f++) { p.pose(clip, f / (samples - 1), { warm: f === 0 }); const O = skin(s), m = {}; for (const [u, v, l] of s.edges) { const r = Math.hypot(O[u * 3] - O[v * 3], O[u * 3 + 1] - O[v * 3 + 1], O[u * 3 + 2] - O[v * 3 + 2]) / l; if (r > 2 || r < 0.5) { const [x, y, z] = s.R(u), k = `${s.dom[u]}@y${y.toFixed(1)}x${Math.abs(x).toFixed(2)}`; m[k] = (m[k] ?? 0) + 1; } } for (const k in m) out[k] = Math.max(out[k] ?? 0, m[k]); } return out;
}
/** 所有動作裡拉伸超過 limit 倍的邊：最大倍率、動作、兩端位置與權重 */
export function stretchEdges(kind, clips, limit = 2, samples = 30) {
  const s = setup(kind), p = puppets[kind], top = new Map(); for (const clip of clips) for (let f = 0; f < samples; f++) { p.pose(clip, f / (samples - 1), { warm: f === 0 }); const O = skin(s); s.edges.forEach(([u, v, l], i) => { const r = Math.hypot(O[u * 3] - O[v * 3], O[u * 3 + 1] - O[v * 3 + 1], O[u * 3 + 2] - O[v * 3 + 2]) / l; if (r > limit && r > (top.get(i)?.r ?? 0)) top.set(i, { r, clip }); }); }
  const w = (i) => [0, 1, 2, 3].filter((k) => s.W[i * 4 + k] > 0.004).map((k) => `${s.names[s.I[i * 4 + k]]} ${s.W[i * 4 + k].toFixed(2)}`).join('+'), at = (i) => s.R(i).map((v) => v.toFixed(3)).join(',');
  return [...top].map(([i, t]) => { const [u, v, l] = s.edges[i]; return { ...t, l, a: at(u), wa: w(u), b: at(v), wb: w(v) }; }).sort((a, b) => b.r - a.r);
}
