import { clamp, lerp, wrap } from "../utils/math.js";
import { Spaceship } from "../entities/Spaceship.js";
import { AsteroidField } from "../world/AsteroidField.js";
import { SpaceScene } from "./SpaceScene.js";

export const OBJECTIVES = [
  { title: "Catch the Solar Wind", targetKm: 1000 },
  { title: "Ride the Photon Gust", targetKm: 3500 },
  { title: "Cross the Inner Belt", targetKm: 8000 },
  { title: "Deep Space Cruise", targetKm: 15000 },
];

/**
 * Interactive Phase 3 gameplay scene with controllable Solar Sail craft,
 * desktop/mobile inputs, camera follow, solar wind streams, and asteroid collisions.
 */
export class GameplayScene {
  constructor() {
    this.backdrop = new SpaceScene();
    this.ship = new Spaceship();
    this.asteroids = new AsteroidField();

    this.context = null;
    this.time = 0;
    this.viewport = { width: 1280, height: 720 };

    this.camera = { x: 0, y: 0, shake: 0 };
    this.solarWind = {
      strength: 1.05,
      angle: 2.75, // Streaming from upper-right host star toward lower-left
      directionX: Math.cos(2.75),
      directionY: Math.sin(2.75),
    };

    this.distanceTravelled = 0;
    this.objectiveIndex = 0;
    this.collisionCount = 0;

    this._hudEmitTimer = 0;
    this._touchTurn = 0;
    this._touchBoost = false;
    this._touchBrake = false;
    this._reducedMotion = false;

    this._windParticles = this._createWindParticles(56);
  }

  // Expose live ship properties cleanly for HUD/test compatibility.
  get sailAngle() {
    return this.ship.sailAngle;
  }

  set sailAngle(val) {
    this.ship.setSailAngle(val);
  }

  get energy() {
    return this.ship.energy;
  }

  set energy(val) {
    this.ship.energy = clamp(val, 0, 100);
  }

  get shipSpeed() {
    return this.ship.getSpeed();
  }

  get solarWindStrength() {
    return this.solarWind.strength;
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
   * Reset spacecraft, asteroids, camera, and mission progress for a new flight.
   */
  resetRun() {
    this.ship.reset();
    this.asteroids.reset(this.ship.x, this.ship.y);
    this.camera = { x: this.ship.x, y: this.ship.y, shake: 0 };
    this.solarWind.strength = 1.05;
    this.distanceTravelled = 0;
    this.objectiveIndex = 0;
    this.collisionCount = 0;
    this._touchTurn = 0;
    this._touchBoost = false;
    this._touchBrake = false;
    this._emitHudState();
  }

  /**
   * Restore spacecraft and mission progress from a persisted snapshot.
   * @param {object} snapshot
   */
  loadSnapshot(snapshot) {
    this.ship.x = Number(snapshot.x ?? 0);
    this.ship.y = Number(snapshot.y ?? 0);
    this.ship.vx = Number(snapshot.vx ?? 18);
    this.ship.vy = Number(snapshot.vy ?? -6);
    this.ship.rotation = Number(snapshot.rotation ?? -0.35);
    this.ship.setSailAngle(Number(snapshot.sailAngle ?? 12));
    this.ship.visualSailAngle = this.ship.sailAngle;
    this.ship.energy = clamp(Number(snapshot.energy ?? 85), 0, 100);

    this.solarWind.strength = clamp(
      Number(snapshot.solarWindStrength ?? 1.05),
      0.5,
      2.0
    );
    this.distanceTravelled = Math.max(0, Number(snapshot.distanceTravelled ?? 0));
    this.objectiveIndex = clamp(
      Math.floor(Number(snapshot.objectiveIndex ?? 0)),
      0,
      OBJECTIVES.length - 1
    );
    this.collisionCount = Math.max(0, Number(snapshot.collisionCount ?? 0));

    this.camera = { x: this.ship.x, y: this.ship.y, shake: 0 };
    this.asteroids.reset(this.ship.x, this.ship.y);
    this._emitHudState();
  }

  /**
   * Capture serializable flight state for Continue persistence.
   * @returns {object}
   */
  getSaveSnapshot() {
    return {
      x: Number(this.ship.x.toFixed(1)),
      y: Number(this.ship.y.toFixed(1)),
      vx: Number(this.ship.vx.toFixed(2)),
      vy: Number(this.ship.vy.toFixed(2)),
      rotation: Number(this.ship.rotation.toFixed(4)),
      sailAngle: Number(this.ship.sailAngle.toFixed(2)),
      shipSpeed: Number(this.ship.getSpeed().toFixed(2)),
      solarWindStrength: Number(this.solarWind.strength.toFixed(3)),
      energy: Number(this.ship.energy.toFixed(2)),
      distanceTravelled: Number(this.distanceTravelled.toFixed(1)),
      objectiveIndex: this.objectiveIndex,
      collisionCount: this.collisionCount,
    };
  }

  /**
   * Set virtual ship turn direction (-1 left, 0 neutral, +1 right) for touch buttons.
   * @param {number} direction
   */
  setTouchSteer(direction) {
    this._touchTurn = clamp(direction, -1, 1);
  }

  /**
   * Set virtual boost button state for touch controls.
   * @param {boolean} active
   */
  setTouchBoost(active) {
    this._touchBoost = Boolean(active);
  }

  /**
   * Set virtual retro-brake button state for touch controls.
   * @param {boolean} active
   */
  setTouchBrake(active) {
    this._touchBrake = Boolean(active);
  }

  /**
   * Adjust sail angle directly by delta degrees.
   * @param {number} deltaDegrees
   */
  adjustSailAngle(deltaDegrees) {
    this.ship.adjustSailAngle(deltaDegrees);
    this._emitHudState();
  }

  /**
   * Forward viewport resize events to background layers.
   * @param {object} viewport
   */
  resize(viewport) {
    this.viewport = viewport;
    this.backdrop.resize(viewport);
  }

  /**
   * Advance spacecraft controls, physics, asteroid collisions, camera, and objectives.
   * @param {number} dt
   * @param {object} frameContext
   */
  update(dt, frameContext) {
    this.time += dt;
    const input = frameContext?.input ?? null;

    // Dynamic solar wind flux from host star.
    this.solarWind.strength =
      1.05 +
      0.24 * Math.sin(this.time * 0.42) +
      0.1 * Math.cos(this.time * 1.15);

    const controls = this._processInputs(input);
    const prevX = this.ship.x;
    const prevY = this.ship.y;

    this.ship.update(controls, dt, this.solarWind, this._reducedMotion);

    // Obstacle drift & circle collision detection.
    this.asteroids.update(dt, this.ship.x, this.ship.y);
    const impacts = this.asteroids.checkCollisions(this.ship);
    for (const impact of impacts) {
      if (impact.triggeredImpact) {
        this.collisionCount += 1;
        this.camera.shake = this._reducedMotion ? 0 : 7;
        this.context?.events?.emit("ship:collision", {
          collisionCount: this.collisionCount,
          obstacle: impact.obstacle,
        });
      }
    }

    // Distance travelled derived from world movement magnitude.
    const movedDist = Math.hypot(this.ship.x - prevX, this.ship.y - prevY);
    this.distanceTravelled += movedDist * 3.8;

    // Smooth camera follow with slight velocity look-ahead.
    const lookAheadX = this.ship.vx * 0.35;
    const lookAheadY = this.ship.vy * 0.35;
    const camSmoothing = Math.min(1, dt * 6);
    this.camera.x = lerp(this.camera.x, this.ship.x + lookAheadX, camSmoothing);
    this.camera.y = lerp(this.camera.y, this.ship.y + lookAheadY, camSmoothing);
    this.camera.shake = Math.max(0, this.camera.shake - dt * 18);

    // Advance background parallax proportionally to ship velocity.
    this.backdrop.update(dt, {
      input,
      cameraDelta: {
        dx: this.ship.vx * dt * 0.00045,
        dy: this.ship.vy * dt * 0.00045,
      },
    });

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

    // Stream solar wind photon particles along solar wind direction.
    const windSpeed =
      0.16 + this.solarWind.strength * 0.14 + (this.ship.isBoosting ? 0.12 : 0);
    for (const p of this._windParticles) {
      p.nx = wrap(
        p.nx + this.solarWind.directionX * windSpeed * p.speed * dt,
        1
      );
      p.ny = wrap(
        p.ny + this.solarWind.directionY * windSpeed * p.speed * dt,
        1
      );
    }

    this._hudEmitTimer += dt;
    if (this._hudEmitTimer >= 0.05) {
      this._hudEmitTimer = 0;
      this._emitHudState();
    }
  }

  /**
   * Render backdrop, solar wind photon streams, asteroids, and the Solar Sail spacecraft.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, viewport) {
    this.viewport = viewport;

    const shakeX =
      this.camera.shake > 0 ? (Math.random() - 0.5) * this.camera.shake : 0;
    const shakeY =
      this.camera.shake > 0 ? (Math.random() - 0.5) * this.camera.shake : 0;
    const renderCam = {
      x: this.camera.x + shakeX,
      y: this.camera.y + shakeY,
    };

    this.backdrop.render(ctx, viewport);
    this._renderSolarWind(ctx, viewport);
    this.asteroids.render(ctx, renderCam, viewport);
    this.ship.render(ctx, renderCam, viewport, this.solarWind, this._reducedMotion);
  }

  /**
   * Clean up temporary touch controls when leaving the scene.
   */
  exit() {
    this._touchTurn = 0;
    this._touchBoost = false;
    this._touchBrake = false;
    this.ship.isDraggingSail = false;
  }

  /**
   * Read desktop (WASD/Arrows/Q-E/Mouse/Wheel) and mobile (Touch buttons + Drag) inputs.
   * @param {import("../engine/InputManager.js").InputManager | null} input
   */
  _processInputs(input) {
    let turn = this._touchTurn;
    let sailDelta = 0;
    let boost = this._touchBoost;
    let brake = this._touchBrake;

    if (input) {
      if (input.isKeyDown("KeyA") || input.isKeyDown("ArrowLeft")) {
        turn -= 1;
      }
      if (input.isKeyDown("KeyD") || input.isKeyDown("ArrowRight")) {
        turn += 1;
      }
      if (
        input.isKeyDown("KeyW") ||
        input.isKeyDown("ArrowUp") ||
        input.isKeyDown("Space")
      ) {
        boost = true;
      }
      if (input.isKeyDown("KeyS") || input.isKeyDown("ArrowDown")) {
        brake = true;
      }
      if (input.isKeyDown("KeyQ")) {
        sailDelta -= 1;
      }
      if (input.isKeyDown("KeyE")) {
        sailDelta += 1;
      }

      // Mouse wheel fine sail trim.
      if (input.wheelDelta) {
        this.ship.adjustSailAngle(clamp(input.wheelDelta * 0.04, -12, 12));
      }

      const pointer = input.pointer;
      if (pointer) {
        this.ship.isDraggingSail = Boolean(pointer.isDown);

        // Drag-based sail rotation (mobile touch drag or desktop click-and-drag).
        if (pointer.isDown && (pointer.dragDeltaX || pointer.dragDeltaY)) {
          const dragDegrees = pointer.dragDeltaX * 0.45 - pointer.dragDeltaY * 0.15;
          this.ship.adjustSailAngle(dragDegrees);
        } else if (
          pointer.pointerType === "mouse" &&
          pointer.movedThisFrame &&
          pointer.active &&
          !pointer.isDown
        ) {
          // Desktop mouse hover aims sail smoothly toward cursor relative to ship position.
          const shipScreenX =
            this.viewport.width * 0.5 + (this.ship.x - this.camera.x);
          const shipScreenY =
            this.viewport.height * 0.5 + (this.ship.y - this.camera.y);
          const aimAngle = Math.atan2(
            pointer.y - shipScreenY,
            pointer.x - shipScreenX
          );
          this.ship.aimSailTowardAngle(aimAngle);
        }
      }
    } else {
      this.ship.isDraggingSail = false;
    }

    return {
      turn: clamp(turn, -1, 1),
      sailDelta: clamp(sailDelta, -1, 1),
      boost,
      brake,
    };
  }

  _emitHudState() {
    const obj = OBJECTIVES[this.objectiveIndex] ?? OBJECTIVES[OBJECTIVES.length - 1];
    const prevTarget =
      this.objectiveIndex > 0 ? OBJECTIVES[this.objectiveIndex - 1].targetKm : 0;
    const span = Math.max(1, obj.targetKm - prevTarget);
    const progress = clamp((this.distanceTravelled - prevTarget) / span, 0, 1);

    this.context?.events?.emit("hud:update", {
      shipSpeed: this.ship.getSpeed(),
      sailAngle: this.ship.sailAngle,
      shipHeadingDeg: Math.round((this.ship.rotation * 180) / Math.PI),
      solarWindStrength: this.solarWind.strength,
      solarWindPct: Math.round((this.solarWind.strength / 1.42) * 100),
      energy: this.ship.energy,
      distanceTravelled: this.distanceTravelled,
      objectiveTitle: obj.title,
      objectiveTargetKm: obj.targetKm,
      objectiveProgress: progress,
      isBoosting: this.ship.isBoosting,
      collisionCount: this.collisionCount,
    });
  }

  _renderSolarWind(ctx, viewport) {
    const { width, height } = viewport;
    const dx = this.solarWind.directionX;
    const dy = this.solarWind.directionY;

    ctx.save();
    for (const p of this._windParticles) {
      const x = p.nx * width;
      const y = p.ny * height;
      const len = p.length * (0.7 + this.solarWind.strength * 0.45);
      ctx.globalAlpha = p.alpha * (this.ship.isBoosting ? 1.3 : 1);
      ctx.strokeStyle = "#ffd98e";
      ctx.lineWidth = p.width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dx * len, y - dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  _createWindParticles(count) {
    const particles = [];
    for (let i = 0; i < count; i += 1) {
      particles.push({
        nx: ((i * 73) % 100) / 100,
        ny: ((i * 37) % 100) / 100,
        speed: 0.7 + (i % 5) * 0.18,
        length: 16 + (i % 4) * 5,
        width: 0.9 + (i % 3) * 0.3,
        alpha: 0.1 + (i % 4) * 0.045,
      });
    }
    return particles;
  }
}
