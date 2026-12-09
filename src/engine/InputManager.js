import { clamp } from "../utils/math.js";

const PREVENT_SCROLL_CODES = new Set([
  "Space",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

/**
 * Reusable keyboard, mouse, and touch-drag input state tracker.
 */
export class InputManager {
  /**
   * @param {HTMLElement | Window | null} [target]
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
      movedThisFrame: false,
      dragDeltaX: 0,
      dragDeltaY: 0,
      pointerType: "mouse",
    };

    this.wheelDelta = 0;

    this._onKeyDown = (event) => {
      const code = event.code || event.key;
      const tag = event.target?.tagName;
      if (
        PREVENT_SCROLL_CODES.has(code) &&
        tag !== "INPUT" &&
        tag !== "TEXTAREA" &&
        tag !== "SELECT"
      ) {
        event.preventDefault?.();
      }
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
      const prevX = this.pointer.x;
      const prevY = this.pointer.y;
      const wasActive = this.pointer.active;

      this._updatePointerCoords(event);
      this.pointer.active = true;
      this.pointer.movedThisFrame = true;

      if (this.pointer.isDown && wasActive) {
        this.pointer.dragDeltaX += this.pointer.x - prevX;
        this.pointer.dragDeltaY += this.pointer.y - prevY;
      }
    };

    this._onPointerDown = (event) => {
      this._updatePointerCoords(event);
      this.pointer.isDown = true;
      this.pointer.active = true;
      this.pointer.dragDeltaX = 0;
      this.pointer.dragDeltaY = 0;
    };

    this._onPointerUp = () => {
      this.pointer.isDown = false;
    };

    this._onTouchMove = (event) => {
      event.preventDefault?.();
    };

    this._onWheel = (event) => {
      this.wheelDelta += Number(event.deltaY || 0);
    };

    this._onBlur = () => {
      this.keysDown.clear();
      this.keysPressed.clear();
      this.keysReleased.clear();
      this.pointer.isDown = false;
      this.pointer.dragDeltaX = 0;
      this.pointer.dragDeltaY = 0;
      this.wheelDelta = 0;
    };
  }

  /**
   * Attach DOM event listeners for keyboard, pointer, and wheel tracking.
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
    this.target.addEventListener("touchmove", this._onTouchMove, { passive: false });
    this.target.addEventListener("wheel", this._onWheel, { passive: true });
    keyTarget.addEventListener("pointerup", this._onPointerUp);
    keyTarget.addEventListener("pointercancel", this._onPointerUp);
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
   * Clear single-frame edge-triggered states and motion deltas at the end of a frame.
   */
  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointer.movedThisFrame = false;
    this.pointer.dragDeltaX = 0;
    this.pointer.dragDeltaY = 0;
    this.wheelDelta = 0;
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
    this.target.removeEventListener("touchmove", this._onTouchMove);
    this.target.removeEventListener("wheel", this._onWheel);
    keyTarget.removeEventListener("pointerup", this._onPointerUp);
    keyTarget.removeEventListener("pointercancel", this._onPointerUp);
  }

  /**
   * Update pixel and normalized [-1, 1] pointer coordinates relative to target/viewport.
   * @param {PointerEvent} event
   */
  _updatePointerCoords(event) {
    let width =
      typeof window !== "undefined" && window.innerWidth
        ? window.innerWidth
        : 1;
    let height =
      typeof window !== "undefined" && window.innerHeight
        ? window.innerHeight
        : 1;
    let offsetX = event.clientX ?? 0;
    let offsetY = event.clientY ?? 0;

    if (this.target && typeof this.target.getBoundingClientRect === "function") {
      const rect = this.target.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        width = rect.width;
        height = rect.height;
        offsetX -= rect.left;
        offsetY -= rect.top;
      }
    }

    this.pointer.x = offsetX;
    this.pointer.y = offsetY;
    this.pointer.normalizedX = clamp((offsetX / width) * 2 - 1, -1, 1);
    this.pointer.normalizedY = clamp((offsetY / height) * 2 - 1, -1, 1);
    if (event.pointerType) {
      this.pointer.pointerType = event.pointerType;
    }
  }
}
