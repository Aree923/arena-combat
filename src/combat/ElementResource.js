/** 屬性資源（熱能、電荷…），0 到 max。累積規則在 elementDefinitions，這裡只管數值。 */
export class ElementResource {
  constructor(max = 100) {
    this.max = max;
    this.value = 0;
  }

  get ratio() {
    return this.value / this.max;
  }

  gain(amount) {
    this.value = Math.min(this.max, Math.max(0, this.value + amount));
  }

  canSpend(amount) {
    return this.value >= amount;
  }

  /** 最多消耗 limit；回傳實際消耗量 */
  drain(limit = this.max) {
    const spent = Math.min(this.value, limit);
    this.value -= spent;
    return spent;
  }
}
