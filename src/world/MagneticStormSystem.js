import { clamp } from "../utils/math.js";

/**
 * Simulates Phase 18 "The Magnetic Storm":
 * - Unstable electromagnetic fields causing sudden direction & velocity deflections
 * - Changing navigation wind fronts driven by shifting plasma storms
 * - Magnetic energy discharge zones (energy drain + hull/sail stress)
 * - Charged drifting space debris obstacles
 * - Magnetic flux field lines, lightning arcs, and HUD warning indicators
 */
export class MagneticStormSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Lorentz Expanse";
    this.magneticFields = [];
    this.energyZones = [];
    this.debrisObstacles = [];
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      fieldIntensityPct: 0,
      inMagneticField: false,
      inEnergyZone: false,
      activeZoneName: null,
      headingShiftActive: false,
      magneticCondition: "Nominal",
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure the Magnetic Storm encounter, or disable it cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    if (!config) {
      this.active = false;
      this.magneticFields = [];
      this.energyZones = [];
      this.debrisObstacles = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Lorentz Expanse";

    // Unstable dipole magnetic fields across the storm corridor.
    this.magneticFields = [
      {
        name: "North Dipole Shear",
        x: -20,
        y: -40,
        radius: 250,
        polarity: 1,
        torqueStrength: 0.72,
        pullForce: 22,
        phase: 0.2,
      },
      {
        name: "Inverse Flux Cell",
        x: 340,
        y: 95,
        radius: 270,
        polarity: -1,
        torqueStrength: 0.85,
        pullForce: 26,
        phase: 1.7,
      },
      {
        name: "Magnetopause Eddy",
        x: 680,
        y: -210,
        radius: 280,
        polarity: 1,
        torqueStrength: 0.92,
        pullForce: 28,
        phase: 3.1,
      },
      {
        name: "Faraday Vortex",
        x: 920,
        y: -140,
        radius: 240,
        polarity: -1,
        torqueStrength: 0.78,
        pullForce: 24,
        phase: 4.5,
      },
    ];

    // High-voltage magnetic energy discharge pockets to avoid.
    this.energyZones = [
      {
        name: "Magnetic Arc Cell A",
        x: 170,
        y: -155,
        radius: 120,
        energyDrain: 26,
        hullDps: 4.2,
        sailDps: 5.0,
      },
      {
        name: "Plasma Coil Zone B",
        x: 515,
        y: -10,
        radius: 128,
        energyDrain: 28,
        hullDps: 4.8,
        sailDps: 5.6,
      },
      {
        name: "EM Corona Pocket C",
        x: 840,
        y: -355,
        radius: 115,
        energyDrain: 24,
        hullDps: 4.0,
        sailDps: 4.8,
      },
    ];

    // Magnetized metallic space debris plates drifting across lanes.
    this.debrisObstacles = [
      { name: "Magnetized Hull Plate", x: -110, y: 80, baseVx: 14, baseVy: -18, radius: 18, phase: 0.3 },
      { name: "Severed Solar Truss", x: 65, y: 35, baseVx: -16, baseVy: 15, radius: 21, phase: 1.1 },
      { name: "Charged Relay Core", x: 225, y: -35, baseVx: 15, baseVy: 20, radius: 23, phase: 2.0 },
      { name: "Twisted Alloy Strut", x: 295, y: 185, baseVx: -18, baseVy: -14, radius: 19, phase: 2.9 },
      { name: "Induction Coil Scrap", x: 430, y: -150, baseVx: 12, baseVy: 22, radius: 22, phase: 0.8 },
      { name: "Sat-Dish Wreckage", x: 560, y: 125, baseVx: -17, baseVy: -19, radius: 24, phase: 3.4 },
      { name: "Flux Capacitor Husk", x: 635, y: -95, baseVx: 19, baseVy: -13, radius: 20, phase: 4.2 },
      { name: "Polarized Bulkhead", x: 760, y: -60, baseVx: -15, baseVy: 21, radius: 22, phase: 1.6 },
      { name: "Ionized Conduit", x: 890, y: -255, baseVx: 16, baseVy: 17, radius: 19, phase: 5.0 },
      { name: "Sheared Girder", x: 965, y: -495, baseVx: -14, baseVy: 18, radius: 21, phase: 2.5 },
      { name: "EM Shield Panel", x: 45, y: -210, baseVx: 18, baseVy: 12, radius: 18, phase: 3.9 },
      { name: "Drifting Beacon Fin", x: 405, y: 190, baseVx: -13, baseVy: -20, radius: 17, phase: 4.7 },
    ].map((d, idx) => ({
      ...d,
      originX: d.x,
      originY: d.y,
      vx: d.baseVx,
      vy: d.baseVy,
      rotation: idx * 0.55,
      spin: (idx % 2 === 0 ? 1 : -1) * (0.85 + (idx % 3) * 0.38),
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      magneticCondition: "Storm Front",
    };
  }

  /**
   * Compute dynamic electromagnetic-storm wind shifts for navigation.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {{ angle: number, strength: number, regionName: string, stormCondition: string }}
   */
  applyStormWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return { ...baseWind, stormCondition: "Nominal" };
    }

    // Periodic geomagnetic front shifts wind vector smoothly & noticeably every ~7s cycle.
    const cycle = this.time % 8.0;
    const isReversal = cycle >= 5.2 && cycle < 7.2;
    const spatialWave = Math.sin(shipX * 0.0045 + shipY * 0.004 + this.time * 0.7);

    const angleOffset = isReversal
      ? 0.95 * (Math.floor(this.time / 8.0) % 2 === 0 ? 1 : -1)
      : spatialWave * 0.42;

    const strength = isReversal
      ? 1.62
      : clamp(1.22 + Math.cos(this.time * 0.9) * 0.28, 0.95, 1.55);

    const stormCondition = isReversal
      ? "EM POLARITY REVERSAL"
      : spatialWave > 0.45
        ? "SOLAR FLUX SURGE"
        : "MAGNETIC DRIFT";

    return {
      ...baseWind,
      angle: -0.35 + angleOffset,
      strength,
      regionName: this.sectorName,
      stormCondition,
    };
  }

  /**
   * Advance magnetic storm fields, sudden directional shifts, energy zone hazards, and debris collisions.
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

    // 1. Advance magnetized space debris drift & spin.
    for (const d of this.debrisObstacles) {
      const wave = Math.sin(this.time * 0.75 + d.phase);
      const deriv = Math.cos(this.time * 0.75 + d.phase) * 0.75;
      d.x = d.originX + d.baseVx * wave * 4.2;
      d.y = d.originY + d.baseVy * wave * 4.2;
      d.vx = d.baseVx * deriv * 4.2;
      d.vy = d.baseVy * deriv * 4.2;
      d.rotation += d.spin * dt;
    }

    // 2. Apply unstable magnetic field torque & sudden directional kicks.
    let inMagneticField = false;
    let activeFieldName = null;
    let maxIntensity = 0;

    // Periodic global EMP wave that briefly jerks ship heading every 8s.
    const cycle = this.time % 8.0;
    const empPreWarning = cycle >= 4.2 && cycle < 5.2;
    const headingShiftActive = cycle >= 5.2 && cycle < 6.4;

    if (headingShiftActive) {
      const shiftDir = Math.floor(this.time / 8.0) % 2 === 0 ? 1 : -1;
      ship.rotation += shiftDir * 0.85 * dt;
    }

    for (const field of this.magneticFields) {
      const dx = ship.x - field.x;
      const dy = ship.y - field.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= field.radius) {
        continue;
      }
      inMagneticField = true;
      activeFieldName = field.name;
      const intensity = clamp(1 - dist / field.radius, 0, 1);
      maxIntensity = Math.max(maxIntensity, intensity);

      // Oscillating polarity causes fluctuating ship direction & perpendicular Lorentz force.
      const pulse = Math.sin(this.time * 2.2 + field.phase);
      const dynPolarity = field.polarity * (pulse >= 0 ? 1 : -1);
      ship.rotation += dynPolarity * field.torqueStrength * (0.45 + intensity) * dt;

      if (dist > 1) {
        const tx = -dy / dist;
        const ty = dx / dist;
        ship.vx += tx * dynPolarity * field.pullForce * (0.4 + intensity) * dt;
        ship.vy += ty * dynPolarity * field.pullForce * (0.4 + intensity) * dt;
      }
    }

    // 3. Apply hazardous magnetic energy zones.
    let inEnergyZone = false;
    let activeZoneName = null;
    for (const zone of this.energyZones) {
      const dx = ship.x - zone.x;
      const dy = ship.y - zone.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= zone.radius) {
        continue;
      }
      inEnergyZone = true;
      activeZoneName = zone.name;
      const depth = clamp(1 - dist / zone.radius, 0, 1);
      maxIntensity = Math.max(maxIntensity, 0.7 + depth * 0.3);

      ship.energy = Math.max(0, ship.energy - zone.energyDrain * (0.5 + depth * 0.5) * dt);
      const sailMul = ship.sail.isDeployed ? 1.0 : 0.45;
      ship.applyHullDamage(zone.hullDps * (0.4 + depth * 0.6) * dt);
      ship.sail.applyDamage(zone.sailDps * (0.4 + depth * 0.6) * sailMul * dt);
    }

    // 4. Resolve magnetized debris collisions.
    let collided = false;
    for (const debris of this.debrisObstacles) {
      const dx = ship.x - debris.x;
      const dy = ship.y - debris.y;
      const minDist = ship.collisionRadius + debris.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) {
        continue;
      }
      const dist = Math.sqrt(distSq);
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const overlap = minDist - dist;
      if (ship.resolveCollision(debris, nx, ny, overlap)) {
        collided = true;
      }
    }

    // 5. Telemetry & warning indicator computation.
    const fieldIntensityPct = Math.round(
      clamp(
        headingShiftActive ? Math.max(78, maxIntensity * 100) : maxIntensity * 100,
        0,
        100
      )
    );

    let magneticCondition = "Flux Corridor";
    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (inEnergyZone) {
      magneticCondition = activeZoneName || "Energy Zone";
      warningLevel = "danger";
      warningMessage = `MAGNETIC ENERGY ZONE: ${(activeZoneName || "SURGE").toUpperCase()} — EVADE`;
      warningKind = "mag_danger";
    } else if (headingShiftActive) {
      magneticCondition = "EMP Polarity Shift";
      warningLevel = "emp_surge";
      warningMessage = "ELECTROMAGNETIC PULSE — COMPENSATE HEADING & SAIL";
      warningKind = "mag_emp";
    } else if (inMagneticField) {
      magneticCondition = activeFieldName || "Magnetic Field";
      warningLevel = "caution";
      warningMessage = `UNSTABLE MAGNETIC FIELD · ${fieldIntensityPct}% FLUX`;
      warningKind = "mag_caution";
    } else if (empPreWarning) {
      magneticCondition = "EMP Charge Building";
      warningLevel = "caution";
      warningMessage = "EM SURGE IMMINENT — ADJUST SAIL COURSE";
      warningKind = "mag_caution";
    }

    this.lastTelemetry = {
      active: true,
      fieldIntensityPct,
      inMagneticField,
      inEnergyZone,
      activeZoneName: inEnergyZone ? activeZoneName : inMagneticField ? activeFieldName : null,
      headingShiftActive,
      magneticCondition,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render unstable magnetic flux lines, crackling EM energy zones, magnetized debris,
   * and EMP interference overlays.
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

    // 1. Unstable magnetic dipole fields with concentric flux rings & dipole loops.
    for (const field of this.magneticFields) {
      const fx = halfW + (field.x - camera.x);
      const fy = halfH + (field.y - camera.y);
      if (
        fx < -field.radius - 30 ||
        fx > viewport.width + field.radius + 30 ||
        fy < -field.radius - 30 ||
        fy > viewport.height + field.radius + 30
      ) {
        continue;
      }

      const fGrad = ctx.createRadialGradient(fx, fy, 12, fx, fy, field.radius);
      fGrad.addColorStop(0, "rgba(56, 189, 248, 0.22)");
      fGrad.addColorStop(0.6, "rgba(168, 85, 247, 0.11)");
      fGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, field.radius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating magnetic flux arcs around dipole center.
      for (let ring = 1; ring <= 3; ring += 1) {
        const r = field.radius * (ring * 0.28);
        const ang = t * (0.55 * field.polarity) + ring * 0.9;
        ctx.strokeStyle =
          ring % 2 === 0
            ? "rgba(56, 189, 248, 0.44)"
            : "rgba(192, 132, 252, 0.36)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(fx, fy, r, ang, ang + Math.PI * 1.35);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 2. High-energy magnetic discharge zones.
    for (const zone of this.energyZones) {
      const zx = halfW + (zone.x - camera.x);
      const zy = halfH + (zone.y - camera.y);
      if (
        zx < -zone.radius - 30 ||
        zx > viewport.width + zone.radius + 30 ||
        zy < -zone.radius - 30 ||
        zy > viewport.height + zone.radius + 30
      ) {
        continue;
      }

      const pulse = reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(t * 5.2);
      const zGrad = ctx.createRadialGradient(zx, zy, 8, zx, zy, zone.radius);
      zGrad.addColorStop(0, "rgba(244, 63, 94, 0.36)");
      zGrad.addColorStop(0.55, "rgba(232, 121, 249, 0.2)");
      zGrad.addColorStop(1, "rgba(244, 63, 94, 0)");
      ctx.fillStyle = zGrad;
      ctx.beginPath();
      ctx.arc(zx, zy, zone.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(251, 113, 133, ${(0.72 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(zx, zy, zone.radius, t * 0.6, t * 0.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Lightning filaments radiating inside energy zone.
      for (let bolt = 0; bolt < 3; bolt += 1) {
        const bAng = t * 1.4 + (bolt * Math.PI * 2) / 3;
        const midX = zx + Math.cos(bAng + 0.25) * (zone.radius * 0.48);
        const midY = zy + Math.sin(bAng + 0.25) * (zone.radius * 0.48);
        const endX = zx + Math.cos(bAng) * (zone.radius * 0.88);
        const endY = zy + Math.sin(bAng) * (zone.radius * 0.88);
        ctx.strokeStyle = "rgba(186, 230, 253, 0.72)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(zx, zy);
        ctx.lineTo(midX, midY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      }
    }

    // 3. Magnetized metallic space debris obstacles.
    for (const d of this.debrisObstacles) {
      const dx = halfW + (d.x - camera.x);
      const dy = halfH + (d.y - camera.y);
      if (
        dx < -d.radius - 20 ||
        dx > viewport.width + d.radius + 20 ||
        dy < -d.radius - 20 ||
        dy > viewport.height + d.radius + 20
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(d.rotation);
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-d.radius, -d.radius * 0.45);
      ctx.lineTo(d.radius * 0.75, -d.radius * 0.7);
      ctx.lineTo(d.radius, d.radius * 0.35);
      ctx.lineTo(-d.radius * 0.55, d.radius * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. EMP pulse shimmer around ship when experiencing direction interference.
    if (this.lastTelemetry.headingShiftActive || this.lastTelemetry.inMagneticField) {
      const sx = halfW + (ship.x - camera.x);
      const sy = halfH + (ship.y - camera.y);
      ctx.strokeStyle = this.lastTelemetry.headingShiftActive
        ? "rgba(232, 121, 249, 0.85)"
        : "rgba(56, 189, 248, 0.62)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 40 + Math.sin(t * 9) * 4, 0, Math.PI * 1.4);
      ctx.stroke();
    }

    ctx.restore();
  }
}
