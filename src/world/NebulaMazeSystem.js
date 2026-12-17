import { clamp } from "../utils/math.js";

/**
 * Simulates Phase 22 "The Nebula Labyrinth":
 * - Chromatic ionized nebula corridors with glowing gas clouds & drifting mist particles
 * - 3 sequential Plasma Corridor Checkpoints guiding navigation through serpentine S-bends
 * - Ionized static gas walls (energy drain + hull/sail burn) flanking narrow passages
 * - Drifting nebula spore-rock obstacles & corridor-channeled solar wind currents
 */
export class NebulaMazeSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Chroma Labyrinth";
    this.checkpoints = [];
    this.nextCheckpointIndex = 0;
    this.hazardClouds = [];
    this.sporeRocks = [];
    this.mistParticles = [];
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      checkpointsCleared: 0,
      checkpointsTotal: 0,
      inIonCloud: false,
      activeCloudName: null,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure the Nebula Labyrinth encounter, or disable it cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.nextCheckpointIndex = 0;
    if (!config) {
      this.active = false;
      this.checkpoints = [];
      this.hazardClouds = [];
      this.sporeRocks = [];
      this.mistParticles = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Chroma Labyrinth";

    // Serpentine plasma corridor checkpoints leading to Labyrinth Exit Relay.
    this.checkpoints = [
      { id: "neb-cp-1", label: "Alpha Ion Gate", x: -30, y: -70, radius: 64, cleared: false },
      { id: "neb-cp-2", label: "Beta Bend Gate", x: 380, y: 110, radius: 66, cleared: false },
      { id: "neb-cp-3", label: "Gamma Spire Gate", x: 740, y: -180, radius: 68, cleared: false },
    ];

    // Conductive ionized gas wall clouds framing the labyrinth S-bends.
    this.hazardClouds = [
      { name: "Violet Ion Wall North", x: -80, y: -265, radius: 135, energyDrain: 18, hullDps: 4.5, sailDps: 5.5 },
      { name: "Magenta Static Bank", x: 165, y: 210, radius: 140, energyDrain: 18, hullDps: 4.8, sailDps: 5.8 },
      { name: "Cyan Arc Barrier", x: 240, y: -195, radius: 125, energyDrain: 17, hullDps: 4.4, sailDps: 5.2 },
      { name: "Crimson Plasma Eddy", x: 565, y: 185, radius: 138, energyDrain: 19, hullDps: 5.0, sailDps: 6.0 },
      { name: "Emerald Discharge Reef", x: 560, y: -345, radius: 132, energyDrain: 18, hullDps: 4.6, sailDps: 5.4 },
      { name: "Outer Corona Wall", x: 890, y: -20, radius: 130, energyDrain: 18, hullDps: 4.5, sailDps: 5.5 },
    ];

    // Moving nebula spore-rocks patrolling corridor turns.
    this.sporeRocks = [
      { name: "Nebula Spore Alpha", x: 95, y: -15, baseVx: 12, baseVy: -17, radius: 18, phase: 0.3 },
      { name: "Ion Cyst Rock", x: 255, y: 45, baseVx: -14, baseVy: 16, radius: 20, phase: 1.2 },
      { name: "Labyrinth Drift Stone", x: 470, y: 20, baseVx: 15, baseVy: 19, radius: 21, phase: 2.1 },
      { name: "Prismatic Shard", x: 615, y: -95, baseVx: -16, baseVy: -14, radius: 19, phase: 3.0 },
      { name: "Chroma Monolith", x: 830, y: -245, baseVx: 13, baseVy: 18, radius: 22, phase: 3.9 },
      { name: "Outer Mist Boulder", x: 930, y: -360, baseVx: -14, baseVy: 15, radius: 19, phase: 4.7 },
      { name: "Corridor Sentinel", x: -160, y: 15, baseVx: 11, baseVy: 14, radius: 17, phase: 0.8 },
      { name: "Spire Guard Rock", x: 685, y: -305, baseVx: 15, baseVy: -16, radius: 20, phase: 5.3 },
    ].map((s, idx) => ({
      ...s,
      originX: s.x,
      originY: s.y,
      vx: s.baseVx,
      vy: s.baseVy,
      rotation: idx * 0.65,
      spin: (idx % 2 === 0 ? 1 : -1) * (0.8 + (idx % 3) * 0.35),
    }));

    this.mistParticles = Array.from({ length: 44 }, (_, i) => ({
      nx: ((i * 59 + 11) % 100) / 100,
      ny: ((i * 37 + 23) % 100) / 100,
      speed: 0.6 + (i % 5) * 0.16,
      radius: 2 + (i % 3) * 1.1,
      color: i % 3 === 0 ? "#f0abfc" : i % 3 === 1 ? "#67e8f9" : "#a78bfa",
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      checkpointsTotal: this.checkpoints.length,
    };
  }

  /**
   * Channel solar wind currents along the winding nebula bends toward active gates.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applyNebulaWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const activeGate = this.checkpoints[this.nextCheckpointIndex];
    let targetAngle = -0.35 + Math.sin(this.time * 0.65 + shipX * 0.004) * 0.32;
    if (activeGate) {
      const toGate = Math.atan2(activeGate.y - shipY, activeGate.x - shipX);
      targetAngle = toGate + Math.sin(this.time * 0.9) * 0.24;
    }

    return {
      ...baseWind,
      angle: targetAngle,
      strength: clamp(1.36 + Math.cos(this.time * 0.8 + shipY * 0.004) * 0.24, 1.12, 1.65),
      regionName: this.sectorName,
    };
  }

  /**
   * Advance checkpoints, spore-rocks, ionized cloud hazards, and collisions.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   checkpointCleared: object | null,
   *   telemetry: object
   * }}
   */
  update(dt, ship) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        checkpointCleared: null,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;

    // 1. Advance mist particles & moving spore-rock obstacles.
    for (const p of this.mistParticles) {
      p.nx = (p.nx + 0.08 * p.speed * dt) % 1;
      p.ny = (p.ny - 0.04 * p.speed * dt + 1) % 1;
    }
    for (const rock of this.sporeRocks) {
      const wave = Math.sin(this.time * 0.8 + rock.phase);
      const deriv = Math.cos(this.time * 0.8 + rock.phase) * 0.8;
      rock.x = rock.originX + rock.baseVx * wave * 3.8;
      rock.y = rock.originY + rock.baseVy * wave * 3.8;
      rock.vx = rock.baseVx * deriv * 3.8;
      rock.vy = rock.baseVy * deriv * 3.8;
      rock.rotation += rock.spin * dt;
    }

    // 2. Check sequential corridor checkpoint progress.
    let checkpointCleared = null;
    const gate = this.checkpoints[this.nextCheckpointIndex];
    if (gate && !gate.cleared) {
      const gDist = Math.hypot(ship.x - gate.x, ship.y - gate.y);
      if (gDist <= gate.radius + ship.collisionRadius) {
        gate.cleared = true;
        checkpointCleared = gate;
        this.nextCheckpointIndex += 1;
        ship.progression.addResources({ navigationComponents: 2 }, 20);
        ship.sail.addCredits(25);
      }
    }

    // 3. Enforce conductive ionized gas wall hazards.
    let inIonCloud = false;
    let activeCloudName = null;
    for (const cloud of this.hazardClouds) {
      const dx = ship.x - cloud.x;
      const dy = ship.y - cloud.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= cloud.radius) {
        continue;
      }
      inIonCloud = true;
      activeCloudName = cloud.name;
      const depth = clamp(1 - dist / cloud.radius, 0, 1);
      ship.energy = Math.max(0, ship.energy - cloud.energyDrain * (0.45 + depth * 0.55) * dt);
      const sailMul = ship.sail.isDeployed ? 1.0 : 0.45;
      ship.applyHullDamage(cloud.hullDps * (0.45 + depth * 0.55) * dt);
      ship.sail.applyDamage(cloud.sailDps * (0.45 + depth * 0.55) * sailMul * dt);
    }

    // 4. Resolve spore-rock collisions.
    let collided = false;
    for (const rock of this.sporeRocks) {
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const minDist = ship.collisionRadius + rock.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) {
        continue;
      }
      const dist = Math.sqrt(distSq);
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const overlap = minDist - dist;
      if (ship.resolveCollision(rock, nx, ny, overlap)) {
        collided = true;
      }
    }

    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;
    if (inIonCloud) {
      warningLevel = "danger";
      warningMessage = `IONIZED GAS WALL: ${(activeCloudName || "NEBULA").toUpperCase()} — RETURN TO CORRIDOR`;
      warningKind = "nebula_danger";
    } else if (checkpointCleared) {
      warningLevel = "caution";
      warningMessage = `${checkpointCleared.label.toUpperCase()} CLEARED (${this.nextCheckpointIndex}/${this.checkpoints.length})`;
      warningKind = "nebula_gate";
    }

    this.lastTelemetry = {
      active: true,
      checkpointsCleared: this.nextCheckpointIndex,
      checkpointsTotal: this.checkpoints.length,
      inIonCloud,
      activeCloudName,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      checkpointCleared,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render chromatic nebula walls, sequential plasma checkpoints, drifting spore-rocks, and mist.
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

    // 1. Mist particles.
    for (const p of this.mistParticles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(p.nx * viewport.width, p.ny * viewport.height, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Conductive Ionized Gas Wall Clouds.
    for (const cloud of this.hazardClouds) {
      const cx = halfW + (cloud.x - camera.x);
      const cy = halfH + (cloud.y - camera.y);
      if (
        cx < -cloud.radius - 20 ||
        cx > viewport.width + cloud.radius + 20 ||
        cy < -cloud.radius - 20 ||
        cy > viewport.height + cloud.radius + 20
      ) {
        continue;
      }

      const grad = ctx.createRadialGradient(cx, cy, 14, cx, cy, cloud.radius);
      grad.addColorStop(0, "rgba(217, 70, 239, 0.36)");
      grad.addColorStop(0.6, "rgba(139, 92, 246, 0.2)");
      grad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, cloud.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(244, 114, 182, 0.52)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.arc(cx, cy, cloud.radius, t * 0.35, t * 0.35 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Sequential Plasma Corridor Checkpoints.
    for (let i = 0; i < this.checkpoints.length; i += 1) {
      const gate = this.checkpoints[i];
      const gx = halfW + (gate.x - camera.x);
      const gy = halfH + (gate.y - camera.y);
      if (
        gx < -gate.radius - 20 ||
        gx > viewport.width + gate.radius + 20 ||
        gy < -gate.radius - 20 ||
        gy > viewport.height + gate.radius + 20
      ) {
        continue;
      }
      const isCurrent = i === this.nextCheckpointIndex;
      ctx.strokeStyle = gate.cleared
        ? "rgba(52, 211, 153, 0.45)"
        : isCurrent
          ? "rgba(34, 211, 238, 0.9)"
          : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = isCurrent ? 3.0 : 1.6;
      ctx.beginPath();
      ctx.arc(gx, gy, gate.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Moving Nebula Spore-Rocks.
    for (const rock of this.sporeRocks) {
      const rx = halfW + (rock.x - camera.x);
      const ry = halfH + (rock.y - camera.y);
      if (
        rx < -rock.radius - 20 ||
        rx > viewport.width + rock.radius + 20 ||
        ry < -rock.radius - 20 ||
        ry > viewport.height + rock.radius + 20
      ) {
        continue;
      }
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rock.rotation);
      ctx.fillStyle = "#4c1d95";
      ctx.strokeStyle = "#f0abfc";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const r = rock.radius * (i % 2 === 0 ? 1 : 0.76);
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

    ctx.restore();
  }
}
