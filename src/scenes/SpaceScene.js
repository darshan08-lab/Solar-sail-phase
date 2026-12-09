import { Starfield } from "../world/Starfield.js";
import { DistantPlanets } from "../world/DistantPlanets.js";

/**
 * Main Phase 1 deep-space scene displaying the responsive cosmic backdrop.
 */
export class SpaceScene {
  constructor() {
    this.starfield = new Starfield();
    this.planets = new DistantPlanets();
    this.elapsedTime = 0;
  }

  /**
   * Initialize scene resources with shared engine services.
   * @param {object} context
   */
  init(context) {
    this.context = context;
  }

  /**
   * Synchronize world layers when the canvas viewport changes.
   * @param {object} viewport
   */
  resize(viewport) {
    this.starfield.resize(viewport);
    this.planets.resize(viewport);
  }

  /**
   * Advance stars and distant celestial bodies.
   * @param {number} dt
   * @param {object} frameContext
   */
  update(dt, frameContext) {
    this.elapsedTime += dt;
    const input = frameContext?.input ?? null;
    this.starfield.update(dt, input);
    this.planets.update(dt, input);
  }

  /**
   * Render deep-space gradient, starfield layers, and distant planets.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, viewport) {
    this._renderBackdrop(ctx, viewport);
    this.starfield.render(ctx, viewport);
    this.planets.render(ctx, viewport);
  }

  /**
   * Fill the base deep-space gradient across the responsive viewport.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   */
  _renderBackdrop(ctx, viewport) {
    const { width, height } = viewport;
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#02050d");
    gradient.addColorStop(0.55, "#060d20");
    gradient.addColorStop(1, "#0b142c");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}
