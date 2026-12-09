import { clamp } from "../utils/math.js";

/**
 * Manages a responsive HTML5 2D Canvas with HiDPI devicePixelRatio scaling.
 */
export class CanvasManager {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} [options]
   * @param {HTMLElement | null} [options.container]
   * @param {number} [options.maxDpr=2]
   * @param {number} [options.referenceWidth=1280]
   * @param {number} [options.referenceHeight=720]
   * @param {(viewport: object) => void} [options.onResize]
   */
  constructor(canvas, options = {}) {
    if (!canvas) {
      throw new Error("CanvasManager requires a valid HTMLCanvasElement.");
    }

    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false });
    if (!this.context) {
      throw new Error("Unable to acquire 2D rendering context.");
    }

    this.container = options.container ?? canvas.parentElement ?? null;
    this.maxDpr = options.maxDpr ?? 2;
    this.referenceWidth = options.referenceWidth ?? 1280;
    this.referenceHeight = options.referenceHeight ?? 720;
    this.onResize = options.onResize ?? null;

    this.viewport = {
      width: 0,
      height: 0,
      dpr: 1,
      scale: 1,
      aspect: 1,
      orientation: "landscape",
      centerX: 0,
      centerY: 0,
    };

    this._resizeObserver = null;
    this._handleWindowResize = () => this.resize();
  }

  /**
   * Adjust maximum devicePixelRatio cap (e.g. 1.25 for balanced mobile GPU vs 2 for high).
   * @param {number} nextMaxDpr
   */
  setMaxDpr(nextMaxDpr) {
    this.maxDpr = clamp(Number(nextMaxDpr) || 1, 1, 3);
    if (this.viewport.width > 0) {
      this.resize();
    }
  }

  /**
   * Measure container/window dimensions and attach responsive resize listeners.
   * @returns {object} Initial viewport metrics.
   */
  init() {
    const initial = this.resize();

    if (typeof ResizeObserver !== "undefined" && this.container) {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.container);
    }

    if (typeof window !== "undefined") {
      window.addEventListener("resize", this._handleWindowResize);
      window.addEventListener("orientationchange", this._handleWindowResize);
    }

    return initial;
  }

  /**
   * Synchronize canvas backing buffer and CSS dimensions with current viewport.
   * @returns {object} Updated viewport metrics.
   */
  resize() {
    const bounds = this._measureBounds();
    const width = Math.max(1, Math.round(bounds.width));
    const height = Math.max(1, Math.round(bounds.height));
    const rawDpr =
      typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const dpr = clamp(rawDpr, 1, this.maxDpr);

    const backingWidth = Math.max(1, Math.round(width * dpr));
    const backingHeight = Math.max(1, Math.round(height * dpr));

    const changed =
      this.viewport.width !== width ||
      this.viewport.height !== height ||
      this.viewport.dpr !== dpr;

    if (this.canvas.width !== backingWidth) {
      this.canvas.width = backingWidth;
    }
    if (this.canvas.height !== backingHeight) {
      this.canvas.height = backingHeight;
    }

    if (this.canvas.style) {
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }

    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scale = Math.min(
      width / this.referenceWidth,
      height / this.referenceHeight
    );

    this.viewport = {
      width,
      height,
      dpr,
      scale,
      aspect: width / height,
      orientation: height > width ? "portrait" : "landscape",
      centerX: width * 0.5,
      centerY: height * 0.5,
    };

    if (changed && typeof this.onResize === "function") {
      this.onResize(this.viewport);
    }

    return this.viewport;
  }

  /**
   * Prepare the 2D context for a clean frame using logical CSS pixel coordinates.
   */
  beginFrame() {
    const { dpr, width, height } = this.viewport;
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.context.clearRect(0, 0, width, height);
  }

  /**
   * Clean up resize observers and event listeners.
   */
  destroy() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }

    if (typeof window !== "undefined") {
      window.removeEventListener("resize", this._handleWindowResize);
      window.removeEventListener("orientationchange", this._handleWindowResize);
    }
  }

  /**
   * Measure target container bounds with safe fallback to window dimensions.
   * @returns {{ width: number, height: number }}
   */
  _measureBounds() {
    if (this.container && typeof this.container.getBoundingClientRect === "function") {
      const rect = this.container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return { width: rect.width, height: rect.height };
      }
    }

    if (typeof window !== "undefined") {
      return {
        width: window.innerWidth || this.referenceWidth,
        height: window.innerHeight || this.referenceHeight,
      };
    }

    return {
      width: this.referenceWidth,
      height: this.referenceHeight,
    };
  }
}
