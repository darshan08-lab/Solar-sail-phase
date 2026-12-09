import { clamp } from "../utils/math.js";

const BEACON_OFFSETS_DEG = [-36, 40, -45, 28, 0, -52, 46];

/**
 * Physics-driven solar navigation waypoint system requiring sail-angle tacking.
 */
export class NavigationBeacons {
  /**
   * @param {object} [options]
   * @param {number} [options.beaconRadius=32]
   */
  constructor(options = {}) {
    this.beaconRadius = options.beaconRadius ?? 32;
    this.beaconsCollected = 0;
    this.time = 0;
    this.activeBeacon = null;
  }

  /**
   * Reset beacon counter and spawn the initial waypoint relative to solar wind.
   * @param {number} shipX
   * @param {number} shipY
   * @param {number} windAngle
   * @param {number} [maxRadius=2800]
   */
  reset(shipX, shipY, windAngle, maxRadius = 2800) {
    this.beaconsCollected = 0;
    this.time = 0;
    this.maxRadius = maxRadius;
    this.spawnNext(shipX, shipY, windAngle);
  }

  /**
   * Spawn the next navigation beacon at a crosswind or downwind angle from the ship,
   * clamped cleanly inside the charted exploration boundary.
   * @param {number} shipX
   * @param {number} shipY
   * @param {number} windAngle
   * @returns {object}
   */
  spawnNext(shipX, shipY, windAngle) {
    const offsetDeg =
      BEACON_OFFSETS_DEG[this.beaconsCollected % BEACON_OFFSETS_DEG.length];
    const spawnAngle = windAngle + (offsetDeg * Math.PI) / 180;
    const distance = 440 + (this.beaconsCollected % 3) * 90;

    let bx = shipX + Math.cos(spawnAngle) * distance;
    let by = shipY + Math.sin(spawnAngle) * distance;
    const limit = this.maxRadius ?? 2800;
    const distFromOrigin = Math.hypot(bx, by);
    if (distFromOrigin > limit && distFromOrigin > 0) {
      const scale = limit / distFromOrigin;
      bx *= scale;
      by *= scale;
    }

    this.activeBeacon = {
      x: bx,
      y: by,
      radius: this.beaconRadius,
      offsetDeg,
      initialDistance: distance,
    };
    return this.activeBeacon;
  }

  /**
   * Advance beacon pulse timer and check whether the ship intercepted the active beacon.
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {number} windAngle
   * @returns {{ collected: boolean, beacon: object | null, distanceToBeacon: number }}
   */
  update(dt, ship, windAngle) {
    this.time += dt;
    if (!this.activeBeacon) {
      this.spawnNext(ship.x, ship.y, windAngle);
    }

    const dx = this.activeBeacon.x - ship.x;
    const dy = this.activeBeacon.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const captureDist = ship.collisionRadius + this.activeBeacon.radius;

    if (dist <= captureDist) {
      const collectedBeacon = this.activeBeacon;
      this.beaconsCollected += 1;
      ship.energy = clamp(ship.energy + 22, 0, 100);
      this.spawnNext(ship.x, ship.y, windAngle);
      return {
        collected: true,
        beacon: collectedBeacon,
        distanceToBeacon: Math.hypot(
          this.activeBeacon.x - ship.x,
          this.activeBeacon.y - ship.y
        ),
      };
    }

    return {
      collected: false,
      beacon: this.activeBeacon,
      distanceToBeacon: dist,
    };
  }

  /**
   * Render the active solar beacon and an edge directional guide when off-screen.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   * @param {boolean} [reducedMotion=false]
   */
  render(ctx, camera, viewport, reducedMotion = false) {
    if (!this.activeBeacon) {
      return;
    }

    const sx = viewport.width * 0.5 + (this.activeBeacon.x - camera.x);
    const sy = viewport.height * 0.5 + (this.activeBeacon.y - camera.y);
    const pulse = reducedMotion ? 1 : 1 + 0.12 * Math.sin(this.time * 3.5);
    const r = this.activeBeacon.radius * pulse;

    const margin = 42;
    const onScreen =
      sx >= -r &&
      sx <= viewport.width + r &&
      sy >= -r &&
      sy <= viewport.height + r;

    ctx.save();
    if (onScreen) {
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, r * 1.9);
      glow.addColorStop(0, "rgba(92, 225, 255, 0.52)");
      glow.addColorStop(0.55, "rgba(255, 212, 121, 0.24)");
      glow.addColorStop(1, "rgba(92, 225, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(92, 225, 255, 0.88)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 212, 121, 0.78)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.58, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#e8fbff";
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Off-screen directional waypoint marker clamped cleanly inside viewport bounds.
      const cx = viewport.width * 0.5;
      const cy = viewport.height * 0.5;
      const angle = Math.atan2(sy - cy, sx - cx);
      const clampedX = clamp(sx, margin, viewport.width - margin);
      const clampedY = clamp(sy, margin + 52, viewport.height - margin - 72);

      ctx.translate(clampedX, clampedY);
      ctx.rotate(angle);
      ctx.fillStyle = "rgba(92, 225, 255, 0.9)";
      ctx.strokeStyle = "rgba(3, 8, 22, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
