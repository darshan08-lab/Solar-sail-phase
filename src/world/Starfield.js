import { createSeededRng, lerp, wrap } from "../utils/math.js";

const STAR_PALETTE = [
  "#ffffff",
  "#d9e9ff",
  "#b8d4ff",
  "#fff1cf",
  "#ffd9a3",
];

const DEFAULT_LAYERS = [
  { count: 140, minRadius: 0.5, maxRadius: 1.05, speedX: -0.0022, speedY: 0.0007, parallax: 6, baseAlpha: 0.55 },
  { count: 80, minRadius: 0.9, maxRadius: 1.6, speedX: -0.0048, speedY: 0.0014, parallax: 14, baseAlpha: 0.78 },
  { count: 36, minRadius: 1.3, maxRadius: 2.3, speedX: -0.0085, speedY: 0.0022, parallax: 26, baseAlpha: 0.95 },
];

/**
 * Multi-layered parallax starfield rendered in normalized viewport coordinates.
 */
export class Starfield {
  /**
   * @param {object} [options]
   * @param {number} [options.seed=4207]
   * @param {Array<object>} [options.layers]
   */
  constructor(options = {}) {
    this.seed = options.seed ?? 4207;
    this.layerConfigs = options.layers ?? DEFAULT_LAYERS;
    this.layers = [];
    this.time = 0;
    this.parallaxX = 0;
    this.parallaxY = 0;
    this._densityScale = 1;

    this._generateStars();
  }

  /**
   * Adjust star density slightly for very large or compact viewports.
   * @param {{ width: number, height: number }} viewport
   */
  resize(viewport) {
    const area = viewport.width * viewport.height;
    this._densityScale = area < 450000 ? 0.75 : 1;
  }

  /**
   * Advance drift, twinkling phase, and smoothed pointer/camera parallax.
   * @param {number} dt
   * @param {{ pointer?: { normalizedX: number, normalizedY: number, active: boolean } }} [input]
   * @param {{ dx?: number, dy?: number }} [cameraDelta]
   */
  update(dt, input, cameraDelta = null) {
    this.time += dt;

    const targetX = input?.pointer?.active ? -input.pointer.normalizedX : 0;
    const targetY = input?.pointer?.active ? -input.pointer.normalizedY : 0;
    const smoothing = Math.min(1, dt * 3.5);
    this.parallaxX = lerp(this.parallaxX, targetX, smoothing);
    this.parallaxY = lerp(this.parallaxY, targetY, smoothing);

    const camDx = cameraDelta?.dx ?? 0;
    const camDy = cameraDelta?.dy ?? 0;

    for (const layer of this.layers) {
      const depthScale = layer.parallax / 14;
      for (const star of layer.stars) {
        star.nx = wrap(star.nx + layer.speedX * dt - camDx * depthScale, 1);
        star.ny = wrap(star.ny + layer.speedY * dt - camDy * depthScale, 1);
      }
    }
  }

  /**
   * Draw all star layers onto the 2D context, optionally offset by world camera parallax.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   * @param {{ x: number, y: number } | null} [camera]
   */
  render(ctx, viewport, camera = null) {
    const { width, height } = viewport;
    const camX = camera?.x ?? 0;
    const camY = camera?.y ?? 0;

    ctx.save();
    for (const layer of this.layers) {
      const camScale = layer.parallax * 0.015;
      const offsetX = this.parallaxX * layer.parallax - camX * camScale;
      const offsetY = this.parallaxY * layer.parallax - camY * camScale;
      const drawLimit = Math.ceil(layer.stars.length * this._densityScale);

      for (let i = 0; i < drawLimit; i += 1) {
        const star = layer.stars[i];
        const x = wrap(star.nx * width + offsetX, width);
        const y = wrap(star.ny * height + offsetY, height);
        const twinkle =
          0.68 + 0.32 * Math.sin(this.time * star.twinkleSpeed + star.phase);
        const alpha = layer.baseAlpha * star.brightness * twinkle;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = star.color;

        if (star.radius > 1.75) {
          ctx.beginPath();
          ctx.arc(x, y, star.radius * 2.1, 0, Math.PI * 2);
          ctx.globalAlpha = alpha * 0.22;
          ctx.fill();
          ctx.globalAlpha = alpha;
        }

        ctx.beginPath();
        ctx.arc(x, y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Populate deterministic star coordinates and visual properties per layer.
   */
  _generateStars() {
    const rng = createSeededRng(this.seed);
    this.layers = this.layerConfigs.map((config) => {
      const stars = [];
      for (let i = 0; i < config.count; i += 1) {
        stars.push({
          nx: rng(),
          ny: rng(),
          radius: lerp(config.minRadius, config.maxRadius, rng()),
          brightness: lerp(0.45, 1.0, rng()),
          twinkleSpeed: lerp(0.8, 2.8, rng()),
          phase: rng() * Math.PI * 2,
          color: STAR_PALETTE[Math.floor(rng() * STAR_PALETTE.length)],
        });
      }
      return { ...config, stars };
    });
  }
}
