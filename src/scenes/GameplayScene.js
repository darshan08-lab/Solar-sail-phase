import { clamp, createSeededRng, lerp, wrap } from "../utils/math.js";
import { SpaceScene } from "./SpaceScene.js";

export const OBJECTIVES = [
  { title: "Catch the Solar Wind", targetKm: 1000 },
  { title: "Ride the Photon Gust", targetKm: 3500 },
  { title: "Cross the Inner Belt", targetKm: 8000 },
  { title: "Deep Space Cruise", targetKm: 15000 },
];

/**
 * Interactive Phase 2 gameplay scene combining the space backdrop with a live Solar Sail craft.
 */
export class GameplayScene {
  constructor() {
    this.backdrop = new SpaceScene();
    this.context = null;
    this.time = 0;

    this.sailAngle = 12;
    this.shipSpeed = 14.5;
    this.solarWindStrength = 1.05;
    this.energy = 82;
    this.distanceTravelled = 0;
    this.objectiveIndex = 0;

    this._hudEmitTimer = 0;
    this._touchSteer = 0;
    this._touchBoost = false;
    this._isBoosting = false;
    this._reducedMotion = false;

    this._windParticles = this._createWindParticles(56);
  }

  /**
   * Initialize scene with shared engine services.
   * @param {object} context
   */
  init(context) {
    this.context = context;
    this.backdrop.init(context);
  }

  /**
   * Enter gameplay scene, optionally restoring a saved run snapshot.
   * @param {object} [data]
   */
  enter(data) {
    if (data?.snapshot) {
      this.loadSnapshot(data.snapshot);
    } else if (data?.reset) {
      this.resetRun();
    } else {
      this._emitHudState();
    }
  }

  /**
   * Apply updated graphics/motion preferences.
   * @param {object} settings
   */
  applySettings(settings = {}) {
    this.backdrop.applySettings(settings);
    if (typeof settings.reducedMotion === "boolean") {
      this._reducedMotion = settings.reducedMotion;
    }
  }

  /**
   * Reset all flight metrics for a fresh run.
   */
  resetRun() {
    this.sailAngle = 10;
    this.shipSpeed = 14.0;
    this.solarWindStrength = 1.05;
    this.energy = 85;
    this.distanceTravelled = 0;
    this.objectiveIndex = 0;
    this._touchSteer = 0;
    this._touchBoost = false;
    this._isBoosting = false;
    this._emitHudState();
  }

  /**
   * Load flight state from a persisted snapshot.
   * @param {object} snapshot
   */
  loadSnapshot(snapshot) {
    this.sailAngle = clamp(Number(snapshot.sailAngle ?? 10), -75, 75);
    this.shipSpeed = clamp(Number(snapshot.shipSpeed ?? 14), 4, 120);
    this.solarWindStrength = clamp(Number(snapshot.solarWindStrength ?? 1.05), 0.5, 2.0);
    this.energy = clamp(Number(snapshot.energy ?? 85), 0, 100);
    this.distanceTravelled = Math.max(0, Number(snapshot.distanceTravelled ?? 0));
    this.objectiveIndex = clamp(
      Math.floor(Number(snapshot.objectiveIndex ?? 0)),
      0,
      OBJECTIVES.length - 1
    );
    this._emitHudState();
  }

  /**
   * Capture serializable flight state for Continue persistence.
   * @returns {object}
   */
  getSaveSnapshot() {
    return {
      sailAngle: Number(this.sailAngle.toFixed(2)),
      shipSpeed: Number(this.shipSpeed.toFixed(2)),
      solarWindStrength: Number(this.solarWindStrength.toFixed(3)),
      energy: Number(this.energy.toFixed(2)),
      distanceTravelled: Number(this.distanceTravelled.toFixed(1)),
      objectiveIndex: this.objectiveIndex,
    };
  }

  /**
   * Set virtual steering input (-1 left, 0 neutral, +1 right) for touch controls.
   * @param {number} direction
   */
  setTouchSteer(direction) {
    this._touchSteer = clamp(direction, -1, 1);
  }

  /**
   * Set virtual boost button state for touch controls.
   * @param {boolean} active
   */
  setTouchBoost(active) {
    this._touchBoost = Boolean(active);
  }

  /**
   * Adjust sail angle directly by delta degrees (useful for step controls or tests).
   * @param {number} deltaDegrees
   */
  adjustSailAngle(deltaDegrees) {
    this.sailAngle = clamp(this.sailAngle + deltaDegrees, -75, 75);
    this._emitHudState();
  }

  /**
   * Forward viewport resize events to background layers.
   * @param {object} viewport
   */
  resize(viewport) {
    this.backdrop.resize(viewport);
  }

  /**
   * Advance sail physics, solar wind particles, and mission objectives.
   * @param {number} dt
   * @param {object} frameContext
   */
  update(dt, frameContext) {
    this.time += dt;
    this.backdrop.update(dt, frameContext);

    const input = frameContext?.input;
    const steerInput = this._readSteerInput(input);
    const boostRequested = this._readBoostInput(input);

    // Adjust sail angle smoothly with keyboard or touch input.
    if (steerInput !== 0) {
      this.sailAngle = clamp(this.sailAngle + steerInput * 68 * dt, -75, 75);
    }

    // Dynamic solar wind flux from host star gusts.
    this.solarWindStrength =
      1.05 +
      0.26 * Math.sin(this.time * 0.42) +
      0.11 * Math.cos(this.time * 1.15);

    const sailRad = (this.sailAngle * Math.PI) / 180;
    const solarCapture = Math.max(0.15, Math.cos(sailRad));

    // Capacitor boost consumes energy and adds surge thrust.
    this._isBoosting = boostRequested && this.energy > 2;
    if (this._isBoosting) {
      this.energy = clamp(this.energy - 24 * dt, 0, 100);
    } else {
      const rechargeRate = 3.2 + solarCapture * 5.8;
      this.energy = clamp(this.energy + rechargeRate * dt, 0, 100);
    }

    // Target cruise speed responds to solar wind strength, sail efficiency, and boost.
    const boostBonus = this._isBoosting ? 24 : 0;
    const targetSpeed =
      8 + this.solarWindStrength * solarCapture * 28 + boostBonus;
    this.shipSpeed = lerp(this.shipSpeed, targetSpeed, Math.min(1, dt * 1.6));

    // Advance travelled distance (scaled cleanly for readable progression).
    this.distanceTravelled += this.shipSpeed * dt * 8.5;

    // Advance objective milestones when thresholds are reached.
    const currentObj = OBJECTIVES[this.objectiveIndex];
    if (
      currentObj &&
      this.distanceTravelled >= currentObj.targetKm &&
      this.objectiveIndex < OBJECTIVES.length - 1
    ) {
      this.objectiveIndex += 1;
      this.context?.events?.emit("objective:completed", {
        completedIndex: this.objectiveIndex - 1,
        nextObjective: OBJECTIVES[this.objectiveIndex],
      });
    }

    // Stream solar wind particle streaks diagonally from host star (upper-right).
    const windDrift = 0.18 + this.solarWindStrength * 0.14 + (this._isBoosting ? 0.16 : 0);
    for (const p of this._windParticles) {
      p.nx = wrap(p.nx - windDrift * p.speed * dt, 1);
      p.ny = wrap(p.ny + windDrift * 0.42 * p.speed * dt, 1);
    }

    this._hudEmitTimer += dt;
    if (this._hudEmitTimer >= 0.05) {
      this._hudEmitTimer = 0;
      this._emitHudState();
    }
  }

  /**
   * Render backdrop, solar wind photon streams, and the Solar Sail vessel.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, viewport) {
    this.backdrop.render(ctx, viewport);
    this._renderSolarWind(ctx, viewport);
    this._renderSolarSailShip(ctx, viewport);
  }

  /**
   * Clean up temporary touch controls when leaving the scene.
   */
  exit() {
    this._touchSteer = 0;
    this._touchBoost = false;
    this._isBoosting = false;
  }

  _readSteerInput(input) {
    let dir = this._touchSteer;
    if (input) {
      if (input.isKeyDown("KeyA") || input.isKeyDown("ArrowLeft")) {
        dir -= 1;
      }
      if (input.isKeyDown("KeyD") || input.isKeyDown("ArrowRight")) {
        dir += 1;
      }
    }
    return clamp(dir, -1, 1);
  }

  _readBoostInput(input) {
    if (this._touchBoost) {
      return true;
    }
    if (!input) {
      return false;
    }
    return (
      input.isKeyDown("Space") ||
      input.isKeyDown("KeyW") ||
      input.isKeyDown("ArrowUp")
    );
  }

  _emitHudState() {
    const obj = OBJECTIVES[this.objectiveIndex] ?? OBJECTIVES[OBJECTIVES.length - 1];
    const prevTarget =
      this.objectiveIndex > 0 ? OBJECTIVES[this.objectiveIndex - 1].targetKm : 0;
    const span = Math.max(1, obj.targetKm - prevTarget);
    const progress = clamp((this.distanceTravelled - prevTarget) / span, 0, 1);

    this.context?.events?.emit("hud:update", {
      shipSpeed: this.shipSpeed,
      sailAngle: this.sailAngle,
      solarWindStrength: this.solarWindStrength,
      solarWindPct: Math.round((this.solarWindStrength / 1.42) * 100),
      energy: this.energy,
      distanceTravelled: this.distanceTravelled,
      objectiveTitle: obj.title,
      objectiveTargetKm: obj.targetKm,
      objectiveProgress: progress,
      isBoosting: this._isBoosting,
    });
  }

  _renderSolarWind(ctx, viewport) {
    const { width, height } = viewport;
    ctx.save();
    for (const p of this._windParticles) {
      const x = p.nx * width;
      const y = p.ny * height;
      const len = p.length * (0.7 + this.solarWindStrength * 0.45);
      ctx.globalAlpha = p.alpha * (this._isBoosting ? 1.35 : 1);
      ctx.strokeStyle = "#ffd98e";
      ctx.lineWidth = p.width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y - len * 0.42);
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderSolarSailShip(ctx, viewport) {
    const { width, height } = viewport;
    const minDim = Math.min(width, height);
    const shipScale = clamp(minDim / 720, 0.72, 1.28);
    const bob = this._reducedMotion ? 0 : Math.sin(this.time * 1.8) * 5;
    const shipX = width * 0.5;
    const shipY = height * 0.56 + bob;

    const sailRad = (this.sailAngle * Math.PI) / 180;
    const exposure = Math.max(0.2, Math.cos(sailRad));

    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.scale(shipScale, shipScale);
    ctx.rotate(sailRad * 0.45);

    // Subtle boost plasma trail when capacitor boost is active.
    if (this._isBoosting) {
      const plume = ctx.createRadialGradient(-28, 0, 2, -46, 0, 38);
      plume.addColorStop(0, "rgba(130, 224, 255, 0.92)");
      plume.addColorStop(0.5, "rgba(86, 174, 255, 0.35)");
      plume.addColorStop(1, "rgba(86, 174, 255, 0)");
      ctx.fillStyle = plume;
      ctx.beginPath();
      ctx.arc(-34, 0, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parabolic solar sail membrane catching golden photon light.
    ctx.save();
    ctx.rotate(sailRad * 0.55);

    const sailGlow = ctx.createLinearGradient(-12, -56, 28, 56);
    sailGlow.addColorStop(0, `rgba(255, 232, 168, ${0.45 + exposure * 0.45})`);
    sailGlow.addColorStop(0.5, `rgba(255, 194, 92, ${0.35 + exposure * 0.42})`);
    sailGlow.addColorStop(1, "rgba(255, 142, 68, 0.3)");

    ctx.fillStyle = sailGlow;
    ctx.strokeStyle = "rgba(255, 240, 198, 0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, -56);
    ctx.quadraticCurveTo(-24, 0, 10, 56);
    ctx.quadraticCurveTo(22, 0, 10, -56);
    ctx.fill();
    ctx.stroke();

    // Structural sail spars.
    ctx.strokeStyle = "rgba(196, 222, 255, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(10, -56);
    ctx.moveTo(-4, 0);
    ctx.lineTo(10, 56);
    ctx.stroke();
    ctx.restore();

    // Sleek central hull & cockpit beacon.
    ctx.fillStyle = "#d9e8ff";
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-18, -8);
    ctx.lineTo(-24, 0);
    ctx.lineTo(-18, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#5ad2ff";
    ctx.beginPath();
    ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _createWindParticles(count) {
    const rng = createSeededRng(7711);
    const particles = [];
    for (let i = 0; i < count; i += 1) {
      particles.push({
        nx: rng(),
        ny: rng(),
        speed: lerp(0.65, 1.55, rng()),
        length: lerp(14, 34, rng()),
        width: lerp(0.8, 1.6, rng()),
        alpha: lerp(0.08, 0.28, rng()),
      });
    }
    return particles;
  }
}
