import * as THREE from 'three';

const c = new THREE.Color();
const hsl = (color, l, s = 0) => new THREE.Color(color).offsetHSL(0, s, l);

/** 由下到上三個平塗色，讓大型物件也有賽璐璐的色塊感 */
export const tiers = (color, spread = 0.07) => [hsl(color, -spread), new THREE.Color(color), hsl(color, spread)];

/**
 * 靜態場景的合併工具：所有零件合成一個帶頂點色的網格，並附上描邊用的平滑法線，
 * 因此整座競技場只需要兩次繪製。
 */
export class SceneKit {
  #position = [];
  #normal = [];
  #ink = [];
  #color = [];
  #extra = [];

  /**
   * @param {THREE.BufferGeometry} geometry 使用後會釋放
   * @param {number|THREE.Color[]|((p:THREE.Vector3, n:THREE.Vector3)=>THREE.Color)} color 單色、三階色或函式
   * @param {{matrix?:THREE.Matrix4, flat?:boolean, extra?:(p:THREE.Vector3)=>number}} [o] extra 為自訂權重（旗面擺動）
   */
  add(geometry, color, { matrix, flat = true, extra } = {}) {
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    if (matrix) geometry.applyMatrix4(matrix);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const pick = typeof color === 'function' ? color : Array.isArray(color)
      ? (p) => { const t = (p.y - min.y) / Math.max(1e-6, max.y - min.y); return color[t < 0.34 ? 0 : t < 0.7 ? 1 : 2]; }
      : () => c.set(color);
    const [position, normal, index] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getIndex()];
    const count = index ? index.count : position.count;
    const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const n = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const [face, edge, center] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const id = index ? index.getX(i + k) : i + k;
        p[k].fromBufferAttribute(position, id);
        n[k].fromBufferAttribute(normal, id);
      }
      face.subVectors(p[1], p[0]).cross(edge.subVectors(p[2], p[0]));
      if (face.lengthSq() < 1e-14) continue;
      face.normalize();
      center.copy(p[0]).add(p[1]).add(p[2]).divideScalar(3);
      const tone = pick(center, face); // 整面同色，色塊邊界才會是硬邊
      for (let k = 0; k < 3; k++) {
        this.#position.push(p[k].x, p[k].y, p[k].z);
        const shade = flat ? face : n[k];
        this.#normal.push(shade.x, shade.y, shade.z);
        this.#ink.push(n[k].x, n[k].y, n[k].z);
        this.#color.push(tone.r, tone.g, tone.b);
        this.#extra.push(extra ? extra(p[k]) : 0);
      }
    }
    geometry.dispose();
    return this;
  }

  get triangles() {
    return this.#position.length / 9;
  }

  /** @returns {{body:THREE.BufferGeometry, shell:THREE.BufferGeometry}} */
  build() {
    const attribute = (list, size) => new THREE.Float32BufferAttribute(list, size);
    const [body, shell] = [new THREE.BufferGeometry(), new THREE.BufferGeometry()];
    const position = attribute(this.#position, 3);
    const extra = attribute(this.#extra, 1);
    for (const g of [body, shell]) g.setAttribute('position', position).setAttribute('sway', extra);
    body.setAttribute('normal', attribute(this.#normal, 3)).setAttribute('color', attribute(this.#color, 3));
    shell.setAttribute('normal', attribute(this.#ink, 3));
    return { body, shell };
  }
}

/** 平移、水平旋轉與縮放 */
export function at(x, y, z, yaw = 0, scale = 1) {
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), s);
}

/** 旋轉體，剖面為 [高度, 半徑] */
export function turned(profile, segments = 10, flat = 1) {
  const g = new THREE.LatheGeometry(profile.map(([y, r]) => new THREE.Vector2(Math.max(0.0001, r), y)), segments);
  g.scale(1, 1, flat);
  return g;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/** 沿曲線的方樑；兩端可收窄 */
export function beam(points, width, height, { steps = 10, profile = () => 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
  const position = [];
  const index = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [q, tangent] = [curve.getPoint(t), curve.getTangent(t)];
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const top = new THREE.Vector3().crossVectors(side, tangent).normalize();
    const k = profile(t);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = q.clone().addScaledVector(side, (u * width * k) / 2).addScaledVector(top, (v * height * k) / 2); position.push(o.x, o.y, o.z); }
    if (i === steps) continue;
    const base = i * 4;
    for (let j = 0; j < 4; j++) { const [m, n] = [base + j, base + ((j + 1) % 4)]; index.push(m, n + 4, n, m, m + 4, n + 4); }
  }
  const last = steps * 4;
  index.push(0, 1, 2, 0, 2, 3, last, last + 2, last + 1, last, last + 3, last + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
