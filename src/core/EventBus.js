/** 極簡事件匯流排：讓模擬層通知表現層，而不需要知道對方存在。 */
export class EventBus {
  #handlers = new Map();

  /** @returns {() => void} 取消訂閱函式 */
  on(type, handler) {
    if (!this.#handlers.has(type)) this.#handlers.set(type, new Set());
    this.#handlers.get(type).add(handler);
    return () => this.#handlers.get(type)?.delete(handler);
  }

  emit(type, payload) {
    const set = this.#handlers.get(type);
    if (set) for (const handler of [...set]) handler(payload);
  }

  clear() {
    this.#handlers.clear();
  }
}
