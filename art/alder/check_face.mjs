// 對 Blender 匯出的臉跑遊戲的 9 項驗收：node check_face.mjs <face.glb> <遊戲資料.json>
import fs from 'node:fs'; import { inspectFace } from '../../src/face/faceInspection.js';
const data = JSON.parse(fs.readFileSync(process.argv[3])); const b = fs.readFileSync(process.argv[2]); const n = b.readUInt32LE(12); const j = JSON.parse(b.subarray(20, 20 + n));
const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }, S = { SCALAR: 1, VEC3: 3 };
const get = (i) => { const x = j.accessors[i], v = j.bufferViews[x.bufferView]; return new T[x.componentType](b.buffer.slice(b.byteOffset + 28 + n + v.byteOffset + (x.byteOffset ?? 0)), 0, x.count * S[x.type]); };
const p = j.meshes[0].primitives[0], K = +(process.argv[4] ?? 1), pivot = [0, 1.412, -0.012], pos = get(p.attributes.POSITION).map((v, i) => pivot[i % 3] + (v - (i % 3 === 1 ? +(process.argv[5] ?? 0) : 0) - pivot[i % 3]) / K), nor = get(p.attributes.NORMAL), id = get(p.attributes._PART), idx = get(p.indices), C = data.center;
const parts = data.face.map(({ name }) => ({ name, position: [], normal: [], quads: [] })), seen = new Map();
const at = (v) => { if (!seen.has(v)) { const q = parts[Math.round(id[v]) - 1]; seen.set(v, q.position.length); q.position.push([0, 1, 2].map((k) => pos[v * 3 + k] - C[k])); q.normal.push([...nor.subarray(v * 3, v * 3 + 3)]); } return seen.get(v); };
for (let i = 0; i < idx.length; i += 3) { const q = parts[Math.round(id[idx[i]]) - 1], [x, y, z] = [idx[i], idx[i + 1], idx[i + 2]].map(at); q.quads.push([x, y, z, z]); }
const { params } = data; const result = inspectFace(params, parts); for (const r of result) console.log(r.pass ? 'PASS' : 'FAIL', r.name, (+r.value).toFixed(3), r.unit, r.limit); process.exit(result.every((r) => r.pass) ? 0 : 1);
