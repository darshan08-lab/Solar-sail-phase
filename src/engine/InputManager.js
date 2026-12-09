import { clamp } from "../utils/math.js";

/**
 * Reusable keyboard and pointer input state tracker.
 */
export class InputManager {
  /**
   * @param {HTMLElement | Window} [target]
   */
  constructor(target = typeof window !== "undefined" ? window : null) {
    this.target = target;
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    this.pointer = {
      x: 0,
      y: 0,
      normalizedX: 0,
      normalizedY: 0,
      isDown: false,
      active: false,
    };

    this._onKeyDown = (event) => {
      const code = event.code || event.key;
      if (!this.keysDown.has(code)) {
        this.keysPressed.add(code);
      }
      this.keysDown.add(code);
    };

    this._onKeyUp = (event) => {
      const code = event.code || event.key;
      this.keysDown.delete(code);
      this.keysReleased.add(code);
    };

    this._onPointerMove = (event) => {
      this._updatePointerCoords(event);
      this.pointer.active = true;
    };

    this._onPointerDown = (event) => {
      this._updatePointerCoords(event);
      this.pointer.isDown = true;
      this.pointer.active = true;
    };

    this._onPointerUp = () => {
      this.pointer.isDown = false;
    };

    this._onBlur = () => {
      this.keysDown.clear();
      this.keysPressed.clear();
      this.keysReleased.clear();
      this.pointer.isDown = false;
    };
  }

  /**
   * Attach DOM event listeners for keyboard and pointer tracking.
   */
  attach() {
    if (!this.target || typeof this.target.addEventListener !== "function") {
      return;
    }

    const keyTarget = typeof window !== "undefined" ? window : this.target;
    keyTarget.addEventListener("keydown", this._onKeyDown);
    keyTarget.addEventListener("keyup", this._onKeyUp);
    keyTarget.addEventListener("blur", this._onBlur);

    this.target.addEventListener("pointermove", this._onPointerMove);
    this.target.addEventListener("pointerdown", this._onPointerDown);
    keyTarget.addEventListener("pointerup", this._onPointerUp);
  }

  /**
   * Check whether a key is currently held down.
   * @param {string} code
   * @returns {boolean}
   */
  isKeyDown(code) {
    return this.keysDown.has(code);
  }

  /**
   * Check whether a key was newly pressed during the current frame.
   * @param {string} code
   * @returns {boolean}
   */
  wasKeyPressed(code) {
    return this.keysPressed.has(code);
  }

  /**
   * Check whether a key was released during the current frame.
   * @param {string} code
   * @returns {boolean}
   */
  wasKeyReleased(code) {
    return this.keysReleased.has(code);
  }

  /**
   * Clear single-frame edge-triggered key states at the end of a frame.
   */
  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
  }

  /**
   * Detach all registered DOM event listeners.
   */
  detach() {
    if (!this.target || typeof this.target.removeEventListener !== "function") {
      return;
    }

    const keyTarget = typeof window !== "undefined" ? window : this.target;
    keyTarget.removeEventListener("keydown", this._onKeyDown);
    keyTarget.removeEventListener("keyup", this._onKeyUp);
    keyTarget.removeEventListener("blur", this._onBlur);

    this.target.removeEventListener("pointermove", this._onPointerMove);
    this.target.removeEventListener("pointerdown", this._onPointerDown);
    keyTarget.removeEventListener("pointerup", this._onPointerUp);
  }

  /**
   * Update pixel and normalized [-1, 1] pointer coordinates relative to viewport.
   * @param {PointerEvent} event
   */
  _updatePointerCoords(event) {
    const width =
      typeof window !== "undefined" && window.innerWidth
        ? window.innerWidth
        : 1;
    const height =
      typeof window !== "undefined" && window.innerHeight
        ? window.innerHeight
        : 1;

    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    this.pointer.normalizedX = clamp((event.clientX / width) * 2 - 1, -1, 1);
    this.pointer.normalizedY = clamp((event.clientY / height) * 2 - 1, -1, 1);
  }
}
