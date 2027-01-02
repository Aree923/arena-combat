import * as THREE from 'three';

/**
 * 頭髮與肩焰的慣性飄動。沒有額外骨骼：每個頂點帶一個鬆動程度（0 固定、1 末端），在蒙皮之後往慣性方向偏移。
 * 偏移量由身體的加速、轉身推導，彈簧固定以 60 Hz 推進，與畫面更新率無關。
 */
const STEP = 1 / 60;
const LIMIT = 0.075; // 公尺；末端最多離開原位多遠
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 頭髮：離頭骨越遠、越靠近髮尾越鬆；額前的瀏海幾乎不動，才不會蓋住或穿過臉 */
export const hairLooseness = (x, y, z) => ease(0.1, 0.185, Math.hypot(x, y - 1.6, z + 0.01)) * (1 - 0.8 * ease(0.02, 0.085, z));
/** 及腿長髮已經有自己的骨骼，只留髮根一點點，不然整片會疊出鋸齒般的波浪 */
export const longHairLooseness = (x, y, z) => hairLooseness(x, y, z) * (0.12 + 0.88 * ease(1.25, 1.45, y));
/** 左肩火焰：由肩甲往外、往上越來越鬆 */
export const flameLooseness = (x, y) => (x > 0.17 && y > 1.27 ? ease(0.05, 0.24, Math.hypot(x - 0.19, y - 1.3)) : 0);

/** 依綁定姿勢的位置算出每個頂點的鬆動程度 */
export function addLooseness(geometry, looseness) {
  const { position } = geometry.attributes;
  const values = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) values[i] = looseness(position.getX(i), position.getY(i), position.getZ(i), i);
  geometry.setAttribute('loose', new THREE.BufferAttribute(values, 1));
}

/** 讓材質讀取 loose 屬性。描邊與本體都要套用，線才會跟著走 */
export function bendLoose(material, sway) {
  const [base, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.customProgramCacheKey = () => `${key}+loose`;
  material.onBeforeCompile = (shader, renderer) => {
    base?.(shader, renderer);
    shader.uniforms.looseSway = sway;
    const { vertexShader } = shader;
    shader.vertexShader = vertexShader
      .replace('#include <common>', '#include <common>\nattribute float loose; uniform vec4 looseSway;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        #ifdef USE_SKINNING
        float looseWave = sin(looseSway.w - position.y * 21.0 + position.x * 13.0);
        // 頭髮只能往外飄，不能被壓進頭裡，否則往後閃時會露出後腦
        vec3 looseOut = normalize((bindMatrixInverse * skinMatrix * bindMatrix * vec4(position - vec3(0.0, 1.57, -0.01), 0.0)).xyz);
        vec3 looseShift = looseSway.xyz - looseOut * min(0.0, dot(looseSway.xyz, looseOut));
        transformed += loose * (looseShift * (1.0 + 0.3 * looseWave) + vec3(looseWave, 0.0, cos(looseSway.w * 0.8 + position.x * 17.0)) * (0.0035 + 0.16 * length(looseSway.xyz)));
        #endif`);
    if (shader.vertexShader === vertexShader || !shader.vertexShader.includes('looseWave')) throw new Error('Loose parts: shader changed');
  };
}

/** 慣性：身體往前衝，頭髮就留在後面；急停時往前甩 */
export class LooseSway {
  #offset = new THREE.Vector3();
  #speed = new THREE.Vector3();
  #goal = new THREE.Vector3();
  #left = 0;
  uniform = { value: new THREE.Vector4() };

  /** @param {{along:number, across:number, up:number, spin:number}} motion 角色自身方向的速度（公尺／秒）與轉身速度（弧度／秒） */
  update(dt, { along, across, up, spin }) {
    this.#left = Math.min(this.#left + dt, 0.25);
    this.#goal.set(-across * 0.008 - spin * 0.0035, -up * 0.008 + Math.min(0.03, Math.abs(along) * 0.003), -along * 0.0085).clampLength(0, LIMIT);
    while (this.#left >= STEP) {
      this.#left -= STEP;
      this.#speed.addScaledVector(this.#goal.clone().sub(this.#offset), 190 * STEP).multiplyScalar(1 - 14 * STEP);
      this.#offset.addScaledVector(this.#speed, STEP).clampLength(0, LIMIT);
      this.uniform.value.w = (this.uniform.value.w + (3 + this.#offset.length() * 150) * STEP) % (Math.PI * 200);
    }
    const { value } = this.uniform;
    value.set(this.#offset.x, this.#offset.y, this.#offset.z, value.w);
  }
}
