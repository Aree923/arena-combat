import { FACE_DEFAULTS, FACE_KEYS, FACE_PARAMS, resolveFace } from './faceParams.js';

/**
 * 臉部比例控制器：保存一張臉的目前比例，任何修改都經過範圍與防穿插規則。
 * 不知道髮型、服裝與渲染方式，只在數值改變時通知訂閱者。
 */
export class FacialProportionController {
  #base;
  #edits = {};
  #listeners = new Set();

  /** @param {object} [base] 該角色的預設比例（可只給部分欄位） */
  constructor(base = {}) {
    this.#base = { ...base };
    this.#apply();
  }

  #apply() {
    const { values, adjusted } = resolveFace(this.#base, this.#edits);
    this.values = values;
    this.adjusted = adjusted;
    for (const f of this.#listeners) f(values, adjusted);
  }

  get defaults() {
    return resolveFace(this.#base).values;
  }

  /** @param {Partial<typeof FACE_DEFAULTS>} patch */
  set(patch) {
    for (const key of Object.keys(patch)) if (!FACE_KEYS.includes(key)) throw new Error(`Unknown face parameter: ${key}`);
    Object.assign(this.#edits, patch);
    this.#apply();
  }

  reset() {
    this.#edits = {};
    this.#apply();
  }

  range(key) {
    const [, min, max, label] = FACE_PARAMS[key];
    return { min, max, label, value: this.values[key], default: this.defaults[key] };
  }

  onChange(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}
export { FACE_DEFAULTS };
