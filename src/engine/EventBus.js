/**
 * Lightweight publish/subscribe event bus for decoupled game systems.
 */
export class EventBus {
  constructor() {
    /** @type {Map<string, Set<(payload?: unknown) => void>>} */
    this.listeners = new Map();
  }

  /**
   * Subscribe a listener to an event name.
   * Returns an unsubscribe function for convenient cleanup.
   * @param {string} event
   * @param {(payload?: unknown) => void} handler
   * @returns {() => void}
   */
  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    const bucket = this.listeners.get(event);
    bucket.add(handler);
    return () => this.off(event, handler);
  }

  /**
   * Subscribe a listener that runs at most once.
   * @param {string} event
   * @param {(payload?: unknown) => void} handler
   * @returns {() => void}
   */
  once(event, handler) {
    const unsubscribe = this.on(event, (payload) => {
      unsubscribe();
      handler(payload);
    });
    return unsubscribe;
  }

  /**
   * Remove a specific listener from an event name.
   * @param {string} event
   * @param {(payload?: unknown) => void} handler
   */
  off(event, handler) {
    const bucket = this.listeners.get(event);
    if (!bucket) {
      return;
    }
    bucket.delete(handler);
    if (bucket.size === 0) {
      this.listeners.delete(event);
    }
  }

  /**
   * Emit an event with an optional payload.
   * @param {string} event
   * @param {unknown} [payload]
   */
  emit(event, payload) {
    const bucket = this.listeners.get(event);
    if (!bucket) {
      return;
    }
    for (const handler of [...bucket]) {
      handler(payload);
    }
  }

  /**
   * Remove all listeners, or all listeners for a specific event.
   * @param {string} [event]
   */
  clear(event) {
    if (event) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.clear();
  }
}
