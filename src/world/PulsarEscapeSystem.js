import { clamp } from "../utils/math.js";
import { normalizeAngle } from "../entities/Spaceship.js";

/**
 * Simulates Phase 27 "The Pulsar Escape":
 * - Rapidly spinning magnetized neutron pulsar emitting twin sweeping relativistic energy beams
 * - Predictable periodic rotation + beam active/recharge cycle
 * - Shielded Safe Zones blocking energy beam strikes and stabilizing hull & energy
 * - Escalating ambient energy danger over time culminating in meltdown lockout if exit isn't reached
 * - Rotating beam animations, sweep sightlines, danger meters, and HUD alerts
 */
export class PulsarEscapeSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Vela Pulsar Sector";
    this.pulsar = {
      name: "Vela Pulsar X-1",
      x: 240,
      y: -180,
      coreRadius: 56,
      beamReach: 1350,
      beamHalfAngle: 0.22,
      beamAngle: 0.35,
      spinSpeed: 0.92,
    };
    this.safeZones = [];
    this.timeLimit = 76;
    this.timeRemaining = 76;
    this.dangerOverloaded = false;
    this.dangerLevelPct = 0;
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      beamActive: true,
      beamAngleDeg: 0,
      inSafeZone: false,
      safeZoneName: null,
      inBeam: false,
      dangerLevelPct: 0,
      timeRemaining: 76,
      dangerOverloaded: false,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure The Pulsar Escape encounter, or disable cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.dangerOverloaded = false;
    this.dangerLevelPct = 0;

    if (!config) {
      this.active = false;
      this.safeZones = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Vela Pulsar Sector";
    this.timeLimit = config.timeLimit ?? 76;
    this.timeRemaining = this.timeLimit;
    this.pulsar = {
      name: "Vela Pulsar X-1",
      x: config.pulsarX ?? 240,
      y: config.pulsarY ?? -180,
      coreRadius: 56,
      beamReach: 1350,
      beamHalfAngle: 0.22,
      beamAngle: 0.35,
      spinSpeed: 0.92,
    };

    // Shielded Safe Zones positioned along the pulsar escape corridor where beams cannot pierce.
    this.safeZones = [
      { name: "Shield Bunker Alpha", x: -120, y: 15, radius: 92 },
      { name: "Magnetosphere Pocket Beta", x: 350, y: 45, radius: 94 },
      { name: "Shadow Shelter Gamma", x: 650, y: -270, radius: 96 },
      { name: "Outer Bulwark Delta", x: 930, y: -335, radius: 92 },
    ];

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      timeRemaining: this.timeRemaining,
    };
  }

  /**
   * Compute pulsar rotation cycle and beam firing phase (periodic 6s cycle: 3.8s firing sweep, 2.2s vent cooldown).
   * @returns {{ beamActive: boolean, preWarn: boolean, spinRate: number }}
   */
  getBeamCycleState() {
    const cycleT = this.time % 6.0;
    const beamActive = cycleT < 3.8;
    const preWarn = cycleT >= 5.0;
    // Escalating pulsar rotation rate as ambient energy danger climbs.
    const dangerRatio = clamp(1 - this.timeRemaining / Math.max(1, this.timeLimit), 0, 1);
    const spinRate = this.pulsar.spinSpeed * (1 + dangerRatio * 0.45);
    return { beamActive, preWarn, spinRate };
  }

  /**
   * Check whether a world point falls inside either opposing sweeping pulsar beam cone.
   * @param {number} wx
   * @param {number} wy
   * @returns {boolean}
   */
  isPointInBeam(wx, wy) {
    const dx = wx - this.pulsar.x;
    const dy = wy - this.pulsar.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.pulsar.beamReach || dist < this.pulsar.coreRadius * 0.5) {
      return false;
    }
    const pointAngle = Math.atan2(dy, dx);
    for (const jetAngle of [this.pulsar.beamAngle, normalizeAngle(this.pulsar.beamAngle + Math.PI)]) {
      if (Math.abs(normalizeAngle(pointAngle - jetAngle)) <= this.pulsar.beamHalfAngle) {
        return true;
      }
    }
    return false;
  }

  /**
   * Modulate solar wind between beam attacks & during pulsar surges.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applyPulsarWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const cycle = this.getBeamCycleState();
    const wave = Math.sin(this.time * 1.05 + shipX * 0.0025) * 0.25;
    return {
      ...baseWind,
      angle: -0.42 + wave,
      strength: cycle.beamActive ? 1.58 : 1.24,
      regionName: `${this.sectorName} (${cycle.beamActive ? "BEAM SWEEP" : "COOLING WINDOW"})`,
    };
  }

  /**
   * Advance pulsar beam rotation, safe-zone shielding, beam hazard strikes, and danger escalation.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {boolean} [levelCompleted=false]
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   dangerOverloaded: boolean,
   *   telemetry: object
   * }}
   */
  update(dt, ship, levelCompleted = false) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        dangerOverloaded: false,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;
    if (!levelCompleted && this.timeRemaining > 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    }

    this.dangerLevelPct = Math.round(
      clamp((1 - this.timeRemaining / Math.max(1, this.timeLimit)) * 100, 0, 100)
    );
    const dangerOverloaded = !levelCompleted && this.timeRemaining <= 0;
    if (dangerOverloaded) {
      this.dangerOverloaded = true;
    }

    // 1. Rotate pulsar beam jets predictably.
    const cycle = this.getBeamCycleState();
    this.pulsar.beamAngle = normalizeAngle(
      this.pulsar.beamAngle + cycle.spinRate * dt
    );

    // 2. Check shielded Safe Zones.
    let inSafeZone = false;
    let safeZoneName = null;
    for (const sz of this.safeZones) {
      if (Math.hypot(ship.x - sz.x, ship.y - sz.y) <= sz.radius) {
        inSafeZone = true;
        safeZoneName = sz.name;
        ship.energy = clamp(ship.energy + 8 * dt, 0, 100);
        if (ship.hull < ship.maxHull && ship.hull > 0) {
          ship.hull = clamp(ship.hull + 3 * dt, 0, ship.maxHull);
        }
        break;
      }
    }

    // 3. Enforce core collision against spinning pulsar neutron star.
    let collided = false;
    const dx = ship.x - this.pulsar.x;
    const dy = ship.y - this.pulsar.y;
    const dist = Math.hypot(dx, dy);
    const minCore = this.pulsar.coreRadius + ship.collisionRadius;
    if (dist < minCore) {
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const overlap = minCore - dist;
      if (
        ship.resolveCollision(
          { x: this.pulsar.x, y: this.pulsar.y, vx: 0, vy: 0 },
          nx,
          ny,
          overlap
        )
      ) {
        collided = true;
      }
    }

    // 4. Enforce sweeping energy beam hazard (negated inside Safe Zones).
    const dangerScale = 1 + (this.dangerLevelPct / 100) * 0.65;
    const inBeam =
      !inSafeZone && cycle.beamActive && this.isPointInBeam(ship.x, ship.y);
    if (inBeam) {
      const sailMul = ship.sail.isDeployed ? 1.1 : 0.5;
      ship.applyHullDamage(14 * dangerScale * dt);
      ship.sail.applyDamage(12 * sailMul * dangerScale * dt);
      ship.energy = Math.max(0, ship.energy - 18 * dangerScale * dt);
      // Push outward gently along beam ray.
      if (dist > 1) {
        ship.vx += (dx / dist) * 44 * dt;
        ship.vy += (dy / dist) * 44 * dt;
      }
    }

    // 5. Build HUD danger warning indicators.
    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (inBeam) {
      warningLevel = "danger";
      warningMessage = `PULSAR ENERGY BEAM STRIKE! (${this.dangerLevelPct}% DANGER)`;
      warningKind = "pulsar_danger";
    } else if (this.dangerLevelPct >= 80 && !levelCompleted) {
      warningLevel = "urgent";
      warningMessage = `CRITICAL PULSAR OVERLOAD ${this.dangerLevelPct}% · ${this.timeRemaining.toFixed(1)}s TO EXIT`;
      warningKind = "pulsar_danger";
    } else if (inSafeZone) {
      warningLevel = "safe";
      warningMessage = `SAFE ZONE SHIELDED: ${(safeZoneName || "SHELTER").toUpperCase()}`;
      warningKind = "pulsar_safe";
    } else if (cycle.preWarn) {
      warningLevel = "caution";
      warningMessage = "PULSAR BEAM SWEEP INCOMING — MOVE TO SAFE ZONE";
      warningKind = "pulsar_caution";
    } else if (cycle.beamActive) {
      warningLevel = "caution";
      warningMessage = `PULSAR BEAMS SWEEPING · DANGER ${this.dangerLevelPct}%`;
      warningKind = "pulsar_caution";
    }

    this.lastTelemetry = {
      active: true,
      beamActive: cycle.beamActive,
      beamAngleDeg: Math.round((this.pulsar.beamAngle * 180) / Math.PI),
      inSafeZone,
      safeZoneName,
      inBeam,
      dangerLevelPct: this.dangerLevelPct,
      timeRemaining: Number(this.timeRemaining.toFixed(1)),
      dangerOverloaded: this.dangerOverloaded,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      dangerOverloaded,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render pulsar neutron core, twin rotating energy beam cones, pre-sweep warnings,
   * and shielded Safe Zones.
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
    const px = halfW + (this.pulsar.x - camera.x);
    const py = halfH + (this.pulsar.y - camera.y);
    const cycle = this.getBeamCycleState();
    const t = reducedMotion ? 0 : this.time;

    ctx.save();

    // 1. Rotating Twin Energy Beam Cones / Targeting Sightlines.
    for (const jetAngle of [
      this.pulsar.beamAngle,
      normalizeAngle(this.pulsar.beamAngle + Math.PI),
    ]) {
      const a0 = jetAngle - this.pulsar.beamHalfAngle;
      const a1 = jetAngle + this.pulsar.beamHalfAngle;

      if (cycle.beamActive) {
        const beamGrad = ctx.createRadialGradient(
          px,
          py,
          this.pulsar.coreRadius,
          px,
          py,
          this.pulsar.beamReach
        );
        beamGrad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
        beamGrad.addColorStop(0.28, "rgba(56, 189, 248, 0.45)");
        beamGrad.addColorStop(0.7, "rgba(244, 63, 94, 0.24)");
        beamGrad.addColorStop(1, "rgba(244, 63, 94, 0)");

        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, this.pulsar.beamReach, a0, a1);
        ctx.closePath();
        ctx.fill();
      } else {
        // Cooling / Pre-warning faint tracking sightline.
        ctx.strokeStyle = cycle.preWarn
          ? "rgba(251, 113, 133, 0.65)"
          : "rgba(56, 189, 248, 0.28)";
        ctx.lineWidth = cycle.preWarn ? 2.2 : 1.4;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(
          px + Math.cos(jetAngle) * this.pulsar.beamReach,
          py + Math.sin(jetAngle) * this.pulsar.beamReach
        );
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 2. Shielded Safe Zones along route.
    for (const sz of this.safeZones) {
      const sx = halfW + (sz.x - camera.x);
      const sy = halfH + (sz.y - camera.y);
      if (
        sx < -sz.radius - 20 ||
        sx > viewport.width + sz.radius + 20 ||
        sy < -sz.radius - 20 ||
        sy > viewport.height + sz.radius + 20
      ) {
        continue;
      }
      const sGrad = ctx.createRadialGradient(sx, sy, 8, sx, sy, sz.radius);
      sGrad.addColorStop(0, "rgba(16, 185, 129, 0.28)");
      sGrad.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, sz.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(sx, sy, sz.radius, t * 0.4, t * 0.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Spinning Neutron Pulsar Core & Magnetic Rings.
    if (
      px > -200 &&
      px < viewport.width + 200 &&
      py > -200 &&
      py < viewport.height + 200
    ) {
      for (let ring = 0; ring < 3; ring += 1) {
        ctx.strokeStyle = ring === 0 ? "#67e8f9" : "#f472b6";
        ctx.lineWidth = 2.2;
        const rot = this.pulsar.beamAngle + ring * 0.9;
        ctx.beginPath();
        ctx.arc(px, py, this.pulsar.coreRadius + 16 + ring * 14, rot, rot + Math.PI * 1.15);
        ctx.stroke();
      }

      const pGrad = ctx.createRadialGradient(
        px,
        py,
        4,
        px,
        py,
        this.pulsar.coreRadius
      );
      pGrad.addColorStop(0, "#ffffff");
      pGrad.addColorStop(0.5, "#67e8f9");
      pGrad.addColorStop(1, "#4f46e5");
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, this.pulsar.coreRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
