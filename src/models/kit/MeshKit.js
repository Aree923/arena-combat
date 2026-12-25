import * as THREE from 'three';
import { cellUV } from './atlas.js';

const TAU = Math.PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** 通過關鍵截面的單調平滑曲線；不會在末端鼓出 */
export function smoothKeys(keys, per) {
  if (per <= 1) return keys.map((k) => [...k]);
  const n = keys.length;
  const slope = keys.map((k, i) => k.map((v, c) => {
    const a = i ? v - keys[i - 1][c] : null;
    const b = i < n - 1 ? keys[i + 1][c] - v : null;
    if (a === null) return b;
    if (b === null) return a;
    return a * b <= 0 ? 0 : (a + b) / 2;
  }));
  const out = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < per; j++) {
    const t = j / per;
    const [t2, t3] = [t * t, t ** 3];
    out.push(keys[i].map((v, c) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * slope[i][c] + (-2 * t3 + 3 * t2) * keys[i + 1][c] + (t3 - t2) * slope[i + 1][c]));
  }
  out.push([...keys[n - 1]]);
  return out;
}

/** 髮束預設輪廓：中段飽滿、末端收尖 */
export const taper = (t) => (0.45 + 2.25 * t * (1 - t)) * (1 - t ** 3) + 0.02;
export const even = () => 1;

/** 兩根骨骼之間依高度平滑混合 */
export const blend = (lower, upper, y, half) => (p) => {
  const t = Math.min(1, Math.max(0, (p[1] - y + half) / (2 * half)));
  const w = t * t * (3 - 2 * t);
  return [[upper, w], [lower, 1 - w]];
};
/** 沿骨鏈由上到下分配權重；bones 為 [名稱, 起點高度] */
export const chain = (bones) => {
  const mids = bones.slice(1).map(([, y], i) => (bones[i][1] + y) / 2);
  const [last, previous] = [bones.at(-1)[1], bones.at(-2)[1]];
  mids.push(2 * last - (previous + last) / 2);
  return (p) => {
    if (p[1] >= mids[0]) return [[bones[0][0], 1]];
    for (let k = 1; k < bones.length; k++) if (p[1] >= mids[k]) {
      const t = (mids[k - 1] - p[1]) / (mids[k - 1] - mids[k]);
      return [[bones[k][0], t], [bones[k - 1][0], 1 - t]];
    }
    return [[bones.at(-1)[0], 1]];
  };
};

const createLayer = () => ({ position: [], normal: [], ink: [], uv: [], bones: [], weights: [], index: [] });

/**
 * 分件建模工具。所有零件合併成最多兩個網格（不透明、半透明），共用一張色塊貼圖。
 * 座標：Y 向上、角色面向 +Z、左側為 +X，單位公尺，綁定姿勢為雙臂自然下垂。
 */
export class MeshKit {
  constructor(boneNames = ['root']) {
    this.boneIndex = new Map(boneNames.map((n, i) => [n, i]));
    this.layers = { solid: createLayer(), sheer: createLayer() };
  }

  get triangles() {
    return (this.layers.solid.index.length + this.layers.sheer.index.length) / 3;
  }

  /**
   * 將等數的截面圈接成曲面
   * @param {number[][][]} rings
   * @param {string|((t:number)=>string)} color 色塊名稱
   * @param {string|((p:number[])=>[string,number][])} bind
   * @param {{vt?:(t:number)=>number, caps?:boolean, layer?:'solid'|'sheer', across?:boolean, flat?:boolean}} [o]
   *   across：貼圖的寬度方向沿截面展開（髮束、披布需要）；flat：平面法線（刀刃、岩石）
   */
  grid(rings, color, bind, { vt = (t) => t, caps = true, layer = 'solid', across = false, flat = false } = {}) {
    const [m, n] = [rings.length, rings[0].length];
    const points = rings.flat();
    const quads = [];
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) quads.push([i, i * n + j, i * n + ((j + 1) % n), (i + 1) * n + ((j + 1) % n), (i + 1) * n + j]);
    let faces = quads.flatMap(([i, a, b, c, d]) => [[i, a, b, c], [i, a, c, d]]);
    if (caps) for (let j = 1; j < n - 1; j++) faces.push([0, 0, j + 1, j], [m - 2, (m - 1) * n, (m - 1) * n + j, (m - 1) * n + j + 1]);
    faces = faces.filter(([, a, b, c]) => Math.hypot(...cross(sub(points[b], points[a]), sub(points[c], points[a]))) > 1e-12);
    // 依體積正負決定面的朝向，零件寫反也不會破面
    const center = points.reduce((s, p) => [s[0] + p[0] / points.length, s[1] + p[1] / points.length, s[2] + p[2] / points.length], [0, 0, 0]);
    let volume = 0;
    for (const [, a, b, c] of faces) { const [p, q, r] = [a, b, c].map((k) => sub(points[k], center)); volume += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0]); }
    if (volume < 0) faces = faces.map(([i, a, b, c]) => [i, a, c, b]);
    const faceNormal = faces.map(([, a, b, c]) => cross(sub(points[b], points[a]), sub(points[c], points[a])));
    const normals = points.map(() => [0, 0, 0]);
    faces.forEach(([, ...ids], f) => ids.forEach((k) => { for (let c = 0; c < 3; c++) normals[k][c] += faceNormal[f][c]; }));

    const L = this.layers[layer];
    const weightsOf = typeof bind === 'string' ? () => [[bind, 1]] : bind;
    const known = new Map();
    const emit = (k, name, f) => {
      const key = flat ? `${f}/${k}` : `${name}/${k}`;
      if (known.has(key)) return known.get(key);
      const id = L.position.length / 3;
      const [ring, j] = [Math.floor(k / n), k % n];
      L.position.push(...points[k]);
      L.normal.push(...unit(flat ? faceNormal[f] : normals[k]));
      L.ink.push(...unit(normals[k])); // 描邊一律用平滑法線，稜角處才不會斷線
      L.uv.push(...cellUV(name, vt(ring / Math.max(1, m - 1)), across ? 0.5 + 0.5 * Math.cos((TAU * j) / n) : 0.5));
      const list = weightsOf(points[k]).filter(([, w]) => w > 1e-4);
      const total = list.reduce((s, [, w]) => s + w, 0);
      for (let c = 0; c < 4; c++) {
        const [bone, w] = list[c] ?? [null, 0];
        if (bone !== null && !this.boneIndex.has(bone)) throw new Error(`Unknown bone: ${bone}`);
        L.bones.push(bone === null ? 0 : this.boneIndex.get(bone));
        L.weights.push(w / total);
      }
      known.set(key, id);
      return id;
    };
    faces.forEach(([row, ...ids], f) => {
      const name = typeof color === 'function' ? color((row + 0.5) / Math.max(1, m - 1)) : color;
      L.index.push(...ids.map((k) => emit(k, name, f)));
    });
    return this;
  }

  /** 水平截面放樣。keys：[高度, 半寬, 前深, 後深, 中心x, 中心z] */
  loft(keys, color, bind, { seg = 14, per = 1, power = 2, ...o } = {}) {
    const rings = smoothKeys(keys.map(([y, rx, front = rx, back = front, cx = 0, cz = 0]) => [y, rx, front, back, cx, cz]), per).map(([y, rx, front, back, cx, cz]) =>
      Array.from({ length: seg }, (_, j) => {
        const a = (TAU * j) / seg;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const e = 2 / power;
        return [cx + Math.sign(c) * Math.abs(c) ** e * rx, y, cz + Math.sign(s) * Math.abs(s) ** e * (s > 0 ? front : back)];
      }));
    return this.grid(rings, color, bind, o);
  }

  /** 沿曲線的扁平束。out 為厚度朝外的方向，或由中心點計算方向的函式 */
  strand(points, width, thick, out, color, bind, { profile = taper, steps = 8, seg = 6, twist = 0, ...o } = {}) {
    const path = smoothKeys(points, Math.max(1, Math.ceil(steps / (points.length - 1))));
    const m = path.length;
    const rings = path.map((c, i) => {
      const tangent = unit(sub(path[Math.min(m - 1, i + 1)], path[Math.max(0, i - 1)]));
      const side = unit(cross(tangent, typeof out === 'function' ? out(c) : out));
      const normal = cross(side, tangent);
      const s = profile(i / (m - 1));
      return Array.from({ length: seg }, (_, j) => {
        const a = (TAU * j) / seg + twist;
        const [u, v] = [Math.cos(a) * width * s, Math.sin(a) * thick * s];
        return [c[0] + side[0] * u + normal[0] * v, c[1] + side[1] * u + normal[1] * v, c[2] + side[2] * u + normal[2] * v];
      });
    });
    return this.grid(rings, color, bind, o);
  }

  blob(c, r, color, bind, { seg = 10, rows = 6, ...o } = {}) {
    const rings = Array.from({ length: rows }, (_, i) => {
      const a = (Math.PI * (i + 1)) / (rows + 1);
      return Array.from({ length: seg }, (_, j) => { const b = (TAU * j) / seg; return [c[0] + Math.sin(a) * Math.cos(b) * r[0], c[1] + Math.cos(a) * r[1], c[2] + Math.sin(a) * Math.sin(b) * r[2]]; });
    });
    return this.grid(rings, color, bind, o);
  }

  /** 切角岩塊或晶體：上下收窄的多邊形柱，平面法線 */
  rock(c, r, color, bind, { seg = 6, turn = 0.3, top = 0.62, bottom = 0.7 } = {}) {
    const ring = (y, k, a0) => Array.from({ length: seg }, (_, j) => { const a = (TAU * j) / seg + a0; const w = 1 + 0.12 * Math.sin(j * 2.4 + turn * 7); return [c[0] + Math.cos(a) * r[0] * k * w, c[1] + y * r[1], c[2] + Math.sin(a) * r[2] * k * w]; });
    return this.grid([ring(-1, bottom, turn), ring(-0.35, 1, turn), ring(0.4, 0.97, turn + 0.12), ring(1, top, turn + 0.2)], color, bind, { flat: true });
  }

  /** 讓某段零件（通常是頭髮）的法線偏向球面，卡通明暗才會是大塊面 */
  soften(center, amount, above, build) {
    const { solid: L } = this.layers;
    const from = L.position.length;
    build();
    for (let i = from; i < L.position.length; i += 3) {
      if (L.position[i + 1] < above) continue;
      const d = unit([L.position[i] - center[0], (L.position[i + 1] - center[1]) * 0.8, L.position[i + 2] - center[2]]);
      const v = unit([0, 1, 2].map((c) => L.normal[i + c] * (1 - amount) + d[c] * amount));
      for (let c = 0; c < 3; c++) L.normal[i + c] = v[c];
    }
  }

  /** 轉成緊湊的陣列，供快取與重複建立 @returns {{solid:object|null, sheer:object|null}} */
  pack() {
    return Object.fromEntries(Object.entries(this.layers).map(([name, L]) => [name, !L.index.length ? null : {
      position: new Float32Array(L.position), normal: new Float32Array(L.normal), ink: new Float32Array(L.ink), uv: new Float32Array(L.uv),
      skinIndex: new Uint16Array(L.bones), skinWeight: new Float32Array(L.weights), index: new Uint32Array(L.index),
    }]));
  }
}

const SIZE = { position: 3, normal: 3, uv: 2, skinIndex: 4, skinWeight: 4 };

/**
 * 由緊湊陣列建立本體與描邊外殼。兩者共用頂點資料，只有法線不同。
 * @returns {{body:THREE.BufferGeometry, shell:THREE.BufferGeometry}}
 */
export function createGeometry(data, skinned = true) {
  const [body, shell] = [new THREE.BufferGeometry(), new THREE.BufferGeometry()];
  for (const [name, size] of Object.entries(SIZE)) {
    if (!skinned && name.startsWith('skin')) continue;
    const attribute = new THREE.BufferAttribute(data[name], size);
    body.setAttribute(name, attribute);
    if (name === 'normal') shell.setAttribute('normal', new THREE.BufferAttribute(data.ink, 3));
    else if (name !== 'uv') shell.setAttribute(name, attribute);
  }
  body.setIndex(new THREE.BufferAttribute(data.index, 1));
  shell.setIndex(body.getIndex());
  return { body, shell };
}
