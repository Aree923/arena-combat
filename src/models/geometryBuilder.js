import * as THREE from 'three';

const TAU = Math.PI * 2;

/** 將多圈截面接成平滑曲面；ringPoint(i, angle, out) 填入座標 */
function skin(ringCount, segments, ringPoint) {
  const positions = new Float32Array(ringCount * segments * 3);
  const index = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < ringCount; i++) {
    for (let j = 0; j < segments; j++) {
      ringPoint(i, (j / segments) * TAU, p);
      p.toArray(positions, (i * segments + j) * 3);
      if (i === ringCount - 1) continue;
      const a = i * segments + j;
      const b = i * segments + ((j + 1) % segments);
      index.push(a, a + segments, b, b, a + segments, b + segments);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * 水平橢圓截面放樣，用於身體、四肢、衣物。
 * @param {number[][]} rings [y, rx, rz, x=0, z=0]，由下往上排列
 */
export function loft(rings, segments = 16) {
  return skin(rings.length, segments, (i, angle, out) => {
    const [y, rx, rz, x = 0, z = 0] = rings[i];
    out.set(x + Math.cos(angle) * rx, y, z + Math.sin(angle) * rz);
  });
}

/**
 * 沿曲線的扁平束狀幾何，用於頭髮、衣襬、劍身。
 * @param {number[][]} points 曲線控制點
 * @param {object} o
 * @param {number} o.width 寬度半徑
 * @param {number} o.thickness 厚度半徑
 * @param {number[]} o.out 厚度方向（朝外）
 * @param {(t:number)=>number} [o.profile] 沿長度的縮放
 */
export function strand(points, { width, thickness, out, profile = hairProfile, segments = 8, steps = 10 }) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const outward = new THREE.Vector3(...out).normalize();
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const tangent = curve.getTangent(t);
    const side = new THREE.Vector3().crossVectors(tangent, outward).normalize();
    const normal = new THREE.Vector3().crossVectors(side, tangent).normalize();
    return { center: curve.getPoint(t), side, normal, scale: Math.max(0.001, profile(t)) };
  });
  return skin(steps + 1, segments, (i, angle, p) => {
    const { center, side, normal, scale } = frames[i];
    p.copy(center)
      .addScaledVector(side, Math.cos(angle) * width * scale)
      .addScaledVector(normal, Math.sin(angle) * thickness * scale);
  });
}

/** 髮束：根部中等、中段飽滿、末端收尖 */
export const hairProfile = (t) => (0.55 + 1.35 * t * (1 - t) * 1.6) * (1 - t ** 3) + 0.001;

export function ellipsoid(center, radii, segments = 16) {
  const geometry = new THREE.SphereGeometry(1, segments, Math.round(segments * 0.7));
  geometry.scale(...radii).translate(...center);
  return geometry;
}

/** 收集多個零件並合併成單一帶骨架權重與頂點色的幾何，減少 Draw Call。 */
export class SkinnedGeometryCollector {
  #positions = [];
  #normals = [];
  #colors = [];
  #skinIndices = [];
  #skinWeights = [];
  #index = [];

  constructor(boneNames) {
    this.boneIndex = new Map(boneNames.map((name, i) => [name, i]));
  }

  /**
   * @param {THREE.BufferGeometry} geometry
   * @param {number} color
   * @param {string | ((p:THREE.Vector3)=>[string, number][])} binding 骨骼名稱或權重函式
   */
  add(geometry, color, binding) {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const base = this.#positions.length / 3;
    const c = new THREE.Color(color);
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      this.#positions.push(p.x, p.y, p.z);
      this.#normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.#colors.push(c.r, c.g, c.b);
      this.#pushWeights(typeof binding === 'string' ? [[binding, 1]] : binding(p));
    }
    const index = geometry.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i++) this.#index.push(base + (index ? index.getX(i) : i));
    geometry.dispose();
    return this;
  }

  #pushWeights(weights) {
    for (let k = 0; k < 4; k++) {
      const [bone, weight] = weights[k] ?? [null, 0];
      if (bone && !this.boneIndex.has(bone)) throw new Error(`Unknown bone: ${bone}`);
      this.#skinIndices.push(bone ? this.boneIndex.get(bone) : 0);
      this.#skinWeights.push(weight);
    }
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.#normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.#colors, 3));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.#skinIndices, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.#skinWeights, 4));
    geometry.setIndex(this.#index);
    return geometry;
  }
}
