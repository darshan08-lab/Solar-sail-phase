import { GalaxyBackdrop } from "../world/GalaxyBackdrop.js";
import { Starfield } from "../world/Starfield.js";
import { DistantPlanets } from "../world/DistantPlanets.js";

/**
 * Animated deep-space and spiral-galaxy scene powering the Main Menu backdrop.
 */
export class SpaceScene {
  constructor() {
    this.galaxy = new GalaxyBackdrop();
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
   * Apply graphics quality or motion settings to background layers.
   * @param {object} settings
   */
  applySettings(settings) {
    this.galaxy.applySettings(settings);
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
   * Advance galaxy, stars, and distant celestial bodies.
   * @param {number} dt
   * @param {object} frameContext
   */
  update(dt, frameContext) {
    this.elapsedTime += dt;
    const input = frameContext?.input ?? null;
    const cameraDelta = frameContext?.cameraDelta ?? null;
    this.galaxy.update(dt, input);
    this.starfield.update(dt, input, cameraDelta);
    this.planets.update(dt, input);
  }

  /**
   * Render deep-space gradient, spiral galaxy, starfield layers, and distant planets.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, viewport) {
    this._renderBackdrop(ctx, viewport);
    this.galaxy.render(ctx, viewport);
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
