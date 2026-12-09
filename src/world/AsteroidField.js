import { createSeededRng, lerp } from "../utils/math.js";

/**
 * Procedural drifting asteroid field with circle-based collision detection and recycling.
 */
export class AsteroidField {
  /**
   * @param {object} [options]
   * @param {number} [options.count=16]
   * @param {number} [options.fieldRadius=1350]
   * @param {number} [options.safeSpawnRadius=240]
   * @param {number} [options.seed=3341]
   */
  constructor(options = {}) {
    this.count = options.count ?? 16;
    this.fieldRadius = options.fieldRadius ?? 1350;
    this.safeSpawnRadius = options.safeSpawnRadius ?? 240;
    this.seed = options.seed ?? 3341;
    this.rng = createSeededRng(this.seed);
    this.asteroids = [];
    this.reset(0, 0);
  }

  /**
   * Regenerate all asteroids cleanly outside the ship's starting safe zone.
   * @param {number} [centerX=0]
   * @param {number} [centerY=0]
   */
  reset(centerX = 0, centerY = 0) {
    this.rng = createSeededRng(this.seed);
    this.asteroids = [];
    for (let i = 0; i < this.count; i += 1) {
      this.asteroids.push(
        this._spawnAsteroid(centerX, centerY, this.safeSpawnRadius)
      );
    }
  }

  /**
   * Advance asteroid drift/rotation and recycle asteroids that fall far outside the field.
   * @param {number} dt
   * @param {number} centerX
   * @param {number} centerY
   */
  update(dt, centerX, centerY) {
    const recycleDistSq = (this.fieldRadius * 1.15) ** 2;

    for (let i = 0; i < this.asteroids.length; i += 1) {
      const a = this.asteroids[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rotation += a.spin * dt;

      const dx = a.x - centerX;
      const dy = a.y - centerY;
      if (dx * dx + dy * dy > recycleDistSq) {
        this.asteroids[i] = this._spawnAsteroid(
          centerX,
          centerY,
          this.fieldRadius * 0.78
        );
      }
    }
  }

  /**
   * Detect and resolve collisions between the spacecraft and nearby asteroids.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {Array<{ obstacle: object, normalX: number, normalY: number, triggeredImpact: boolean }>}
   */
  checkCollisions(ship) {
    const impacts = [];

    for (const a of this.asteroids) {
      const dx = ship.x - a.x;
      const dy = ship.y - a.y;
      const minDist = ship.collisionRadius + a.radius;
      const distSq = dx * dx + dy * dy;

      if (distSq >= minDist * minDist) {
        continue;
      }

      const dist = Math.sqrt(distSq);
      const normalX = dist > 0.0001 ? dx / dist : 1;
      const normalY = dist > 0.0001 ? dy / dist : 0;
      const overlap = minDist - dist;

      const triggeredImpact = ship.resolveCollision(a, normalX, normalY, overlap);
      impacts.push({
        obstacle: a,
        normalX,
        normalY,
        triggeredImpact,
      });
    }

    return impacts;
  }

  /**
   * Render visible asteroids onto the 2D canvas relative to camera coordinates.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;

    ctx.save();
    for (const a of this.asteroids) {
      const sx = halfW + (a.x - camera.x);
      const sy = halfH + (a.y - camera.y);
      const pad = a.radius + 20;

      if (
        sx < -pad ||
        sx > viewport.width + pad ||
        sy < -pad ||
        sy > viewport.height + pad
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a.rotation);

      const grad = ctx.createRadialGradient(
        a.radius * 0.3,
        -a.radius * 0.3,
        a.radius * 0.15,
        0,
        0,
        a.radius * 1.1
      );
      grad.addColorStop(0, "#9aa6ba");
      grad.addColorStop(0.55, "#4c576b");
      grad.addColorStop(1, "#1a2130");

      ctx.fillStyle = grad;
      ctx.strokeStyle = "rgba(186, 206, 236, 0.25)";
      ctx.lineWidth = 1.4;

      ctx.beginPath();
      for (let i = 0; i < a.vertices.length; i += 1) {
        const v = a.vertices[i];
        if (i === 0) {
          ctx.moveTo(v.x, v.y);
        } else {
          ctx.lineTo(v.x, v.y);
        }
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  _spawnAsteroid(centerX, centerY, minRadiusFromCenter) {
    const angle = this.rng() * Math.PI * 2;
    const dist = lerp(minRadiusFromCenter, this.fieldRadius, this.rng());
    const radius = lerp(18, 44, this.rng());
    const vertexCount = 9;
    const vertices = [];

    for (let i = 0; i < vertexCount; i += 1) {
      const va = (i / vertexCount) * Math.PI * 2;
      const r = radius * lerp(0.76, 1.12, this.rng());
      vertices.push({
        x: Math.cos(va) * r,
        y: Math.sin(va) * r,
      });
    }

    return {
      x: centerX + Math.cos(angle) * dist,
      y: centerY + Math.sin(angle) * dist,
      vx: lerp(-12, 12, this.rng()),
      vy: lerp(-12, 12, this.rng()),
      rotation: this.rng() * Math.PI * 2,
      spin: lerp(-0.45, 0.45, this.rng()),
      radius,
      vertices,
    };
  }
}
