import { clamp, createSeededRng, lerp } from "../utils/math.js";
import { normalizeAngle } from "../entities/Spaceship.js";

/**
 * Orchestrates Phase 10 challenging space conditions:
 * - Powerful solar wind bursts (with pre-burst telegraphs)
 * - Weak solar wind regions (shadowed voids)
 * - Sudden wind direction changes (telegraphed wind shear)
 * - Solar radiation zones
 * - Dangerous dense asteroid fields
 * - Restricted navigation paths
 * - Unstable environmental conditions
 */
export class SpaceConditions {
  constructor() {
    this.time = 0;
    this.reset();
  }

  /**
   * Reset weather state machine, radiation zones, weak wind regions,
   * dense asteroid fields, and restricted navigation paths.
   */
  reset() {
    this.time = 0;
    this.weatherPhase = "nominal";
    this.weatherMode = "standard";
    this.phaseTimer = 11;
    this.eventIndex = 0;
    this.shearAngleOffset = 0;
    this.targetShearOffset = 0;
    this.burstStrengthBonus = 0;
    this.burstFlash = 0;

    this.radiationZones = [
      {
        name: "Solis Flare Belt",
        x: 480,
        y: -760,
        radius: 190,
        dps: 5.5,
      },
      {
        name: "Vega Gamma Arc",
        x: -1080,
        y: 1120,
        radius: 200,
        dps: 6.2,
      },
      {
        name: "Crimson Flux Core",
        x: 1320,
        y: 620,
        radius: 185,
        dps: 5.8,
      },
    ];

    this.weakWindZones = [
      {
        name: "Umbral Void",
        x: -640,
        y: -1180,
        radius: 340,
        strengthMultiplier: 0.42,
      },
      {
        name: "Eclipsed Rift",
        x: 420,
        y: 1180,
        radius: 360,
        strengthMultiplier: 0.46,
      },
    ];

    this.denseAsteroidFields = [
      this._createDenseField("Razor Belt Alpha", 820, 120, 220, 9, 4101),
      this._createDenseField("Shatter Cluster Beta", -880, 680, 230, 10, 4209),
    ];

    this.restrictedPaths = [
      this._createRestrictedPath("Gamma Gauntlet", -420, -240, 0.42, 310, 118),
      this._createRestrictedPath("Debris Lock Channel", 540, 740, -0.58, 300, 116),
    ];
  }

  /**
   * Configure weather behavior mode for the active level.
   * @param {"calm" | "standard" | "reversal" | "storm" | "unstable"} mode
   */
  setWeatherMode(mode = "standard") {
    this.weatherMode = mode;
    this.weatherPhase = "nominal";
    this.shearAngleOffset = 0;
    this.targetShearOffset = 0;
    this.burstStrengthBonus = 0;

    if (mode === "calm") {
      this.phaseTimer = 9999;
    } else if (mode === "reversal") {
      this.phaseTimer = 2.0;
    } else if (mode === "storm") {
      this.phaseTimer = 2.0;
    } else if (mode === "unstable") {
      this.phaseTimer = 5.5;
    } else {
      this.phaseTimer = 11;
    }
  }

  /**
   * Manually trigger a solar wind burst event (useful for testing & scripted events).
   */
  triggerSolarBurst() {
    this.weatherPhase = "solar_burst";
    this.phaseTimer = 4.5;
    this.burstFlash = 1.0;
  }

  /**
   * Manually trigger a sudden wind direction shift (radians).
   * @param {number} [deltaRad=1.05]
   */
  triggerWindShear(deltaRad = 1.05) {
    this.weatherPhase = "wind_shear";
    this.phaseTimer = 5.5;
    this.targetShearOffset = normalizeAngle(deltaRad);
    this.shearAngleOffset = this.targetShearOffset;
  }

  /**
   * Advance unstable environmental weather state machine and dense asteroid rock motion.
   * @param {number} dt
   */
  update(dt) {
    this.time += dt;
    this.phaseTimer -= dt;
    this.burstFlash = Math.max(0, this.burstFlash - dt * 1.4);

    if (this.phaseTimer <= 0) {
      this._advanceWeatherCycle();
    }

    // Smoothly interpolate or snap wind shear offset depending on phase.
    if (this.weatherPhase === "wind_shear") {
      const diff = normalizeAngle(this.targetShearOffset - this.shearAngleOffset);
      this.shearAngleOffset = normalizeAngle(
        this.shearAngleOffset + diff * Math.min(1, dt * 6.5)
      );
    } else if (this.weatherPhase === "nominal") {
      this.shearAngleOffset = lerp(
        this.shearAngleOffset,
        0,
        Math.min(1, dt * 2.2)
      );
    }

    const targetBurst = this.weatherPhase === "solar_burst" ? 0.92 : 0;
    this.burstStrengthBonus = lerp(
      this.burstStrengthBonus,
      targetBurst,
      Math.min(1, dt * 5.0)
    );

    // Move boulders inside dangerous dense asteroid fields.
    for (const field of this.denseAsteroidFields) {
      for (const rock of field.rocks) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.rotation += rock.spin * dt;

        const dx = rock.x - field.x;
        const dy = rock.y - field.y;
        const dist = Math.hypot(dx, dy);
        if (dist > field.radius - rock.radius && dist > 0) {
          const nx = dx / dist;
          const ny = dy / dist;
          rock.x = field.x + nx * (field.radius - rock.radius);
          rock.y = field.y + ny * (field.radius - rock.radius);
          const vn = rock.vx * nx + rock.vy * ny;
          if (vn > 0) {
            rock.vx -= 2 * vn * nx;
            rock.vy -= 2 * vn * ny;
          }
        }
      }
    }
  }

  /**
   * Modulate baseline solar wind based on active weather phase and weak-wind zones.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {{
   *   angle: number,
   *   strength: number,
   *   directionX: number,
   *   directionY: number,
   *   regionName: string,
   *   weakZoneName: string | null,
   *   conditionAlert: string | null,
   *   conditionKind: string
   * }}
   */
  applyWindConditions(baseWind, shipX, shipY) {
    let angle = normalizeAngle(baseWind.angle + this.shearAngleOffset);
    let strength = baseWind.strength + this.burstStrengthBonus;
    let regionName = baseWind.regionName;
    let weakZoneName = null;

    // Unstable environmental flux adds slight unpredictable turbulence during shear/burst.
    if (this.weatherPhase === "wind_shear" || this.weatherPhase === "solar_burst") {
      angle = normalizeAngle(angle + Math.sin(this.time * 2.4) * 0.1);
      strength += Math.cos(this.time * 3.1) * 0.08;
    }

    // Weak solar wind regions attenuate solar pressure significantly.
    for (const zone of this.weakWindZones) {
      const dist = Math.hypot(shipX - zone.x, shipY - zone.y);
      if (dist < zone.radius) {
        const depth = clamp(1 - dist / zone.radius, 0.25, 1);
        const factor = lerp(1, zone.strengthMultiplier, depth);
        strength *= factor;
        weakZoneName = zone.name;
        regionName = zone.name;
        break;
      }
    }

    strength = clamp(strength, 0.32, 2.45);

    let conditionAlert = null;
    let conditionKind = "nominal";
    if (this.weatherPhase === "burst_warning") {
      conditionAlert = "WARNING: SOLAR WIND BURST INBOUND — FURL OR ANGLE SAIL";
      conditionKind = "warning";
    } else if (this.weatherPhase === "solar_burst") {
      conditionAlert = "SOLAR WIND BURST ACTIVE — HIGH RADIATION PRESSURE";
      conditionKind = "burst";
    } else if (this.weatherPhase === "shear_warning") {
      conditionAlert = "WARNING: SUDDEN WIND SHEAR IMMINENT";
      conditionKind = "warning";
    } else if (this.weatherPhase === "wind_shear") {
      conditionAlert = "UNSTABLE WIND SHEAR — RE-TRIM SAIL ANGLE";
      conditionKind = "shear";
    } else if (weakZoneName) {
      conditionAlert = `WEAK SOLAR WIND ZONE: ${weakZoneName.toUpperCase()}`;
      conditionKind = "weak";
    }

    return {
      angle,
      strength,
      directionX: Math.cos(angle),
      directionY: Math.sin(angle),
      regionName,
      weakZoneName,
      conditionAlert,
      conditionKind,
    };
  }

  /**
   * Check solar radiation zones, dense asteroid field collisions, and restricted path collisions/clears.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {number} dt
   * @returns {{
   *   inRadiation: boolean,
   *   radiationName: string | null,
   *   collided: boolean,
   *   restrictedCleared: object | null
   * }}
   */
  checkChallengeInteractions(ship, dt) {
    let inRadiation = false;
    let radiationName = null;
    let collided = false;
    let restrictedCleared = null;

    // 1. Solar Radiation Zones (mitigated 55% when sail is folded!).
    for (const zone of this.radiationZones) {
      const dist = Math.hypot(ship.x - zone.x, ship.y - zone.y);
      if (dist < zone.radius) {
        inRadiation = true;
        radiationName = zone.name;
        if (dt > 0 && ship.invulnerableTimer <= 0) {
          const intensity = 0.4 + 0.6 * (1 - dist / zone.radius);
          const foldFactor = ship.sail.isDeployed ? 1 : 0.45;
          ship.applyHullDamage(zone.dps * intensity * foldFactor * dt);
          ship.sail.applyDamage(zone.dps * 1.1 * intensity * foldFactor * dt);
        }
        break;
      }
    }

    // 2. Dangerous Dense Asteroid Fields.
    for (const field of this.denseAsteroidFields) {
      if (Math.hypot(ship.x - field.x, ship.y - field.y) > field.radius + 80) {
        continue;
      }
      for (const rock of field.rocks) {
        if (this._resolveCircleHit(ship, rock)) {
          collided = true;
        }
      }
    }

    // 3. Restricted Navigation Paths.
    for (const path of this.restrictedPaths) {
      if (
        Math.hypot(ship.x - path.x, ship.y - path.y) <=
        path.length * 0.75 + path.channelWidth
      ) {
        for (const node of path.barrierNodes) {
          if (this._resolveCircleHit(ship, node)) {
            collided = true;
            path.touchedBarrier = true;
          }
        }

        if (!path.cleared) {
          const relX = ship.x - path.x;
          const relY = ship.y - path.y;
          const dirX = Math.cos(path.angle);
          const dirY = Math.sin(path.angle);
          const along = relX * dirX + relY * dirY;
          const lateral = Math.abs(-relX * dirY + relY * dirX);

          if (
            Math.abs(along) < path.length * 0.28 &&
            lateral < path.channelWidth * 0.42 &&
            !path.touchedBarrier
          ) {
            path.cleared = true;
            restrictedCleared = path;
          }
        }
      }
    }

    return { inRadiation, radiationName, collided, restrictedCleared };
  }

  /**
   * Render weak-wind voids, radiation zones, dense asteroid fields, restricted paths,
   * and visual weather warning effects.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;

    // 1. Weak Solar Wind Regions (Shadowed Voids).
    ctx.save();
    for (const zone of this.weakWindZones) {
      const sx = halfW + (zone.x - camera.x);
      const sy = halfH + (zone.y - camera.y);
      const r = zone.radius;
      if (sx < -r || sx > viewport.width + r || sy < -r || sy > viewport.height + r) {
        continue;
      }
      const veil = ctx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
      veil.addColorStop(0, "rgba(6, 10, 26, 0.52)");
      veil.addColorStop(0.75, "rgba(18, 28, 62, 0.24)");
      veil.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = veil;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Solar Radiation Zones.
    ctx.save();
    for (const zone of this.radiationZones) {
      const sx = halfW + (zone.x - camera.x);
      const sy = halfH + (zone.y - camera.y);
      const r = zone.radius;
      if (sx < -r || sx > viewport.width + r || sy < -r || sy > viewport.height + r) {
        continue;
      }
      const pulse = 0.85 + 0.15 * Math.sin(this.time * 3.4);
      const radGrad = ctx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
      radGrad.addColorStop(0, `rgba(255, 118, 64, ${0.26 * pulse})`);
      radGrad.addColorStop(0.65, `rgba(224, 58, 72, ${0.14 * pulse})`);
      radGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 132, 82, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // 3. Dangerous Dense Asteroid Fields.
    ctx.save();
    for (const field of this.denseAsteroidFields) {
      const fsx = halfW + (field.x - camera.x);
      const fsy = halfH + (field.y - camera.y);
      const r = field.radius;
      if (fsx < -r || fsx > viewport.width + r || fsy < -r || fsy > viewport.height + r) {
        continue;
      }
      ctx.strokeStyle = "rgba(255, 178, 92, 0.25)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.arc(fsx, fsy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (const rock of field.rocks) {
        const rx = halfW + (rock.x - camera.x);
        const ry = halfH + (rock.y - camera.y);
        ctx.fillStyle = "#5b5158";
        ctx.strokeStyle = "rgba(255, 196, 152, 0.35)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(rx, ry, rock.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // 4. Restricted Navigation Paths.
    ctx.save();
    for (const path of this.restrictedPaths) {
      const psx = halfW + (path.x - camera.x);
      const psy = halfH + (path.y - camera.y);
      const bound = path.length * 0.8 + path.channelWidth;
      if (
        psx < -bound ||
        psx > viewport.width + bound ||
        psy < -bound ||
        psy > viewport.height + bound
      ) {
        continue;
      }

      // Draw hazard barrier lines along each wall.
      ctx.strokeStyle = "rgba(255, 108, 108, 0.45)";
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        const dirX = Math.cos(path.angle);
        const dirY = Math.sin(path.angle);
        const perpX = -dirY * side * (path.channelWidth * 0.5);
        const perpY = dirX * side * (path.channelWidth * 0.5);
        ctx.beginPath();
        ctx.moveTo(psx - dirX * path.length * 0.5 + perpX, psy - dirY * path.length * 0.5 + perpY);
        ctx.lineTo(psx + dirX * path.length * 0.5 + perpX, psy + dirY * path.length * 0.5 + perpY);
        ctx.stroke();
      }

      for (const node of path.barrierNodes) {
        const nx = halfW + (node.x - camera.x);
        const ny = halfH + (node.y - camera.y);
        ctx.fillStyle = "#482632";
        ctx.strokeStyle = "rgba(255, 128, 118, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(nx, ny, node.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // 5. Screen-space Solar Burst / Wind Shear visual warning overlay.
    if (this.burstFlash > 0 || this.weatherPhase === "solar_burst") {
      const alpha =
        this.weatherPhase === "solar_burst"
          ? 0.08 + 0.04 * Math.sin(this.time * 8)
          : this.burstFlash * 0.14;
      ctx.save();
      ctx.fillStyle = `rgba(255, 206, 108, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, viewport.width, viewport.height);
      ctx.restore();
    }
  }

  _advanceWeatherCycle() {
    if (this.weatherMode === "calm") {
      this.weatherPhase = "nominal";
      this.phaseTimer = 9999;
      return;
    }

    if (this.weatherPhase === "nominal") {
      this.eventIndex += 1;
      if (this.weatherMode === "storm") {
        this.weatherPhase = "burst_warning";
        this.phaseTimer = 1.8;
      } else if (this.weatherMode === "reversal") {
        this.weatherPhase = "shear_warning";
        this.phaseTimer = 1.6;
      } else if (this.eventIndex % 2 === 1) {
        this.weatherPhase = "burst_warning";
        this.phaseTimer = 2.2;
      } else {
        this.weatherPhase = "shear_warning";
        this.phaseTimer = 2.0;
      }
    } else if (this.weatherPhase === "burst_warning") {
      this.triggerSolarBurst();
    } else if (this.weatherPhase === "shear_warning") {
      const sign = this.eventIndex % 2 === 0 ? -1 : 1;
      const mag = this.weatherMode === "reversal" ? 1.8 : 1.05;
      this.triggerWindShear(sign * mag);
    } else {
      this.weatherPhase = "nominal";
      this.phaseTimer =
        this.weatherMode === "storm" || this.weatherMode === "reversal"
          ? 4.5
          : this.weatherMode === "unstable"
            ? 5.5
            : 11.5;
      this.targetShearOffset = 0;
    }
  }

  _resolveCircleHit(ship, obstacle) {
    const dx = ship.x - obstacle.x;
    const dy = ship.y - obstacle.y;
    const minDist = ship.collisionRadius + obstacle.radius;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist) {
      return false;
    }
    const dist = Math.sqrt(distSq);
    const nx = dist > 0.0001 ? dx / dist : 1;
    const ny = dist > 0.0001 ? dy / dist : 0;
    const overlap = minDist - dist;
    return ship.resolveCollision(obstacle, nx, ny, overlap);
  }

  _createDenseField(name, x, y, radius, count, seed) {
    const rng = createSeededRng(seed);
    const rocks = [];
    for (let i = 0; i < count; i += 1) {
      const angle = rng() * Math.PI * 2;
      const dist = lerp(24, radius - 26, rng());
      const speed = lerp(26, 44, rng());
      const vAngle = rng() * Math.PI * 2;
      rocks.push({
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        vx: Math.cos(vAngle) * speed,
        vy: Math.sin(vAngle) * speed,
        rotation: rng() * Math.PI * 2,
        spin: lerp(-1.2, 1.2, rng()),
        radius: lerp(15, 25, rng()),
      });
    }
    return { name, x, y, radius, rocks };
  }

  _createRestrictedPath(name, x, y, angle, length, channelWidth) {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const perpX = -dirY;
    const perpY = dirX;
    const barrierNodes = [];
    const steps = 6;
    const nodeRadius = 20;
    const wallOffset = channelWidth * 0.5 + nodeRadius;

    for (let i = 0; i < steps; i += 1) {
      const t = (i / (steps - 1) - 0.5) * length;
      const cx = x + dirX * t;
      const cy = y + dirY * t;
      barrierNodes.push({
        x: cx + perpX * wallOffset,
        y: cy + perpY * wallOffset,
        radius: nodeRadius,
      });
      barrierNodes.push({
        x: cx - perpX * wallOffset,
        y: cy - perpY * wallOffset,
        radius: nodeRadius,
      });
    }

    return {
      name,
      x,
      y,
      angle,
      length,
      channelWidth,
      barrierNodes,
      cleared: false,
      touchedBarrier: false,
    };
  }
}
