import { clamp, lerp } from "../utils/math.js";

const DEFAULT_PATH = Object.freeze([
  { x: -160, y: 40 },
  { x: 180, y: -140 },
  { x: 430, y: 80 },
  { x: 780, y: -240 },
  { x: 1140, y: -480 },
]);

/**
 * Simulates Phase 17 "The Comet Chase":
 * - Colourful icy comet nebula backdrop & drifting ice particles
 * - Moving lead comet along a curving path with sudden direction shifts
 * - Speed-boosting surrounding solar wind currents (slipstream wake + crosswind shifts)
 * - Moving ice fragments & rogue mini-comets
 * - Chase countdown timer & warning indicators
 */
export class CometChaseSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.timeLimit = 85;
    this.timeRemaining = 85;
    this.cometEscaped = false;
    this.path = DEFAULT_PATH;

    this.leadComet = {
      x: -160,
      y: 40,
      vx: 16,
      vy: -8,
      angle: -0.45,
      radius: 26,
      slipstreamRadius: 450,
    };

    this.iceFragments = [];
    this.rogueComets = [];
    this.auroraClouds = [];
    this.icyParticles = [];
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      timeLimit: 85,
      timeRemaining: 85,
      cometEscaped: false,
      distToComet: Infinity,
      cometDistanceKm: 0,
      inSlipstream: false,
      windShiftActive: false,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and reset the Comet Chase encounter, or disable it cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    if (!config) {
      this.active = false;
      this.iceFragments = [];
      this.rogueComets = [];
      this.auroraClouds = [];
      this.icyParticles = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.timeLimit = config.timeLimit ?? 85;
    this.timeRemaining = this.timeLimit;
    this.cometEscaped = false;
    this.path = config.path ?? DEFAULT_PATH;

    const startState = this._samplePath(0);
    this.leadComet = {
      x: startState.x,
      y: startState.y,
      vx: startState.dirX * 19,
      vy: startState.dirY * 19,
      angle: Math.atan2(startState.dirY, startState.dirX),
      radius: 26,
      slipstreamRadius: config.slipstreamRadius ?? 450,
    };

    // Moving ice fragment obstacles along and across the comet corridor.
    this.iceFragments = [
      { name: "Glacier Shard", x: 10, y: -55, baseVx: -6, baseVy: 18, radius: 17, phase: 0.4 },
      { name: "Cryo Boulder", x: 95, y: -185, baseVx: 10, baseVy: 20, radius: 21, phase: 1.2 },
      { name: "Frost Splitter", x: 245, y: -60, baseVx: -14, baseVy: 14, radius: 18, phase: 2.0 },
      { name: "Rime Chunk", x: 325, y: 20, baseVx: 12, baseVy: -22, radius: 22, phase: 2.7 },
      { name: "Permafrost Core", x: 475, y: -45, baseVx: -16, baseVy: 17, radius: 24, phase: 0.9 },
      { name: "Hail Monolith", x: 540, y: 125, baseVx: 18, baseVy: -15, radius: 20, phase: 3.6 },
      { name: "Comet Ejecta", x: 650, y: -135, baseVx: -12, baseVy: 22, radius: 19, phase: 4.1 },
      { name: "Blue Ice Spire", x: 735, y: -310, baseVx: 15, baseVy: 19, radius: 23, phase: 1.8 },
      { name: "Aurora Shard", x: 860, y: -175, baseVx: -19, baseVy: -14, radius: 18, phase: 5.0 },
      { name: "Crystal Cluster", x: 930, y: -370, baseVx: 14, baseVy: 21, radius: 22, phase: 2.3 },
      { name: "Drift Floe", x: 1020, y: -280, baseVx: -17, baseVy: -16, radius: 19, phase: 3.1 },
      { name: "Tail Fragment", x: -85, y: -95, baseVx: 13, baseVy: 16, radius: 16, phase: 0.7 },
      { name: "Cryo Spire", x: 605, y: -260, baseVx: 16, baseVy: 18, radius: 20, phase: 4.6 },
      { name: "Polaris Shard", x: 1070, y: -560, baseVx: -15, baseVy: 19, radius: 21, phase: 1.5 },
    ].map((f, idx) => ({
      ...f,
      originX: f.x,
      originY: f.y,
      vx: f.baseVx,
      vy: f.baseVy,
      rotation: idx * 0.6,
      spin: (idx % 2 === 0 ? 1 : -1) * (0.9 + (idx % 3) * 0.4),
    }));

    // Secondary fast rogue mini-comets streaking across intersecting lanes.
    this.rogueComets = [
      { name: "Crosswind Comet Alpha", originX: 280, originY: -420, dirX: 0.25, dirY: 0.96, span: 540, speed: 95, radius: 20, phase: 0.5 },
      { name: "Ion Streak Beta", originX: 660, originY: 220, dirX: -0.22, dirY: -0.97, span: 560, speed: 105, radius: 21, phase: 2.1 },
      { name: "Perihelion Dart Gamma", originX: 960, originY: -690, dirX: -0.18, dirY: 0.98, span: 520, speed: 112, radius: 22, phase: 3.9 },
    ].map((c) => ({
      ...c,
      x: c.originX,
      y: c.originY,
      vx: 0,
      vy: 0,
    }));

    // Colourful deep-space nebula/aurora regions along the chase corridor.
    this.auroraClouds = [
      { x: -120, y: 10, radius: 340, color: "rgba(34, 211, 238, 0.14)" },
      { x: 240, y: -110, radius: 390, color: "rgba(232, 121, 249, 0.13)" },
      { x: 560, y: 10, radius: 370, color: "rgba(56, 189, 248, 0.14)" },
      { x: 860, y: -270, radius: 420, color: "rgba(167, 139, 250, 0.14)" },
      { x: 1140, y: -480, radius: 380, color: "rgba(45, 212, 191, 0.15)" },
    ];

    this.icyParticles = Array.from({ length: 48 }, (_, i) => ({
      nx: ((i * 67 + 13) % 100) / 100,
      ny: ((i * 41 + 29) % 100) / 100,
      speed: 0.75 + (i % 5) * 0.22,
      size: 1.4 + (i % 3) * 0.9,
      hue: i % 3 === 0 ? "#a5f3fc" : i % 3 === 1 ? "#f0abfc" : "#bae6fd",
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      timeLimit: this.timeLimit,
      timeRemaining: this.timeRemaining,
    };
  }

  /**
   * Compute comet-enhanced solar wind currents (slipstream speed boost & course-shift gusts).
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {{ angle: number, strength: number, regionName: string, inSlipstream: boolean, windShiftActive: boolean }}
   */
  applyWindCurrent(baseWind, shipX, shipY) {
    if (!this.active) {
      return { ...baseWind, inSlipstream: false, windShiftActive: false };
    }

    const progress = clamp(this.time / Math.max(1, this.timeLimit), 0, 1);
    const distToComet = Math.hypot(
      shipX - this.leadComet.x,
      shipY - this.leadComet.y
    );

    // Scheduled sudden wind/course shifts around 28% and 60% chase progress.
    const shiftWindow1 = progress >= 0.24 && progress <= 0.34;
    const shiftWindow2 = progress >= 0.56 && progress <= 0.66;
    const windShiftActive = shiftWindow1 || shiftWindow2;

    const cometAngle = this.leadComet.angle;
    const inSlipstream = distToComet <= this.leadComet.slipstreamRadius;

    let targetAngle = cometAngle;
    let targetStrength = Math.max(1.18, baseWind.strength * 1.15);
    let regionName = "Comet Aurora Stream";

    if (inSlipstream) {
      const proximity = clamp(
        1 - distToComet / this.leadComet.slipstreamRadius,
        0,
        1
      );
      targetStrength = lerp(1.48, 2.02, proximity);
      regionName = "Comet Wake Slipstream";
    }

    if (windShiftActive) {
      const shiftSign = shiftWindow1 ? 1 : -1;
      targetAngle = cometAngle + shiftSign * 0.92;
      targetStrength = Math.max(targetStrength, 1.65);
      regionName = "Crosswind Ice Eddy";
    }

    return {
      ...baseWind,
      angle: targetAngle,
      strength: targetStrength,
      regionName,
      inSlipstream,
      windShiftActive,
    };
  }

  /**
   * Advance moving lead comet, chase timer, ice fragments, rogue comets, and collisions.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {boolean} [levelCompleted=false]
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   timerExpired: boolean,
   *   telemetry: object
   * }}
   */
  update(dt, ship, levelCompleted = false) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        timerExpired: false,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;
    if (!levelCompleted && this.timeRemaining > 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    }

    const timerExpired = !levelCompleted && this.timeRemaining <= 0;
    if (timerExpired) {
      this.cometEscaped = true;
    }

    // 1. Advance Lead Comet along curving trajectory.
    const progress = clamp(this.time / Math.max(1, this.timeLimit), 0, 1);
    const sample = this._samplePath(progress);
    const prevX = this.leadComet.x;
    const prevY = this.leadComet.y;
    this.leadComet.x = sample.x;
    this.leadComet.y = sample.y;
    if (dt > 0.0001) {
      this.leadComet.vx = (this.leadComet.x - prevX) / dt;
      this.leadComet.vy = (this.leadComet.y - prevY) / dt;
    }
    this.leadComet.angle = Math.atan2(sample.dirY, sample.dirX);

    // 2. Oscillate moving ice fragment obstacles across the lane.
    for (const frag of this.iceFragments) {
      const wave = Math.sin(this.time * 0.85 + frag.phase);
      const waveDeriv = Math.cos(this.time * 0.85 + frag.phase) * 0.85;
      frag.x = frag.originX + frag.baseVx * wave * 4.5;
      frag.y = frag.originY + frag.baseVy * wave * 4.5;
      frag.vx = frag.baseVx * waveDeriv * 4.5;
      frag.vy = frag.baseVy * waveDeriv * 4.5;
      frag.rotation += frag.spin * dt;
    }

    // 3. Advance sweeping rogue mini-comets.
    for (const rc of this.rogueComets) {
      const cycle = ((this.time * rc.speed + rc.phase * 120) % (rc.span * 2)) - rc.span;
      rc.x = rc.originX + rc.dirX * cycle;
      rc.y = rc.originY + rc.dirY * cycle;
      rc.vx = rc.dirX * rc.speed;
      rc.vy = rc.dirY * rc.speed;
    }

    // 4. Advance foreground icy particles.
    for (const p of this.icyParticles) {
      p.nx = (p.nx + Math.cos(this.leadComet.angle) * 0.16 * p.speed * dt + 1) % 1;
      p.ny = (p.ny + Math.sin(this.leadComet.angle) * 0.16 * p.speed * dt + 1) % 1;
    }

    // 5. Resolve collisions against ice fragments and rogue comets.
    let collided = false;
    const allObstacles = [...this.iceFragments, ...this.rogueComets];
    for (const obs of allObstacles) {
      const dx = ship.x - obs.x;
      const dy = ship.y - obs.y;
      const minDist = ship.collisionRadius + obs.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) {
        continue;
      }
      const dist = Math.sqrt(distSq);
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const overlap = minDist - dist;
      if (ship.resolveCollision(obs, nx, ny, overlap)) {
        collided = true;
      }
    }

    // 6. Compute slipstream & warning telemetry.
    const distToComet = Math.hypot(
      ship.x - this.leadComet.x,
      ship.y - this.leadComet.y
    );
    const windSample = this.applyWindCurrent(
      { angle: this.leadComet.angle, strength: 1.25, regionName: "Comet Aurora Stream" },
      ship.x,
      ship.y
    );

    const imminentShift =
      (progress >= 0.21 && progress < 0.24) ||
      (progress >= 0.53 && progress < 0.56);

    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (this.timeRemaining <= 15 && !levelCompleted) {
      warningLevel = "urgent";
      warningMessage = `COMET VANISHING SOON · ${this.timeRemaining.toFixed(1)}s LEFT`;
      warningKind = "comet_urgent";
    } else if (windSample.windShiftActive) {
      warningLevel = "shift";
      warningMessage = "COURSE SHIFT CROSSWIND — RE-TRIM SOLAR SAIL";
      warningKind = "comet_shift";
    } else if (imminentShift) {
      warningLevel = "shift";
      warningMessage = "COMET BANKING AHEAD — PREPARE SAIL ADJUSTMENT";
      warningKind = "comet_shift";
    } else if (windSample.inSlipstream) {
      warningLevel = "boost";
      warningMessage = "COMET SLIPSTREAM LOCKED · +SOLAR WIND SPEED";
      warningKind = "slipstream";
    }

    this.lastTelemetry = {
      active: true,
      timeLimit: this.timeLimit,
      timeRemaining: Number(this.timeRemaining.toFixed(1)),
      cometEscaped: this.cometEscaped,
      distToComet,
      cometDistanceKm: Math.round(distToComet * 3.8),
      inSlipstream: windSample.inSlipstream,
      windShiftActive: windSample.windShiftActive,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      timerExpired,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render colourful aurora regions, icy streaming particles, comet tail & slipstream aura,
   * moving ice fragments, and rogue mini-comets.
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

    ctx.save();

    // 1. Colourful icy nebula clouds along the chase path.
    for (const cloud of this.auroraClouds) {
      const cx = halfW + (cloud.x - camera.x);
      const cy = halfH + (cloud.y - camera.y);
      if (
        cx < -cloud.radius ||
        cx > viewport.width + cloud.radius ||
        cy < -cloud.radius ||
        cy > viewport.height + cloud.radius
      ) {
        continue;
      }
      const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, cloud.radius);
      grad.addColorStop(0, cloud.color);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, cloud.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Streaming icy dust particles.
    for (const p of this.icyParticles) {
      const px = p.nx * viewport.width;
      const py = p.ny * viewport.height;
      ctx.fillStyle = p.hue;
      ctx.globalAlpha = 0.52;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Lead Comet slipstream halo & dual glowing ion/dust tails.
    const lx = halfW + (this.leadComet.x - camera.x);
    const ly = halfH + (this.leadComet.y - camera.y);
    const tailDx = -Math.cos(this.leadComet.angle);
    const tailDy = -Math.sin(this.leadComet.angle);

    // Slipstream outer speed zone ring.
    ctx.strokeStyle = this.lastTelemetry.inSlipstream
      ? "rgba(34, 211, 238, 0.55)"
      : "rgba(56, 189, 248, 0.24)";
    ctx.lineWidth = this.lastTelemetry.inSlipstream ? 2.4 : 1.5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(lx, ly, this.leadComet.slipstreamRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sweeping Comet Tail.
    const tailLen = 230;
    const tailGrad = ctx.createLinearGradient(
      lx,
      ly,
      lx + tailDx * tailLen,
      ly + tailDy * tailLen
    );
    tailGrad.addColorStop(0, "rgba(224, 242, 254, 0.88)");
    tailGrad.addColorStop(0.35, "rgba(56, 189, 248, 0.45)");
    tailGrad.addColorStop(0.75, "rgba(232, 121, 249, 0.2)");
    tailGrad.addColorStop(1, "rgba(232, 121, 249, 0)");

    const perpX = -tailDy;
    const perpY = tailDx;
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(lx + perpX * 16, ly + perpY * 16);
    ctx.lineTo(lx + tailDx * tailLen + perpX * 56, ly + tailDy * tailLen + perpY * 56);
    ctx.lineTo(lx + tailDx * tailLen - perpX * 56, ly + tailDy * tailLen - perpY * 56);
    ctx.lineTo(lx - perpX * 16, ly - perpY * 16);
    ctx.closePath();
    ctx.fill();

    // Comet Coma & Nucleus.
    const comaPulse = reducedMotion ? 1 : 1 + Math.sin(this.time * 4) * 0.08;
    const comaGrad = ctx.createRadialGradient(lx, ly, 4, lx, ly, 42 * comaPulse);
    comaGrad.addColorStop(0, "#ffffff");
    comaGrad.addColorStop(0.4, "#67e8f9");
    comaGrad.addColorStop(1, "rgba(103, 232, 249, 0)");
    ctx.fillStyle = comaGrad;
    ctx.beginPath();
    ctx.arc(lx, ly, 42 * comaPulse, 0, Math.PI * 2);
    ctx.fill();

    // 4. Moving Rogue Mini-Comets.
    for (const rc of this.rogueComets) {
      const rx = halfW + (rc.x - camera.x);
      const ry = halfH + (rc.y - camera.y);
      if (
        rx < -140 ||
        rx > viewport.width + 140 ||
        ry < -140 ||
        ry > viewport.height + 140
      ) {
        continue;
      }

      ctx.strokeStyle = "rgba(244, 114, 182, 0.7)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - rc.dirX * 68, ry - rc.dirY * 68);
      ctx.stroke();

      ctx.fillStyle = "#fdf4ff";
      ctx.beginPath();
      ctx.arc(rx, ry, rc.radius * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Moving Ice Fragment Obstacles.
    for (const frag of this.iceFragments) {
      const fx = halfW + (frag.x - camera.x);
      const fy = halfH + (frag.y - camera.y);
      if (
        fx < -frag.radius - 20 ||
        fx > viewport.width + frag.radius + 20 ||
        fy < -frag.radius - 20 ||
        fy > viewport.height + frag.radius + 20
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(frag.rotation);
      ctx.fillStyle = "rgba(14, 116, 144, 0.85)";
      ctx.strokeStyle = "#a5f3fc";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const sides = 6;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const r = frag.radius * (i % 2 === 0 ? 1 : 0.74);
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Off-screen direction chevron toward Lead Comet when ship trails behind.
    const shipDist = Math.hypot(ship.x - this.leadComet.x, ship.y - this.leadComet.y);
    if (shipDist > 260) {
      const ang = Math.atan2(this.leadComet.y - ship.y, this.leadComet.x - ship.x);
      const sx = halfW + (ship.x - camera.x);
      const sy = halfH + (ship.y - camera.y);
      const markerX = sx + Math.cos(ang) * 58;
      const markerY = sy + Math.sin(ang) * 58;
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(markerX, markerY, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _samplePath(t) {
    const pts = this.path;
    if (pts.length < 2) {
      return { x: 0, y: 0, dirX: 1, dirY: 0 };
    }
    const segCount = pts.length - 1;
    const scaled = clamp(t, 0, 1) * segCount;
    const idx = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - idx;
    const a = pts[idx];
    const b = pts[idx + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return {
      x: lerp(a.x, b.x, localT),
      y: lerp(a.y, b.y, localT),
      dirX: dx / len,
      dirY: dy / len,
    };
  }
}
