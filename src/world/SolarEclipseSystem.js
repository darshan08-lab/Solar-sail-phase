import { clamp, lerp } from "../utils/math.js";

/**
 * Simulates Phase 22 "The Solar Eclipse":
 * - Dynamic host star + moving occulting planet casting rotating eclipse shadow cones
 * - 4 cyclic eclipse phases: Daylight, Penumbra, Totality (dark momentum phase), Sunlight Returning
 * - Changing solar wind strengths (drops near zero in Totality, surges back on Sunlight Returning)
 * - Dark-phase shadowed obstacles & dynamic ambient eclipse darkness overlay with starlight rim glow
 * - Countdown window to reach destination before the next eclipse lockout
 */
export class SolarEclipseSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Umbra Horizon";
    this.cycleDuration = 24;
    this.timeLimit = 72;
    this.timeRemaining = 72;
    this.eclipseExpired = false;

    this.star = { x: -240, y: -180, radius: 80 };
    this.occultPlanet = { x: -40, y: -155, radius: 68, orbitRadius: 210, angle: 0.1 };
    this.darkObstacles = [];
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      phase: "daylight",
      phaseLabel: "Full Sunlight",
      sunlightFactor: 1,
      sunlightPct: 100,
      windMultiplier: 1,
      timeRemaining: 72,
      eclipseExpired: false,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure The Solar Eclipse level, or disable cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    if (!config) {
      this.active = false;
      this.darkObstacles = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Umbra Horizon";
    this.cycleDuration = config.cycleDuration ?? 24;
    this.timeLimit = config.timeLimit ?? 72;
    this.timeRemaining = this.timeLimit;
    this.eclipseExpired = false;

    this.star = { x: -240, y: -180, radius: 80 };
    this.occultPlanet = { x: -40, y: -155, radius: 68, orbitRadius: 210, angle: 0.1 };

    // Shadow-cloaked obstacles along the eclipse corridor.
    this.darkObstacles = [
      { name: "Umbral Basalt A", x: -95, y: 15, baseVx: 10, baseVy: -14, radius: 19, phase: 0.2 },
      { name: "Eclipse Shard B", x: 35, y: -75, baseVx: -12, baseVy: 15, radius: 22, phase: 1.0 },
      { name: "Shadow Monolith C", x: 145, y: 95, baseVx: 14, baseVy: -16, radius: 23, phase: 1.9 },
      { name: "Occulted Boulder D", x: 245, y: -155, baseVx: -15, baseVy: 18, radius: 21, phase: 2.7 },
      { name: "Corona Slate E", x: 345, y: 15, baseVx: 13, baseVy: 19, radius: 24, phase: 0.7 },
      { name: "Nightfall Rock F", x: 445, y: -235, baseVx: -16, baseVy: -14, radius: 20, phase: 3.4 },
      { name: "Twilight Fragment G", x: 525, y: -85, baseVx: 15, baseVy: -19, radius: 22, phase: 4.1 },
      { name: "Penumbra Stone H", x: 615, y: -305, baseVx: -14, baseVy: 17, radius: 21, phase: 2.2 },
      { name: "Darkened Reef I", x: 695, y: -145, baseVx: 17, baseVy: 14, radius: 23, phase: 5.0 },
      { name: "Horizon Crater J", x: 790, y: -365, baseVx: -16, baseVy: -15, radius: 20, phase: 1.5 },
      { name: "Void Slate K", x: 870, y: -230, baseVx: 14, baseVy: -18, radius: 22, phase: 3.9 },
      { name: "Solstice Sentinel L", x: 955, y: -495, baseVx: -13, baseVy: 16, radius: 19, phase: 4.6 },
    ].map((o, idx) => ({
      ...o,
      originX: o.x,
      originY: o.y,
      vx: o.baseVx,
      vy: o.baseVy,
      rotation: idx * 0.6,
      spin: (idx % 2 === 0 ? 1 : -1) * (0.7 + (idx % 3) * 0.35),
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      timeRemaining: this.timeRemaining,
    };
  }

  /**
   * Compute eclipse phase, dynamic sunlight level, and solar wind multiplier from current clock.
   * Cycle breakdown (24s):
   * - 0..7s:   daylight (sunlight 1.0, strong wind)
   * - 7..11s:  penumbra (sunlight 1.0 -> 0.15, weakening wind)
   * - 11..18s: totality (dark phase, sunlight 0.08, minimal wind ~0.18)
   * - 18..24s: sunlight returning (sunlight 0.15 -> 1.0, angled wind surge)
   * @returns {object}
   */
  getPhaseState() {
    const cycleT = this.time % this.cycleDuration;
    const c = this.cycleDuration;
    const tDay = c * (7 / 24);
    const tPen = c * (11 / 24);
    const tTot = c * (18 / 24);

    let phase = "daylight";
    let phaseLabel = "Full Sunlight";
    let sunlightFactor = 1.0;
    let windMultiplier = 1.0;
    let windAngleShift = 0;

    if (cycleT < tDay) {
      phase = "daylight";
      phaseLabel = "Full Sunlight";
      sunlightFactor = 1.0;
      windMultiplier = 1.0;
      windAngleShift = 0;
    } else if (cycleT < tPen) {
      const k = clamp((cycleT - tDay) / Math.max(0.01, tPen - tDay), 0, 1);
      phase = "penumbra";
      phaseLabel = "Eclipse Penumbra";
      sunlightFactor = lerp(1.0, 0.15, k);
      windMultiplier = lerp(1.0, 0.28, k);
      windAngleShift = k * 0.18;
    } else if (cycleT < tTot) {
      phase = "totality";
      phaseLabel = "Total Eclipse (Dark)";
      sunlightFactor = 0.08;
      windMultiplier = 0.15;
      windAngleShift = 0.35;
    } else {
      const k = clamp((cycleT - tTot) / Math.max(0.01, c - tTot), 0, 1);
      phase = "returning";
      phaseLabel = "Sunlight Returning";
      sunlightFactor = lerp(0.15, 1.0, k);
      windMultiplier = lerp(0.35, 1.18, k);
      windAngleShift = lerp(0.42, -0.18, k);
    }

    return {
      phase,
      phaseLabel,
      sunlightFactor,
      windMultiplier,
      windAngleShift,
    };
  }

  /**
   * Modulate solar wind strength and direction according to current eclipse phase.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @returns {object}
   */
  applyEclipseWind(baseWind) {
    if (!this.active) {
      return baseWind;
    }

    const st = this.getPhaseState();
    return {
      ...baseWind,
      angle: -0.36 + st.windAngleShift,
      strength: clamp(1.42 * st.windMultiplier, 0.16, 1.68),
      regionName: `${this.sectorName} (${st.phaseLabel})`,
    };
  }

  /**
   * Advance occulting planet orbit, eclipse phase lighting, dark obstacles, and countdown window.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {boolean} [levelCompleted=false]
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   eclipseExpired: boolean,
   *   telemetry: object
   * }}
   */
  update(dt, ship, levelCompleted = false) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        eclipseExpired: false,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;
    if (!levelCompleted && this.timeRemaining > 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    }
    const eclipseExpired = !levelCompleted && this.timeRemaining <= 0;
    if (eclipseExpired) {
      this.eclipseExpired = true;
    }

    const phaseState = this.getPhaseState();

    // Orbit occulting planet across the starlight line during penumbra/totality phases.
    const cycleNorm = (this.time % this.cycleDuration) / this.cycleDuration;
    const transitOffset = Math.sin(cycleNorm * Math.PI * 2 - Math.PI * 0.45) * 145;
    this.occultPlanet.x = this.star.x + 190;
    this.occultPlanet.y = this.star.y + 18 + transitOffset;

    // During totality / deep eclipse, weak solar flux softens capacitor energy reserve slightly.
    if (phaseState.phase === "totality" && ship.energy > 12) {
      ship.energy = Math.max(10, ship.energy - 4.8 * dt);
    }

    // Advance dark-phase obstacles.
    for (const o of this.darkObstacles) {
      const wave = Math.sin(this.time * 0.8 + o.phase);
      const deriv = Math.cos(this.time * 0.8 + o.phase) * 0.8;
      o.x = o.originX + o.baseVx * wave * 3.8;
      o.y = o.originY + o.baseVy * wave * 3.8;
      o.vx = o.baseVx * deriv * 3.8;
      o.vy = o.baseVy * deriv * 3.8;
      o.rotation += o.spin * dt;
    }

    // Obstacle & occulting planet collisions.
    let collided = false;
    const planetBody = {
      x: this.occultPlanet.x,
      y: this.occultPlanet.y,
      vx: 0,
      vy: 0,
      radius: this.occultPlanet.radius,
    };
    for (const obs of [...this.darkObstacles, planetBody]) {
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

    // Warning telemetry.
    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (this.timeRemaining <= 14 && !levelCompleted) {
      warningLevel = "urgent";
      warningMessage = `NEXT ECLIPSE LOCKOUT IN ${this.timeRemaining.toFixed(1)}s — REACH RELAY`;
      warningKind = "eclipse_dark";
    } else if (phaseState.phase === "totality") {
      warningLevel = "dark";
      warningMessage = "TOTAL ECLIPSE — SOLAR WIND WEAK, COAST ON MOMENTUM";
      warningKind = "eclipse_dark";
    } else if (phaseState.phase === "penumbra") {
      warningLevel = "caution";
      warningMessage = "ECLIPSE PENUMBRA — BUILD SPEED BEFORE DARKNESS";
      warningKind = "eclipse_dark";
    } else if (phaseState.phase === "returning") {
      warningLevel = "boost";
      warningMessage = "SUNLIGHT RETURNING — RE-TRIM SAIL TO ACCELERATE";
      warningKind = "eclipse_sun";
    }

    this.lastTelemetry = {
      active: true,
      phase: phaseState.phase,
      phaseLabel: phaseState.phaseLabel,
      sunlightFactor: Number(phaseState.sunlightFactor.toFixed(2)),
      sunlightPct: Math.round(phaseState.sunlightFactor * 100),
      windMultiplier: Number(phaseState.windMultiplier.toFixed(2)),
      timeRemaining: Number(this.timeRemaining.toFixed(1)),
      eclipseExpired: this.eclipseExpired,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      eclipseExpired,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render host star diamond-ring corona, occulting planet, shadowed obstacles,
   * and dynamic ambient darkness lighting across eclipse phases.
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
    const sunlight = this.lastTelemetry.sunlightFactor;

    ctx.save();

    // 1. Dynamic ambient eclipse darkness overlay (deepens smoothly in penumbra/totality).
    const darknessAlpha = clamp((1 - sunlight) * 0.62, 0, 0.58);
    if (darknessAlpha > 0.02) {
      ctx.fillStyle = `rgba(2, 4, 14, ${darknessAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, viewport.width, viewport.height);
    }

    // 2. Host Star & Eclipse Corona Glow.
    const starX = halfW + (this.star.x - camera.x);
    const starY = halfH + (this.star.y - camera.y);
    if (
      starX > -260 &&
      starX < viewport.width + 260 &&
      starY > -260 &&
      starY < viewport.height + 260
    ) {
      const coronaGrad = ctx.createRadialGradient(
        starX,
        starY,
        this.star.radius * 0.4,
        starX,
        starY,
        this.star.radius * 2.6
      );
      coronaGrad.addColorStop(0, "#fffbeb");
      coronaGrad.addColorStop(0.42, "rgba(251, 191, 36, 0.65)");
      coronaGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = coronaGrad;
      ctx.beginPath();
      ctx.arc(starX, starY, this.star.radius * 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.arc(starX, starY, this.star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Occulting Planet (Umbra) with luminous solar rim-light.
    const pX = halfW + (this.occultPlanet.x - camera.x);
    const pY = halfH + (this.occultPlanet.y - camera.y);
    if (
      pX > -140 &&
      pX < viewport.width + 140 &&
      pY > -140 &&
      pY < viewport.height + 140
    ) {
      ctx.fillStyle = "#070b18";
      ctx.beginPath();
      ctx.arc(pX, pY, this.occultPlanet.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = sunlight < 0.35 ? "rgba(253, 224, 71, 0.86)" : "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = sunlight < 0.35 ? 3.2 : 1.6;
      ctx.beginPath();
      ctx.arc(pX, pY, this.occultPlanet.radius + 1, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Shadowed Obstacles (dimmer in darkness, highlighted rim when ship/sunlight illuminates).
    const rimAlpha = clamp(0.28 + sunlight * 0.7, 0.28, 0.95);
    for (const o of this.darkObstacles) {
      const ox = halfW + (o.x - camera.x);
      const oy = halfH + (o.y - camera.y);
      if (
        ox < -o.radius - 20 ||
        ox > viewport.width + o.radius + 20 ||
        oy < -o.radius - 20 ||
        oy > viewport.height + o.radius + 20
      ) {
        continue;
      }
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(reducedMotion ? 0 : o.rotation);
      ctx.fillStyle = sunlight < 0.35 ? "#1e293b" : "#475569";
      ctx.strokeStyle = `rgba(253, 224, 71, ${rimAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const sides = 6;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const rad = o.radius * (i % 2 === 0 ? 1 : 0.76);
        const vx = Math.cos(a) * rad;
        const vy = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Ship forward sensor/navigation cone during low sunlight phases.
    if (sunlight < 0.55) {
      const sx = halfW + (ship.x - camera.x);
      const sy = halfH + (ship.y - camera.y);
      const beamLen = 190;
      const beamGrad = ctx.createRadialGradient(sx, sy, 6, sx, sy, beamLen);
      beamGrad.addColorStop(0, "rgba(186, 230, 253, 0.22)");
      beamGrad.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.arc(sx, sy, beamLen, ship.rotation - 0.38, ship.rotation + 0.38);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}
