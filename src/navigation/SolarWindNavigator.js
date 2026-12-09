import { clamp } from "../utils/math.js";
import { computeSolarSailForce } from "../physics/SolarSailPhysics.js";
import { normalizeAngle } from "../entities/Spaceship.js";

export const NAVIGATION_DESTINATIONS = [
  { name: "Solis Relay Alpha", zone: "Solis Tailstream", x: -380, y: 140, radius: 42 },
  { name: "Azure Spire", zone: "Azure Jetstream", x: -1020, y: 480, radius: 44 },
  { name: "Nebula Observatory", zone: "Nebula Doldrums", x: -820, y: -880, radius: 44 },
  { name: "Helios Gate", zone: "Helios Gale", x: 1020, y: -1160, radius: 44 },
  { name: "Ember Outpost", zone: "Ember Crosswind", x: 1220, y: 860, radius: 44 },
  { name: "Polar Beacon", zone: "Polar Shear", x: -120, y: 1380, radius: 44 },
];

/**
 * Coordinates solar-wind-dependent target destinations, route navigation markers,
 * and optimal sail-angle tacking guidance.
 */
export class SolarWindNavigator {
  constructor() {
    this.destinationIndex = 0;
    this.destinationsReached = 0;
    this.time = 0;
    this.activeDestination = { ...NAVIGATION_DESTINATIONS[0] };
    this.markers = [];
    this._buildRouteMarkers(0, 0);
  }

  /**
   * Reset expedition route back to the first target destination.
   * @param {number} [shipX=0]
   * @param {number} [shipY=0]
   */
  reset(shipX = 0, shipY = 0) {
    this.destinationIndex = 0;
    this.destinationsReached = 0;
    this.time = 0;
    this.activeDestination = { ...NAVIGATION_DESTINATIONS[0] };
    this._buildRouteMarkers(shipX, shipY);
  }

  /**
   * Restore navigator state from a saved snapshot.
   * @param {number} destinationIndex
   * @param {number} destinationsReached
   * @param {number} shipX
   * @param {number} shipY
   */
  restore(destinationIndex = 0, destinationsReached = 0, shipX = 0, shipY = 0) {
    this.destinationIndex = Math.max(0, Math.floor(destinationIndex));
    this.destinationsReached = Math.max(0, Math.floor(destinationsReached));
    this.activeDestination = {
      ...NAVIGATION_DESTINATIONS[
        this.destinationIndex % NAVIGATION_DESTINATIONS.length
      ],
    };
    this._buildRouteMarkers(shipX, shipY);
  }

  /**
   * Advance marker animations, check marker flybys and destination arrival.
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{ reached: boolean, destination: object, markerPassed: boolean }}
   */
  update(dt, ship) {
    this.time += dt;
    let markerPassed = false;

    for (const m of this.markers) {
      if (m.passed) {
        continue;
      }
      if (Math.hypot(ship.x - m.x, ship.y - m.y) <= ship.collisionRadius + 34) {
        m.passed = true;
        markerPassed = true;
      }
    }

    const dest = this.activeDestination;
    const dist = Math.hypot(dest.x - ship.x, dest.y - ship.y);
    if (dist <= ship.collisionRadius + dest.radius) {
      const completed = dest;
      this.destinationsReached += 1;
      this.destinationIndex =
        (this.destinationIndex + 1) % NAVIGATION_DESTINATIONS.length;
      this.activeDestination = {
        ...NAVIGATION_DESTINATIONS[this.destinationIndex],
      };
      ship.energy = clamp(ship.energy + 25, 0, 100);
      this._buildRouteMarkers(ship.x, ship.y);
      return {
        reached: true,
        destination: completed,
        markerPassed,
      };
    }

    return {
      reached: false,
      destination: dest,
      markerPassed,
    };
  }

  /**
   * Compute optimal sail trim angle and tacking telemetry relative to the active destination.
   * Evaluates candidate sail angles using actual specular solar sail physics.
   *
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {object} solarWind
   * @returns {{
   *   destinationName: string,
   *   destinationZone: string,
   *   distanceKm: number,
   *   bearingAngle: number,
   *   bearingDeg: number,
   *   windRelativeToBearingDeg: number,
   *   recommendedSailAngleDeg: number,
   *   sailTrimDeltaDeg: number,
   *   thrustAlignment: number,
   *   tackingMode: string
   * }}
   */
  computeGuidance(ship, solarWind) {
    const dest = this.activeDestination;
    const dx = dest.x - ship.x;
    const dy = dest.y - ship.y;
    const distance = Math.hypot(dx, dy);
    const bearingAngle = Math.atan2(dy, dx);
    const targetDirX = distance > 0.001 ? dx / distance : 1;
    const targetDirY = distance > 0.001 ? dy / distance : 0;

    const windAngle = Math.atan2(solarWind.directionY, solarWind.directionX);
    const windRelRad = normalizeAngle(bearingAngle - windAngle);
    const windRelDeg = Math.round((windRelRad * 180) / Math.PI);

    // Search candidate local sail angles [-80..80] to maximize thrust toward target.
    let bestAngleDeg = 0;
    let bestForwardProjection = -Infinity;

    for (let deg = -80; deg <= 80; deg += 5) {
      const sailWorldAngle = ship.rotation + (deg * Math.PI) / 180;
      const force = computeSolarSailForce({
        sailWorldAngle,
        windStrength: solarWind.strength,
        windDirectionX: solarWind.directionX,
        windDirectionY: solarWind.directionY,
        mass: ship.mass,
      });
      const projection =
        force.forceX * targetDirX + force.forceY * targetDirY;
      if (projection > bestForwardProjection) {
        bestForwardProjection = projection;
        bestAngleDeg = deg;
      }
    }

    const currentForceMag = ship.lastForce?.forceMagnitude ?? 0;
    const thrustAlignment =
      currentForceMag > 0.01
        ? clamp(
            (ship.lastForce.forceX * targetDirX +
              ship.lastForce.forceY * targetDirY) /
              currentForceMag,
            -1,
            1
          )
        : 0;

    let tackingMode = "Crosswind Tack";
    if (solarWind.strength < 0.72) {
      tackingMode = "Doldrums — Low Wind";
    } else if (Math.abs(windRelDeg) <= 28) {
      tackingMode = "Downwind Run";
    } else if (Math.abs(windRelDeg) > 88) {
      tackingMode = "Headwind Tack";
    }

    return {
      destinationName: dest.name,
      destinationZone: dest.zone,
      distanceKm: Math.round(distance * 3.8),
      bearingAngle,
      bearingDeg: Math.round((bearingAngle * 180) / Math.PI),
      windRelativeToBearingDeg: windRelDeg,
      recommendedSailAngleDeg: bestAngleDeg,
      sailTrimDeltaDeg: Math.round(bestAngleDeg - ship.sailAngle),
      thrustAlignment,
      tackingMode,
    };
  }

  /**
   * Render navigation route markers, target destination lock, and ship-relative bearing pip.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {boolean} [reducedMotion=false]
   */
  render(ctx, camera, viewport, ship, reducedMotion = false) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;

    // 1. Faint dashed course line & diamond navigation markers.
    ctx.save();
    const shipSx = halfW + (ship.x - camera.x);
    const shipSy = halfH + (ship.y - camera.y);
    const dest = this.activeDestination;
    const destSx = halfW + (dest.x - camera.x);
    const destSy = halfH + (dest.y - camera.y);

    ctx.strokeStyle = "rgba(92, 225, 255, 0.16)";
    ctx.lineWidth = 1.3;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.moveTo(shipSx, shipSy);
    ctx.lineTo(destSx, destSy);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const m of this.markers) {
      const mx = halfW + (m.x - camera.x);
      const my = halfH + (m.y - camera.y);
      if (
        mx < -24 ||
        mx > viewport.width + 24 ||
        my < -24 ||
        my > viewport.height + 24
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(reducedMotion ? 0 : this.time * 0.8);
      ctx.fillStyle = m.passed
        ? "rgba(94, 227, 161, 0.35)"
        : "rgba(92, 225, 255, 0.68)";
      ctx.strokeStyle = m.passed
        ? "rgba(94, 227, 161, 0.65)"
        : "rgba(255, 212, 121, 0.72)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Target destination indicator (on-screen pulsing beacon or off-screen edge chevron).
    const pulse = reducedMotion ? 1 : 1 + 0.1 * Math.sin(this.time * 3.2);
    const r = dest.radius * pulse;
    const onScreen =
      destSx >= -r &&
      destSx <= viewport.width + r &&
      destSy >= -r &&
      destSy <= viewport.height + r;

    if (onScreen) {
      const aura = ctx.createRadialGradient(destSx, destSy, 4, destSx, destSy, r * 1.9);
      aura.addColorStop(0, "rgba(255, 212, 121, 0.45)");
      aura.addColorStop(0.55, "rgba(92, 225, 255, 0.2)");
      aura.addColorStop(1, "rgba(92, 225, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(destSx, destSy, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#ffd479";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(destSx, destSy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(destSx, destSy);
      ctx.rotate(reducedMotion ? 0 : -this.time * 0.6);
      ctx.strokeStyle = "#5ce1ff";
      ctx.lineWidth = 1.8;
      for (let q = 0; q < 4; q += 1) {
        const a = (q * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, a - 0.28, a + 0.28);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      const margin = 44;
      const angle = Math.atan2(destSy - halfH, destSx - halfW);
      const clampedX = clamp(destSx, margin, viewport.width - margin);
      const clampedY = clamp(destSy, margin + 56, viewport.height - margin - 76);

      ctx.save();
      ctx.translate(clampedX, clampedY);
      ctx.rotate(angle);
      ctx.fillStyle = "#ffd479";
      ctx.strokeStyle = "rgba(3, 8, 22, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-9, -8);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-9, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Ship-orbiting target destination bearing pip.
    const bearingAngle = Math.atan2(dest.y - ship.y, dest.x - ship.x);
    ctx.save();
    ctx.translate(shipSx, shipSy);
    ctx.rotate(bearingAngle);
    ctx.fillStyle = "#5ce1ff";
    ctx.beginPath();
    ctx.moveTo(96, 0);
    ctx.lineTo(86, -5);
    ctx.lineTo(88, 0);
    ctx.lineTo(86, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _buildRouteMarkers(startX, startY) {
    const dest = this.activeDestination;
    const count = 4;
    this.markers = [];
    for (let i = 1; i <= count; i += 1) {
      const t = i / (count + 1);
      this.markers.push({
        x: startX + (dest.x - startX) * t,
        y: startY + (dest.y - startY) * t,
        passed: false,
      });
    }
  }
}
