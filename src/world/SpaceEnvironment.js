import { clamp, createSeededRng, lerp } from "../utils/math.js";
import { normalizeAngle } from "../entities/Spaceship.js";

/**
 * Explorable 2D space environment containing distant galaxies, nebulae,
 * solar systems (host stars + orbiting planets), space debris, solar wind regions,
 * and exploration boundaries.
 */
export class SpaceEnvironment {
  /**
   * @param {object} [options]
   * @param {number} [options.boundaryRadius=3200]
   * @param {number} [options.seed=5150]
   */
  constructor(options = {}) {
    this.boundaryRadius = options.boundaryRadius ?? 3200;
    this.seed = options.seed ?? 5150;
    this.time = 0;
    this.quality = "high";
    this.reducedMotion = false;

    this.distantGalaxies = this._createDistantGalaxies();
    this.nebulae = this._createNebulae();
    this.solarSystems = this._createSolarSystems();
    this.windRegions = this._createWindRegions();
    this.debris = this._createDebris(36);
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
   * Reset dynamic world state (orbital angles and salvageable debris).
   */
  reset() {
    this.time = 0;
    this.solarSystems = this._createSolarSystems();
    this.debris = this._createDebris(36);
  }

  /**
   * Advance planetary orbits, debris tumbling, and dynamic solar wind zone currents.
   * @param {number} dt
   */
  update(dt) {
    this.time += dt;

    for (const region of this.windRegions) {
      region.angle = normalizeAngle(
        region.baseAngle +
          Math.sin(this.time * region.oscSpeed + region.phase) * region.oscAmp
      );
      region.strength = clamp(
        region.baseStrength +
          0.1 * Math.cos(this.time * (region.oscSpeed * 1.4) + region.phase),
        0.4,
        1.95
      );
    }

    for (const system of this.solarSystems) {
      for (const planet of system.planets) {
        planet.orbitAngle += planet.orbitSpeed * dt;
        planet.surfaceSpin = (planet.surfaceSpin ?? 0) + dt * 0.16;
        planet.x = system.star.x + Math.cos(planet.orbitAngle) * planet.orbitRadius;
        planet.y = system.star.y + Math.sin(planet.orbitAngle) * planet.orbitRadius;
      }
    }

    for (const item of this.debris) {
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.rotation += item.spin * dt;

      // Gently bounce debris back inside the exploration perimeter.
      const dist = Math.hypot(item.x, item.y);
      if (dist > this.boundaryRadius * 0.92 && dist > 0) {
        const nx = item.x / dist;
        const ny = item.y / dist;
        const vn = item.vx * nx + item.vy * ny;
        if (vn > 0) {
          item.vx -= 2 * vn * nx;
          item.vy -= 2 * vn * ny;
        }
      }
    }
  }

  /**
   * Sample the active solar wind direction, strength, and region label at (x, y).
   * Combines named solar wind regions with local host-star radiation pressure.
   * @param {number} x
   * @param {number} y
   * @returns {{
   *   regionName: string,
   *   systemName: string | null,
   *   angle: number,
   *   strength: number,
   *   directionX: number,
   *   directionY: number
   * }}
   */
  sampleSolarWind(x, y) {
    let regionName = "Interstellar Drift";
    let baseAngle = 2.68;
    let baseStrength = 0.96;

    // Check spatial wind regions; strongest overlap wins.
    let bestInfluence = 0;
    for (const region of this.windRegions) {
      const dist = Math.hypot(x - region.x, y - region.y);
      if (dist < region.radius) {
        const influence = 1 - dist / region.radius;
        if (influence > bestInfluence) {
          bestInfluence = influence;
          regionName = region.name;
          baseAngle = region.angle;
          baseStrength = region.strength;
        }
      }
    }

    // Blend outward solar pressure when flying near a solar system host star.
    let systemName = null;
    let vecX = Math.cos(baseAngle) * baseStrength;
    let vecY = Math.sin(baseAngle) * baseStrength;

    for (const system of this.solarSystems) {
      const dx = x - system.star.x;
      const dy = y - system.star.y;
      const dist = Math.hypot(dx, dy);
      if (dist < system.influenceRadius && dist > 1) {
        const starFactor = Math.pow(1 - dist / system.influenceRadius, 1.4);
        const radialStrength = system.star.windBoost * starFactor;
        vecX += (dx / dist) * radialStrength;
        vecY += (dy / dist) * radialStrength;
        if (dist < system.influenceRadius * 0.72) {
          systemName = system.name;
        }
      }
    }

    const strength = clamp(
      Math.hypot(vecX, vecY) + 0.08 * Math.sin(this.time * 0.65),
      0.55,
      1.85
    );
    const angle = Math.atan2(vecY, vecX);

    return {
      regionName,
      systemName,
      angle,
      strength,
      directionX: Math.cos(angle),
      directionY: Math.sin(angle),
    };
  }

  /**
   * Check spacecraft interactions with stars, planets, dangerous planetary regions, and space debris.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {number} [dt=0]
   * @returns {{
   *   collidedBody: object | null,
   *   salvagedDebris: number,
   *   debrisBumped: boolean,
   *   planetaryHazard: { name: string, body: object } | null
   * }}
   */
  checkInteractions(ship, dt = 0) {
    let collidedBody = null;
    let salvagedDebris = 0;
    let salvagedMetal = 0;
    let debrisBumped = false;
    let planetaryHazard = null;

    // 1. Stars, Planets & Dangerous Planetary Regions.
    for (const system of this.solarSystems) {
      const bodies = [system.star, ...system.planets];
      for (const body of bodies) {
        const dx = ship.x - body.x;
        const dy = ship.y - body.y;
        const dist = Math.hypot(dx, dy);
        const minDist = ship.collisionRadius + body.radius;

        if (dist < minDist) {
          const nx = dist > 0.0001 ? dx / dist : 1;
          const ny = dist > 0.0001 ? dy / dist : 0;
          const overlap = minDist - dist;
          if (ship.resolveCollision(body, nx, ny, overlap)) {
            collidedBody = body;
          }
        } else if (body.hazardRadius && dist < body.hazardRadius) {
          const intensity = 1 - (dist - minDist) / Math.max(1, body.hazardRadius - minDist);
          planetaryHazard = { name: body.hazardLabel, body };
          if (dt > 0 && ship.invulnerableTimer <= 0) {
            const dps = body.hazardDps * (0.35 + intensity * 0.65);
            ship.applyHullDamage(dps * dt);
            ship.sail.applyDamage(dps * 0.85 * dt);
          }
        }
      }
    }

    // 2. Space Debris: energy pods are salvaged; hull scrap deflects lightly.
    for (const item of this.debris) {
      if (item.collected) {
        continue;
      }
      const dx = ship.x - item.x;
      const dy = ship.y - item.y;
      const dist = Math.hypot(dx, dy);
      const hitDist = ship.collisionRadius + item.radius;

      if (dist >= hitDist) {
        continue;
      }

      if (item.kind === "pod") {
        item.collected = true;
        ship.energy = clamp(ship.energy + 18, 0, 100);
        salvagedDebris += 1;
        salvagedMetal += 4;
      } else if (item.kind === "alloy") {
        item.collected = true;
        salvagedDebris += 1;
        salvagedMetal += 7;
      } else {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const ny = dist > 0.0001 ? dy / dist : 0;
        const overlap = hitDist - dist;
        if (ship.resolveCollision(item, nx, ny, overlap)) {
          debrisBumped = true;
        }
      }
    }

    return {
      collidedBody,
      salvagedDebris,
      salvagedMetal,
      debrisBumped,
      planetaryHazard,
    };
  }

  /**
   * Enforce soft warning zone and hard perimeter containment at boundaryRadius.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {number} dt
   * @returns {{ nearBoundary: boolean, clamped: boolean, distanceRatio: number }}
   */
  enforceBoundary(ship, dt) {
    const dist = Math.hypot(ship.x, ship.y);
    const ratio = dist / this.boundaryRadius;
    const warningThreshold = 0.86;
    const nearBoundary = ratio >= warningThreshold;
    let clamped = false;

    if (dist > 0.001) {
      const nx = ship.x / dist;
      const ny = ship.y / dist;

      // Gentle inward restoring force inside outer rim.
      if (ratio > 0.91) {
        const pushStrength = (ratio - 0.91) * 680;
        ship.vx -= nx * pushStrength * dt;
        ship.vy -= ny * pushStrength * dt;
      }

      // Firm perimeter clamp & inward velocity bounce at boundaryRadius.
      if (dist >= this.boundaryRadius) {
        ship.x = nx * this.boundaryRadius;
        ship.y = ny * this.boundaryRadius;
        const vn = ship.vx * nx + ship.vy * ny;
        if (vn > 0) {
          ship.vx -= 1.45 * vn * nx;
          ship.vy -= 1.45 * vn * ny;
        }
        clamped = true;
      }
    }

    return { nearBoundary, clamped, distanceRatio: ratio };
  }

  /**
   * Render deep-space backdrop gradient, distant parallax galaxies, and nebulae.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   */
  renderBackdropLayers(ctx, camera, viewport) {
    const { width, height } = viewport;

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, "#02050d");
    bg.addColorStop(0.55, "#060e22");
    bg.addColorStop(1, "#0b142d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    this._renderDistantGalaxies(ctx, camera, viewport);
    this._renderNebulae(ctx, camera, viewport);
  }

  /**
   * Render world-space wind regions, solar systems, planets, space debris, and boundary ring.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   */
  renderWorldLayers(ctx, camera, viewport) {
    this._renderWindRegions(ctx, camera, viewport);
    this._renderExplorationBoundary(ctx, camera, viewport);
    this._renderSolarSystems(ctx, camera, viewport);
    this._renderDebris(ctx, camera, viewport);
  }

  _renderDistantGalaxies(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    const parallax = 0.04;

    ctx.save();
    for (const g of this.distantGalaxies) {
      const sx = halfW + (g.x - camera.x * parallax);
      const sy = halfH + (g.y - camera.y * parallax);
      const r = g.radius;

      if (
        sx < -r ||
        sx > viewport.width + r ||
        sy < -r ||
        sy > viewport.height + r
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(g.tilt + (this.reducedMotion ? 0 : this.time * g.spin));
      ctx.scale(1.4, 0.58);

      const halo = ctx.createRadialGradient(0, 0, r * 0.06, 0, 0, r);
      halo.addColorStop(0, g.coreColor);
      halo.addColorStop(0.35, g.armColor);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      if (this.quality === "high") {
        ctx.strokeStyle = g.armStroke;
        ctx.lineWidth = r * 0.09;
        for (let arm = 0; arm < 2; arm += 1) {
          ctx.beginPath();
          ctx.arc(
            arm === 0 ? r * 0.12 : -r * 0.12,
            0,
            r * 0.56,
            arm * Math.PI,
            arm * Math.PI + Math.PI * 0.82
          );
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _renderNebulae(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    const parallax = 0.24;

    ctx.save();
    for (let i = 0; i < this.nebulae.length; i += 1) {
      const n = this.nebulae[i];
      const sx = halfW + (n.x - camera.x * parallax);
      const sy = halfH + (n.y - camera.y * parallax);
      const pulse = this.reducedMotion
        ? 1
        : 0.94 + 0.06 * Math.sin(this.time * 0.45 + i * 1.3);
      const r = n.radius * pulse;

      if (
        sx < -r ||
        sx > viewport.width + r ||
        sy < -r ||
        sy > viewport.height + r
      ) {
        continue;
      }

      const grad = ctx.createRadialGradient(sx, sy, r * 0.08, sx, sy, r);
      grad.addColorStop(0, n.innerColor);
      grad.addColorStop(0.5, n.outerColor);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderWindRegions(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;

    ctx.save();
    for (const region of this.windRegions) {
      const sx = halfW + (region.x - camera.x);
      const sy = halfH + (region.y - camera.y);
      const r = region.radius;

      if (
        sx < -r ||
        sx > viewport.width + r ||
        sy < -r ||
        sy > viewport.height + r
      ) {
        continue;
      }

      const wash = ctx.createRadialGradient(sx, sy, r * 0.12, sx, sy, r);
      wash.addColorStop(0, region.tint);
      wash.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = region.ringColor;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([10, 14]);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Directional wind streamlines & chevrons so players read wind direction ahead.
      this._renderWindZoneVectors(ctx, sx, sy, region);
    }
    ctx.restore();
  }

  _renderWindZoneVectors(ctx, sx, sy, region) {
    const dirX = Math.cos(region.angle);
    const dirY = Math.sin(region.angle);
    const perpX = -dirY;
    const perpY = dirX;
    const flowOffset = ((this.time * 42 * region.strength) % 120) - 60;
    const lanes = [-0.45, 0, 0.45];

    ctx.save();
    ctx.strokeStyle = region.ringColor;
    ctx.fillStyle = region.ringColor;
    ctx.lineWidth = 1.5;

    for (const lane of lanes) {
      const lx = sx + perpX * region.radius * lane;
      const ly = sy + perpY * region.radius * lane;
      for (let step = -1; step <= 1; step += 1) {
        const distAlong = step * 160 + flowOffset;
        const cx = lx + dirX * distAlong;
        const cy = ly + dirY * distAlong;
        const arrowLen = 16 + region.strength * 10;

        ctx.beginPath();
        ctx.moveTo(cx - dirX * arrowLen * 0.5, cy - dirY * arrowLen * 0.5);
        ctx.lineTo(cx + dirX * arrowLen * 0.5, cy + dirY * arrowLen * 0.5);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx + dirX * (arrowLen * 0.5 + 5), cy + dirY * (arrowLen * 0.5 + 5));
        ctx.lineTo(
          cx + dirX * (arrowLen * 0.5 - 3) + perpX * 4,
          cy + dirY * (arrowLen * 0.5 - 3) + perpY * 4
        );
        ctx.lineTo(
          cx + dirX * (arrowLen * 0.5 - 3) - perpX * 4,
          cy + dirY * (arrowLen * 0.5 - 3) - perpY * 4
        );
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _renderSolarSystems(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;

    for (const system of this.solarSystems) {
      const starX = halfW + (system.star.x - camera.x);
      const starY = halfH + (system.star.y - camera.y);
      const maxSysR = system.influenceRadius + 120;

      if (
        starX < -maxSysR ||
        starX > viewport.width + maxSysR ||
        starY < -maxSysR ||
        starY > viewport.height + maxSysR
      ) {
        continue;
      }

      // Faint orbital tracks.
      ctx.save();
      ctx.strokeStyle = "rgba(148, 197, 255, 0.1)";
      ctx.lineWidth = 1;
      for (const planet of system.planets) {
        ctx.beginPath();
        ctx.arc(starX, starY, planet.orbitRadius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Host Star corona & photosphere.
      const starR = system.star.radius;
      const coronaR = starR * 4.2;
      if (
        starX >= -coronaR &&
        starX <= viewport.width + coronaR &&
        starY >= -coronaR &&
        starY <= viewport.height + coronaR
      ) {
        ctx.save();
        const corona = ctx.createRadialGradient(
          starX,
          starY,
          starR * 0.25,
          starX,
          starY,
          coronaR
        );
        corona.addColorStop(0, "#ffffff");
        corona.addColorStop(0.22, system.star.coreColor);
        corona.addColorStop(0.55, system.star.coronaColor);
        corona.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(starX, starY, coronaR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = system.star.coreColor;
        ctx.beginPath();
        ctx.arc(starX, starY, starR, 0, Math.PI * 2);
        ctx.fill();

        // Animated solar flare prominence loops along stellar limb.
        if (this.quality === "high") {
          this._renderSolarFlares(ctx, starX, starY, starR, system.star.coreColor);
        }

        if (system.star.hazardRadius) {
          ctx.strokeStyle = "rgba(255, 148, 86, 0.3)";
          ctx.lineWidth = 1.4;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.arc(starX, starY, system.star.hazardRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // Orbiting Planets shaded toward their host star.
      for (const planet of system.planets) {
        const px = halfW + (planet.x - camera.x);
        const py = halfH + (planet.y - camera.y);
        const pad = planet.radius * 2.4;

        if (
          px < -pad ||
          px > viewport.width + pad ||
          py < -pad ||
          py > viewport.height + pad
        ) {
          continue;
        }

        this._renderPlanet(ctx, px, py, planet, starX, starY);
      }
    }
  }

  _renderPlanet(ctx, x, y, planet, starX, starY) {
    const r = planet.radius;
    const angleToStar = Math.atan2(starY - y, starX - x);
    const hlX = x + Math.cos(angleToStar) * r * 0.4;
    const hlY = y + Math.sin(angleToStar) * r * 0.4;

    ctx.save();
    if (planet.hasRings) {
      this._drawRingArc(ctx, x, y, r * 1.95, r * 0.5, planet.ringTilt, Math.PI, Math.PI * 2);
    }

    const halo = ctx.createRadialGradient(x, y, r * 0.85, x, y, r * 1.28);
    halo.addColorStop(0, planet.atmosphereColor);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(hlX, hlY, r * 0.1, x, y, r * 1.1);
    body.addColorStop(0, planet.litColor);
    body.addColorStop(0.55, planet.midColor);
    body.addColorStop(1, planet.darkColor);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle axial planetary band rotation clipped inside the planet sphere.
    if (this.quality === "high") {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(x, y);
      ctx.rotate(planet.ringTilt || 0.18);
      const spinShift = ((planet.surfaceSpin ?? 0) * 14) % (r * 0.9);
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.fillRect(-r + spinShift - r * 0.45, -r * 0.35, r * 0.9, r * 0.16);
      ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
      ctx.fillRect(-r + spinShift - r * 0.2, r * 0.14, r * 1.1, r * 0.14);
      ctx.restore();
    }

    if (planet.hasRings) {
      this._drawRingArc(ctx, x, y, r * 1.95, r * 0.5, planet.ringTilt, 0, Math.PI);
    }

    if (planet.hazardRadius) {
      ctx.strokeStyle = "rgba(255, 118, 94, 0.34)";
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(x, y, planet.hazardRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  _renderSolarFlares(ctx, starX, starY, starR, color) {
    const flareCount = 2;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (let i = 0; i < flareCount; i += 1) {
      const baseAngle =
        (this.reducedMotion ? 0 : this.time * 0.18) + i * Math.PI * 1.15;
      const a1 = baseAngle - 0.25;
      const a2 = baseAngle + 0.25;
      const pulse = this.reducedMotion
        ? 1.45
        : 1.32 + 0.22 * Math.sin(this.time * 2.2 + i);
      const x1 = starX + Math.cos(a1) * starR * 0.95;
      const y1 = starY + Math.sin(a1) * starR * 0.95;
      const x2 = starX + Math.cos(a2) * starR * 0.95;
      const y2 = starY + Math.sin(a2) * starR * 0.95;
      const cx = starX + Math.cos(baseAngle) * starR * pulse;
      const cy = starY + Math.sin(baseAngle) * starR * pulse;

      ctx.globalAlpha = 0.48;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRingArc(ctx, x, y, rx, ry, tilt, start, end) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.strokeStyle = "rgba(242, 214, 178, 0.42)";
    ctx.lineWidth = Math.max(3, rx * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, start, end);
    ctx.stroke();
    ctx.restore();
  }

  _renderDebris(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;

    ctx.save();
    for (const item of this.debris) {
      if (item.collected) {
        continue;
      }
      const sx = halfW + (item.x - camera.x);
      const sy = halfH + (item.y - camera.y);
      const pad = item.radius + 16;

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
      ctx.rotate(item.rotation);

      if (item.kind === "pod") {
        ctx.fillStyle = "rgba(94, 227, 161, 0.22)";
        ctx.beginPath();
        ctx.arc(0, 0, item.radius * 1.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#8af5c1";
        ctx.strokeStyle = "#e6fff3";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -item.radius * 0.75);
        ctx.lineTo(item.radius * 0.75, 0);
        ctx.lineTo(0, item.radius * 0.75);
        ctx.lineTo(-item.radius * 0.75, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === "alloy") {
        ctx.fillStyle = "rgba(255, 212, 121, 0.2)";
        ctx.beginPath();
        ctx.arc(0, 0, item.radius * 1.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#c4d6eb";
        ctx.strokeStyle = "#ffd479";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-8, -6);
        ctx.lineTo(8, -8);
        ctx.lineTo(10, 6);
        ctx.lineTo(-6, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#6e7d96";
        ctx.strokeStyle = "#b4c6e0";
        ctx.lineWidth = 1.2;
        ctx.fillRect(-item.radius * 0.85, -item.radius * 0.4, item.radius * 1.7, item.radius * 0.8);
        ctx.strokeRect(-item.radius * 0.85, -item.radius * 0.4, item.radius * 1.7, item.radius * 0.8);
      }

      ctx.restore();
    }
    ctx.restore();
  }

  _renderExplorationBoundary(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    const cx = halfW - camera.x;
    const cy = halfH - camera.y;
    const camDist = Math.hypot(camera.x, camera.y);

    // Only draw the perimeter ring when camera is near the boundary for performance.
    if (camDist + Math.max(viewport.width, viewport.height) < this.boundaryRadius * 0.82) {
      return;
    }

    ctx.save();
    ctx.strokeStyle = "rgba(255, 136, 112, 0.48)";
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 16]);
    ctx.beginPath();
    ctx.arc(cx, cy, this.boundaryRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _createDistantGalaxies() {
    return [
      {
        x: -180,
        y: -140,
        radius: 210,
        tilt: -0.35,
        spin: 0.01,
        coreColor: "rgba(255, 224, 178, 0.22)",
        armColor: "rgba(116, 152, 245, 0.12)",
        armStroke: "rgba(162, 188, 255, 0.14)",
      },
      {
        x: 420,
        y: 230,
        radius: 150,
        tilt: 0.48,
        spin: -0.008,
        coreColor: "rgba(220, 198, 255, 0.18)",
        armColor: "rgba(136, 98, 214, 0.1)",
        armStroke: "rgba(196, 168, 255, 0.12)",
      },
      {
        x: -440,
        y: 260,
        radius: 135,
        tilt: 0.15,
        spin: 0.006,
        coreColor: "rgba(198, 244, 255, 0.16)",
        armColor: "rgba(74, 172, 216, 0.09)",
        armStroke: "rgba(140, 224, 255, 0.1)",
      },
    ];
  }

  _createNebulae() {
    return [
      {
        x: -360,
        y: -260,
        radius: 520,
        innerColor: "rgba(56, 94, 188, 0.18)",
        outerColor: "rgba(24, 42, 98, 0.07)",
      },
      {
        x: 680,
        y: 380,
        radius: 580,
        innerColor: "rgba(138, 66, 154, 0.16)",
        outerColor: "rgba(54, 24, 86, 0.06)",
      },
      {
        x: -740,
        y: 520,
        radius: 540,
        innerColor: "rgba(42, 138, 162, 0.15)",
        outerColor: "rgba(18, 56, 82, 0.06)",
      },
      {
        x: 440,
        y: -580,
        radius: 490,
        innerColor: "rgba(182, 112, 64, 0.14)",
        outerColor: "rgba(74, 42, 32, 0.05)",
      },
    ];
  }

  _createSolarSystems() {
    return [
      {
        name: "Solis Prime",
        influenceRadius: 960,
        star: {
          x: 640,
          y: -420,
          radius: 58,
          hazardRadius: 158,
          hazardLabel: "Solis Corona Heat",
          hazardDps: 6.5,
          windBoost: 0.72,
          coreColor: "#ffe08c",
          coronaColor: "rgba(255, 168, 76, 0.28)",
        },
        planets: [
          {
            name: "Pyros",
            orbitRadius: 210,
            orbitAngle: 0.8,
            orbitSpeed: 0.055,
            radius: 26,
            hazardRadius: 92,
            hazardLabel: "Pyros Thermal Zone",
            hazardDps: 4.5,
            litColor: "#f0a978",
            midColor: "#8c4a38",
            darkColor: "#1d1016",
            atmosphereColor: "rgba(255, 160, 108, 0.24)",
            hasRings: false,
            ringTilt: 0,
            x: 0,
            y: 0,
          },
          {
            name: "Aurelia",
            orbitRadius: 430,
            orbitAngle: 2.55,
            orbitSpeed: 0.028,
            radius: 54,
            hazardRadius: 132,
            hazardLabel: "Aurelia Radiation Ring",
            hazardDps: 3.8,
            litColor: "#f4cf9f",
            midColor: "#8f6556",
            darkColor: "#141020",
            atmosphereColor: "rgba(244, 198, 146, 0.26)",
            hasRings: true,
            ringTilt: -0.32,
            x: 0,
            y: 0,
          },
        ],
      },
      {
        name: "Vega Azure",
        influenceRadius: 1020,
        star: {
          x: -1450,
          y: 880,
          radius: 66,
          hazardRadius: 176,
          hazardLabel: "Vega UV Flare Zone",
          hazardDps: 7.0,
          windBoost: 0.85,
          coreColor: "#bfe8ff",
          coronaColor: "rgba(92, 188, 255, 0.26)",
        },
        planets: [
          {
            name: "Thalassa",
            orbitRadius: 290,
            orbitAngle: -0.6,
            orbitSpeed: 0.042,
            radius: 38,
            litColor: "#86d4ff",
            midColor: "#2b67a6",
            darkColor: "#0a1733",
            atmosphereColor: "rgba(120, 212, 255, 0.32)",
            hasRings: false,
            ringTilt: 0,
            x: 0,
            y: 0,
          },
          {
            name: "Glacies",
            orbitRadius: 510,
            orbitAngle: 1.9,
            orbitSpeed: 0.022,
            radius: 30,
            litColor: "#d9eeff",
            midColor: "#6384ad",
            darkColor: "#142038",
            atmosphereColor: "rgba(186, 224, 255, 0.26)",
            hasRings: true,
            ringTilt: 0.28,
            x: 0,
            y: 0,
          },
        ],
      },
      {
        name: "Crimson Ember",
        influenceRadius: 900,
        star: {
          x: 1580,
          y: 1180,
          radius: 60,
          hazardRadius: 164,
          hazardLabel: "Crimson Corona",
          hazardDps: 6.2,
          windBoost: 0.68,
          coreColor: "#ffb884",
          coronaColor: "rgba(255, 112, 74, 0.26)",
        },
        planets: [
          {
            name: "Cinder",
            orbitRadius: 270,
            orbitAngle: 3.8,
            orbitSpeed: 0.048,
            radius: 36,
            hazardRadius: 104,
            hazardLabel: "Cinder Magma Atmosphere",
            hazardDps: 4.8,
            litColor: "#e89e82",
            midColor: "#6e3836",
            darkColor: "#180d14",
            atmosphereColor: "rgba(255, 134, 98, 0.24)",
            hasRings: false,
            ringTilt: 0,
            x: 0,
            y: 0,
          },
        ],
      },
    ].map((sys) => {
      for (const p of sys.planets) {
        p.x = sys.star.x + Math.cos(p.orbitAngle) * p.orbitRadius;
        p.y = sys.star.y + Math.sin(p.orbitAngle) * p.orbitRadius;
      }
      return sys;
    });
  }

  _createWindRegions() {
    return [
      {
        name: "Solis Tailstream",
        x: 240,
        y: -160,
        radius: 780,
        baseAngle: 2.65,
        angle: 2.65,
        baseStrength: 1.18,
        strength: 1.18,
        oscAmp: 0.18,
        oscSpeed: 0.24,
        phase: 0.2,
        tint: "rgba(255, 206, 118, 0.07)",
        ringColor: "rgba(255, 206, 118, 0.24)",
      },
      {
        name: "Azure Jetstream",
        x: -1100,
        y: 560,
        radius: 820,
        baseAngle: -0.45,
        angle: -0.45,
        baseStrength: 1.56,
        strength: 1.56,
        oscAmp: 0.22,
        oscSpeed: 0.34,
        phase: 1.4,
        tint: "rgba(92, 212, 255, 0.08)",
        ringColor: "rgba(92, 212, 255, 0.26)",
      },
      {
        name: "Nebula Doldrums",
        x: -880,
        y: -960,
        radius: 760,
        baseAngle: 1.45,
        angle: 1.45,
        baseStrength: 0.58,
        strength: 0.58,
        oscAmp: 0.42,
        oscSpeed: 0.18,
        phase: 2.3,
        tint: "rgba(164, 118, 255, 0.07)",
        ringColor: "rgba(164, 118, 255, 0.22)",
      },
      {
        name: "Ember Crosswind",
        x: 1280,
        y: 940,
        radius: 820,
        baseAngle: -2.1,
        angle: -2.1,
        baseStrength: 1.38,
        strength: 1.38,
        oscAmp: 0.26,
        oscSpeed: 0.3,
        phase: 0.9,
        tint: "rgba(255, 132, 92, 0.07)",
        ringColor: "rgba(255, 132, 92, 0.24)",
      },
      {
        name: "Helios Gale",
        x: 1120,
        y: -1250,
        radius: 780,
        baseAngle: 0.58,
        angle: 0.58,
        baseStrength: 1.72,
        strength: 1.72,
        oscAmp: 0.2,
        oscSpeed: 0.38,
        phase: 3.1,
        tint: "rgba(255, 224, 138, 0.08)",
        ringColor: "rgba(255, 224, 138, 0.26)",
      },
      {
        name: "Polar Shear",
        x: -120,
        y: 1480,
        radius: 800,
        baseAngle: -1.18,
        angle: -1.18,
        baseStrength: 0.94,
        strength: 0.94,
        oscAmp: 0.36,
        oscSpeed: 0.28,
        phase: 4.2,
        tint: "rgba(104, 232, 198, 0.07)",
        ringColor: "rgba(104, 232, 198, 0.24)",
      },
    ];
  }

  _createDebris(count) {
    const rng = createSeededRng(this.seed + 99);
    const items = [];
    for (let i = 0; i < count; i += 1) {
      const angle = rng() * Math.PI * 2;
      const dist = lerp(280, this.boundaryRadius * 0.86, rng());
      items.push({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        vx: lerp(-8, 8, rng()),
        vy: lerp(-8, 8, rng()),
        rotation: rng() * Math.PI * 2,
        spin: lerp(-0.6, 0.6, rng()),
        radius: i % 3 === 0 ? 14 : i % 4 === 1 ? 15 : 16,
        kind: i % 3 === 0 ? "pod" : i % 4 === 1 ? "alloy" : "scrap",
        collected: false,
      });
    }
    return items;
  }
}
