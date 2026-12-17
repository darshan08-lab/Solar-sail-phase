import { clamp } from "../utils/math.js";

/**
 * Simulates Phase 20 "The Twin Star Challenge":
 * - Binary star system with two animated nearby stars producing competing radial solar winds
 * - Vector superposition of Star A (Solis Azure) and Star B (Ignis Crimson) wind currents
 * - Intense coronal energy danger zones around both stars + orbiting plasma flare nodes
 * - Dual wind stream particle layers, stellar prominence animations, and HUD energy warnings
 */
export class TwinStarSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.stars = [];
    this.flareNodes = [];
    this.streamParticlesA = [];
    this.streamParticlesB = [];
    this.visitedDomains = new Set();
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      dominantStar: "Equilibrium",
      visitedDomainCount: 0,
      starAStrength: 0,
      starBStrength: 0,
      netStrength: 0,
      netAngle: 0,
      inShearZone: false,
      inEnergyZone: false,
      activeStarHazard: null,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure the Twin Star binary encounter, or disable it cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.visitedDomains.clear();
    if (!config) {
      this.active = false;
      this.stars = [];
      this.flareNodes = [];
      this.streamParticlesA = [];
      this.streamParticlesB = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.stars = [
      {
        id: "solis_azure",
        name: "Solis Azure",
        x: config.starAX ?? -140,
        y: config.starAY ?? -320,
        radius: 76,
        dangerZoneRadius: 215,
        windReach: 820,
        baseWindPower: 1.48,
        coreColor: "#e0f2fe",
        midColor: "#38bdf8",
        coronaColor: "rgba(56, 189, 248, 0.32)",
        streakColor: "#7dd3fc",
        spinSpeed: 0.42,
      },
      {
        id: "ignis_crimson",
        name: "Ignis Crimson",
        x: config.starBX ?? 560,
        y: config.starBY ?? 220,
        radius: 84,
        dangerZoneRadius: 225,
        windReach: 850,
        baseWindPower: 1.54,
        coreColor: "#fef3c7",
        midColor: "#f97316",
        coronaColor: "rgba(249, 115, 22, 0.32)",
        streakColor: "#fdba74",
        spinSpeed: -0.36,
      },
    ];

    // Orbiting stellar plasma flare pockets circling each star's corona edge.
    this.flareNodes = [
      { name: "Azure Prominence Flare", starIndex: 0, orbitRadius: 255, angle: 0.9, speed: 0.52, radius: 20 },
      { name: "Azure Corona Ejection", starIndex: 0, orbitRadius: 295, angle: 3.8, speed: 0.44, radius: 19 },
      { name: "Crimson Solar Flare", starIndex: 1, orbitRadius: 270, angle: 2.2, speed: -0.48, radius: 22 },
      { name: "Crimson Plasma Eddy", starIndex: 1, orbitRadius: 315, angle: 5.1, speed: -0.39, radius: 20 },
    ].map((f) => {
      const star = this.stars[f.starIndex];
      return {
        ...f,
        x: star.x + Math.cos(f.angle) * f.orbitRadius,
        y: star.y + Math.sin(f.angle) * f.orbitRadius,
        vx: 0,
        vy: 0,
      };
    });

    this.streamParticlesA = Array.from({ length: 28 }, (_, i) => ({
      angle: ((i * 1.17) % (Math.PI * 2)),
      dist: 95 + ((i * 53) % 640),
      speed: 115 + (i % 4) * 28,
      length: 18 + (i % 3) * 8,
    }));

    this.streamParticlesB = Array.from({ length: 28 }, (_, i) => ({
      angle: ((i * 1.43) % (Math.PI * 2)),
      dist: 105 + ((i * 61) % 660),
      speed: 120 + (i % 4) * 28,
      length: 18 + (i % 3) * 8,
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
    };
  }

  /**
   * Compute the combined solar wind produced by both competing binary stars at (shipX, shipY).
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  computeCombinedWind(baseWind, shipX, shipY) {
    if (!this.active || this.stars.length < 2) {
      return { ...baseWind };
    }

    const [starA, starB] = this.stars;
    const sampleStar = (star) => {
      const dx = shipX - star.x;
      const dy = shipY - star.y;
      const dist = Math.hypot(dx, dy);
      const nx = dist > 0.001 ? dx / dist : 1;
      const ny = dist > 0.001 ? dy / dist : 0;
      const falloff = clamp(1 - (dist - star.radius) / star.windReach, 0.25, 1.35);
      // Dynamic solar pulsing modulates each star's pressure gently over time.
      const pulse = 1 + 0.14 * Math.sin(this.time * 1.8 + (star.spinSpeed > 0 ? 0 : 1.9));
      const strength = star.baseWindPower * falloff * pulse;
      return {
        vx: nx * strength,
        vy: ny * strength,
        nx,
        ny,
        dist,
        strength,
      };
    };

    const wA = sampleStar(starA);
    const wB = sampleStar(starB);

    // Superposition of both competing radial solar winds + slight outbound tailwind carrier.
    const netX = wA.vx + wB.vx + 0.34;
    const netY = wA.vy + wB.vy - 0.18;
    const netStrength = clamp(Math.hypot(netX, netY), 0.45, 2.05);
    const netAngle = Math.atan2(netY, netX);

    const alignmentDot = wA.nx * wB.nx + wA.ny * wB.ny;
    const inShearZone =
      alignmentDot < -0.35 && Math.abs(wA.strength - wB.strength) < 0.45;

    const dominantStar = inShearZone
      ? "Binary Shear Corridor"
      : wA.strength >= wB.strength
        ? starA.name
        : starB.name;

    return {
      ...baseWind,
      angle: netAngle,
      strength: netStrength,
      regionName: dominantStar,
      starAWind: wA,
      starBWind: wB,
      dominantStar,
      inShearZone,
    };
  }

  /**
   * Advance star flare animations, competing wind domains, energy zone warnings, and collisions.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   telemetry: object
   * }}
   */
  update(dt, ship) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;

    // 1. Animate outward particle streams from both stars.
    for (const p of this.streamParticlesA) {
      p.dist += p.speed * dt;
      if (p.dist > 740) p.dist = 92;
    }
    for (const p of this.streamParticlesB) {
      p.dist += p.speed * dt;
      if (p.dist > 760) p.dist = 102;
    }

    // 2. Advance orbiting plasma flare nodes around both stars.
    for (const f of this.flareNodes) {
      const star = this.stars[f.starIndex];
      f.angle += f.speed * dt;
      f.x = star.x + Math.cos(f.angle) * f.orbitRadius;
      f.y = star.y + Math.sin(f.angle) * f.orbitRadius;
      f.vx = -Math.sin(f.angle) * f.orbitRadius * f.speed;
      f.vy = Math.cos(f.angle) * f.orbitRadius * f.speed;
    }

    // 3. Evaluate competing wind telemetry & track domains traversed.
    const windInfo = this.computeCombinedWind(
      { angle: 0, strength: 1, regionName: "Binary Sector" },
      ship.x,
      ship.y
    );

    if (windInfo.starAWind.dist <= 620) {
      this.visitedDomains.add("solis_azure");
    }
    if (windInfo.starBWind.dist <= 620) {
      this.visitedDomains.add("ignis_crimson");
    }

    // 4. Enforce intense stellar energy zones and core photosphere collisions for both stars.
    let collided = false;
    let inEnergyZone = false;
    let activeStarHazard = null;

    for (const star of this.stars) {
      const dx = ship.x - star.x;
      const dy = ship.y - star.y;
      const dist = Math.hypot(dx, dy);

      const minStarDist = star.radius + ship.collisionRadius;
      if (dist < minStarDist) {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const ny = dist > 0.0001 ? dy / dist : 0;
        const overlap = minStarDist - dist;
        if (
          ship.resolveCollision(
            { x: star.x, y: star.y, vx: 0, vy: 0 },
            nx,
            ny,
            overlap
          )
        ) {
          collided = true;
        }
      }

      if (dist < star.dangerZoneRadius) {
        inEnergyZone = true;
        activeStarHazard = star.name;
        const depth = clamp(
          1 - (dist - star.radius) / Math.max(1, star.dangerZoneRadius - star.radius),
          0,
          1
        );
        // Intense energy zone overheats & drains capacitor stability unless sail is folded / evacuated.
        const sailExpose = ship.sail.isDeployed ? 1.2 : 0.45;
        ship.applyHullDamage((4.5 + depth * 6.5) * dt);
        ship.sail.applyDamage((5.0 + depth * 7.5) * sailExpose * dt);
        ship.energy = Math.max(0, ship.energy - (12 + depth * 10) * dt);
      }
    }

    // 5. Collisions with moving plasma flare nodes.
    for (const flare of this.flareNodes) {
      const dx = ship.x - flare.x;
      const dy = ship.y - flare.y;
      const minDist = ship.collisionRadius + flare.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) {
        continue;
      }
      const dist = Math.sqrt(distSq);
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const overlap = minDist - dist;
      if (ship.resolveCollision(flare, nx, ny, overlap)) {
        collided = true;
      }
    }

    // 6. Warning indicators.
    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (inEnergyZone) {
      warningLevel = "danger";
      warningMessage = `INTENSE SOLAR ENERGY ZONE: ${(activeStarHazard || "STAR").toUpperCase()} — FOLD SAIL OR VEER OUT`;
      warningKind = "star_danger";
    } else if (windInfo.inShearZone) {
      warningLevel = "caution";
      warningMessage = "COMPETING TWIN WINDS — ANGLE SAIL TO BALANCE FORCES";
      warningKind = "star_shear";
    }

    this.lastTelemetry = {
      active: true,
      dominantStar: windInfo.dominantStar,
      visitedDomainCount: this.visitedDomains.size,
      starAStrength: Number(windInfo.starAWind.strength.toFixed(2)),
      starBStrength: Number(windInfo.starBWind.strength.toFixed(2)),
      netStrength: Number(windInfo.strength.toFixed(2)),
      netAngle: windInfo.angle,
      inShearZone: windInfo.inShearZone,
      inEnergyZone,
      activeStarHazard,
      warningLevel,
      warningMessage,
      warningKind,
      starAWind: windInfo.starAWind,
      starBWind: windInfo.starBWind,
    };

    return {
      active: true,
      collided,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render both animated stars, coronal energy danger rings, two radial wind particle systems,
   * orbiting flares, and ship dual-wind vector indicators.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {boolean} [reducedMotion=false]
   */
  render(ctx, camera, viewport, ship, reducedMotion = false) {
    if (!this.active) {
      return;
    }

    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    const t = reducedMotion ? 0 : this.time;

    ctx.save();

    // 1. Render both stars, animated corona rings, flares, and radial wind particle streams.
    const streamLists = [this.streamParticlesA, this.streamParticlesB];
    for (let sIdx = 0; sIdx < this.stars.length; sIdx += 1) {
      const star = this.stars[sIdx];
      const sx = halfW + (star.x - camera.x);
      const sy = halfH + (star.y - camera.y);

      // Radial wind streaks from this star.
      ctx.strokeStyle = star.streakColor;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.48;
      for (const p of streamLists[sIdx]) {
        const px = sx + Math.cos(p.angle) * p.dist;
        const py = sy + Math.sin(p.angle) * p.dist;
        if (px < -40 || px > viewport.width + 40 || py < -40 || py > viewport.height + 40) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(
          px + Math.cos(p.angle) * p.length,
          py + Math.sin(p.angle) * p.length
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (
        sx < -star.dangerZoneRadius - 40 ||
        sx > viewport.width + star.dangerZoneRadius + 40 ||
        sy < -star.dangerZoneRadius - 40 ||
        sy > viewport.height + star.dangerZoneRadius + 40
      ) {
        continue;
      }

      // Corona Energy Danger Zone Halo & Dashed Warning Ring.
      const cGrad = ctx.createRadialGradient(
        sx,
        sy,
        star.radius * 0.7,
        sx,
        sy,
        star.dangerZoneRadius
      );
      cGrad.addColorStop(0, star.midColor);
      cGrad.addColorStop(0.45, star.coronaColor);
      cGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, star.dangerZoneRadius, 0, Math.PI * 2);
      ctx.fill();

      const dangerPulse = reducedMotion ? 0.65 : 0.45 + 0.3 * Math.sin(t * 4.2 + sIdx);
      ctx.strokeStyle = `rgba(251, 113, 133, ${dangerPulse.toFixed(2)})`;
      ctx.lineWidth = 2.1;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(sx, sy, star.dangerZoneRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rotating Stellar Prominence Arcs.
      for (let arcIdx = 0; arcIdx < 3; arcIdx += 1) {
        const startA = t * star.spinSpeed + (arcIdx * Math.PI * 2) / 3;
        ctx.strokeStyle = star.midColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, star.radius + 14 + arcIdx * 5, startA, startA + 0.9);
        ctx.stroke();
      }

      // Pulsing Stellar Photosphere.
      const pulseR = star.radius * (reducedMotion ? 1 : 1 + Math.sin(t * 3 + sIdx) * 0.04);
      const bodyGrad = ctx.createRadialGradient(sx, sy, 6, sx, sy, pulseR);
      bodyGrad.addColorStop(0, "#ffffff");
      bodyGrad.addColorStop(0.45, star.coreColor);
      bodyGrad.addColorStop(1, star.midColor);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Orbiting Corona Plasma Flares.
    for (const flare of this.flareNodes) {
      const fx = halfW + (flare.x - camera.x);
      const fy = halfH + (flare.y - camera.y);
      if (
        fx < -flare.radius - 20 ||
        fx > viewport.width + flare.radius + 20 ||
        fy < -flare.radius - 20 ||
        fy > viewport.height + flare.radius + 20
      ) {
        continue;
      }
      ctx.fillStyle = flare.starIndex === 0 ? "#7dd3fc" : "#fb923c";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fx, fy, flare.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Ship Dual-Star Wind Force Vectors showing competing directions.
    if (this.lastTelemetry.starAWind && this.lastTelemetry.starBWind) {
      const shipScreenX = halfW + (ship.x - camera.x);
      const shipScreenY = halfH + (ship.y - camera.y);
      const drawVec = (vec, color) => {
        const len = 24 + vec.strength * 20;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(shipScreenX, shipScreenY);
        ctx.lineTo(shipScreenX + vec.nx * len, shipScreenY + vec.ny * len);
        ctx.stroke();
      };
      drawVec(this.lastTelemetry.starAWind, "rgba(56, 189, 248, 0.78)");
      drawVec(this.lastTelemetry.starBWind, "rgba(251, 146, 60, 0.78)");
      ctx.setLineDash([]);
    }

    ctx.restore();
  }
}
