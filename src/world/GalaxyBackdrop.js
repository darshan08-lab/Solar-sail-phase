import { createSeededRng, lerp } from "../utils/math.js";

const GALAXY_COLORS = [
  "rgba(130, 182, 255, 0.65)",
  "rgba(186, 160, 255, 0.55)",
  "rgba(255, 214, 152, 0.58)",
  "rgba(104, 210, 235, 0.48)",
];

/**
 * Animated spiral galaxy backdrop rendered behind the starfield and planets.
 */
export class GalaxyBackdrop {
  /**
   * @param {object} [options]
   * @param {number} [options.seed=9012]
   * @param {number} [options.clusterCount=260]
   */
  constructor(options = {}) {
    this.seed = options.seed ?? 9012;
    this.clusterCount = options.clusterCount ?? 260;
    this.rotation = 0;
    this.time = 0;
    this.parallaxX = 0;
    this.parallaxY = 0;
    this.quality = "high";
    this.reducedMotion = false;

    this.clusters = this._generateClusters();
  }

  /**
   * Apply graphics quality or reduced-motion preferences.
   * @param {{ quality?: string, reducedMotion?: boolean }} settings
   */
  applySettings(settings = {}) {
    if (settings.quality) {
      this.quality = settings.quality;
    }
    if (typeof settings.reducedMotion === "boolean") {
      this.reducedMotion = settings.reducedMotion;
    }
  }

  /**
   * Advance subtle galactic rotation and pointer parallax.
   * @param {number} dt
   * @param {{ pointer?: { normalizedX: number, normalizedY: number, active: boolean } }} [input]
   */
  update(dt, input) {
    this.time += dt;
    if (!this.reducedMotion) {
      this.rotation += dt * 0.018;
    }

    const targetX = input?.pointer?.active ? -input.pointer.normalizedX : 0;
    const targetY = input?.pointer?.active ? -input.pointer.normalizedY : 0;
    const smoothing = Math.min(1, dt * 2.0);
    this.parallaxX = lerp(this.parallaxX, targetX, smoothing);
    this.parallaxY = lerp(this.parallaxY, targetY, smoothing);
  }

  /**
   * Draw the luminous galactic core and rotating spiral dust arms.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, viewport) {
    const { width, height } = viewport;
    const minDim = Math.min(width, height);
    const cx = width * 0.52 + this.parallaxX * 5;
    const cy = height * 0.44 + this.parallaxY * 5;
    const galaxyRadius = Math.max(180, minDim * 0.56);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.32);
    ctx.scale(1.28, 0.62);

    // Outer galactic halo.
    const halo = ctx.createRadialGradient(0, 0, galaxyRadius * 0.05, 0, 0, galaxyRadius);
    halo.addColorStop(0, "rgba(255, 224, 178, 0.22)");
    halo.addColorStop(0.28, "rgba(116, 152, 245, 0.14)");
    halo.addColorStop(0.65, "rgba(68, 52, 138, 0.07)");
    halo.addColorStop(1, "rgba(4, 8, 22, 0)");

    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, galaxyRadius, 0, Math.PI * 2);
    ctx.fill();

    // Spiral arm star/nebula clusters.
    const drawCount =
      this.quality === "balanced"
        ? Math.ceil(this.clusters.length * 0.55)
        : this.clusters.length;

    for (let i = 0; i < drawCount; i += 1) {
      const c = this.clusters[i];
      const angle = c.angle + this.rotation * c.orbitSpeed;
      const dist = c.distance * galaxyRadius;
      const x = Math.cos(angle) * dist;
      const y = Math.sin(angle) * dist;
      const size = c.size * (galaxyRadius / 380);
      const pulse = this.reducedMotion
        ? 1
        : 0.82 + 0.18 * Math.sin(this.time * c.twinkleSpeed + c.phase);

      ctx.globalAlpha = c.alpha * pulse;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm galactic nucleus.
    const core = ctx.createRadialGradient(0, 0, 2, 0, 0, galaxyRadius * 0.22);
    core.addColorStop(0, "rgba(255, 248, 226, 0.55)");
    core.addColorStop(0.4, "rgba(255, 206, 144, 0.24)");
    core.addColorStop(1, "rgba(255, 190, 120, 0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, galaxyRadius * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _generateClusters() {
    const rng = createSeededRng(this.seed);
    const armCount = 3;
    const clusters = [];

    for (let i = 0; i < this.clusterCount; i += 1) {
      const arm = i % armCount;
      const distance = Math.pow(rng(), 0.78);
      const baseAngle = (arm / armCount) * Math.PI * 2;
      const spiralTwist = distance * 3.8;
      const scatter = (rng() - 0.5) * (0.45 + distance * 0.65);

      clusters.push({
        angle: baseAngle + spiralTwist + scatter,
        distance: 0.06 + distance * 0.92,
        orbitSpeed: lerp(1.35, 0.55, distance),
        size: lerp(1.4, 9.5, Math.pow(rng(), 1.6)),
        alpha: lerp(0.08, 0.34, 1 - distance * 0.55) * lerp(0.6, 1.0, rng()),
        twinkleSpeed: lerp(0.5, 1.8, rng()),
        phase: rng() * Math.PI * 2,
        color: GALAXY_COLORS[Math.floor(rng() * GALAXY_COLORS.length)],
      });
    }

    return clusters;
  }
}
