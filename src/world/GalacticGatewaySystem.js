import { clamp, lerp } from "../utils/math.js";
import { normalizeAngle } from "../entities/Spaceship.js";

/**
 * Simulates Phase 23 "The Galactic Gateway":
 * - Spectacular cosmic conduit leading to the Final Galactic Gateway Portal
 * - 4 sequential rotating Energy Gate Checkpoints requiring precise sail alignment
 * - Powerful channeled solar wind streams enabling long-distance speed crossings
 * - Advanced rotating barrier obstacles & unstable plasma energy fields
 * - Cosmic aurora streams & portal animations
 */
export class GalacticGatewaySystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Galactic Conduit";
    this.portal = { x: 1460, y: -640, radius: 86 };
    this.energyGates = [];
    this.nextGateIndex = 0;
    this.rotatingObstacles = [];
    this.unstableFields = [];
    this.cosmicStreams = [];
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      gatesCleared: 0,
      gatesTotal: 0,
      inUnstableField: false,
      activeFieldName: null,
      windStrength: 0,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure The Galactic Gateway, or disable cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.nextGateIndex = 0;

    if (!config) {
      this.active = false;
      this.energyGates = [];
      this.rotatingObstacles = [];
      this.unstableFields = [];
      this.cosmicStreams = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Galactic Conduit";
    this.portal = {
      x: config.portalX ?? 1460,
      y: config.portalY ?? -640,
      radius: config.portalRadius ?? 86,
    };

    // 4 rotating Energy Gate Checkpoints across a vast cosmic distance.
    this.energyGates = [
      {
        id: "gate-alpha",
        name: "Alpha Energy Gate",
        x: -40,
        y: -15,
        radius: 82,
        ringAngle: 0.2,
        spinSpeed: 0.46,
        cleared: false,
      },
      {
        id: "gate-prism",
        name: "Helios Prism Gate",
        x: 340,
        y: -195,
        radius: 80,
        ringAngle: 1.1,
        spinSpeed: -0.58,
        cleared: false,
      },
      {
        id: "gate-conduit",
        name: "Nebula Conduit Gate",
        x: 740,
        y: -335,
        radius: 78,
        ringAngle: 2.0,
        spinSpeed: 0.68,
        cleared: false,
      },
      {
        id: "gate-arch",
        name: "Singularity Arch Gate",
        x: 1120,
        y: -495,
        radius: 76,
        ringAngle: 2.9,
        spinSpeed: -0.76,
        cleared: false,
      },
    ];

    // Advanced rotating barrier obstacles & orbital asteroid spinners along the route.
    this.rotatingObstacles = [
      { name: "Gateway Sentinel 1", originX: 140, originY: -105, orbitR: 64, angle: 0.4, speed: 1.15, radius: 22 },
      { name: "Kinetic Spinner 2", originX: 255, originY: -45, orbitR: 72, angle: 2.2, speed: -1.28, radius: 23 },
      { name: "Conduit Rotor 3", originX: 525, originY: -265, orbitR: 78, angle: 1.0, speed: 1.38, radius: 24 },
      { name: "Prism Guard 4", originX: 620, originY: -175, orbitR: 68, angle: 3.7, speed: -1.22, radius: 22 },
      { name: "Vortex Spinner 5", originX: 915, originY: -415, orbitR: 84, angle: 0.6, speed: 1.48, radius: 25 },
      { name: "Core Sentinel 6", originX: 1015, originY: -310, orbitR: 74, angle: 2.9, speed: -1.35, radius: 23 },
      { name: "Portal Barrier 7", originX: 1285, originY: -570, orbitR: 88, angle: 1.5, speed: 1.56, radius: 25 },
      { name: "Final Orbit Guard 8", originX: 1365, originY: -475, orbitR: 76, angle: 4.4, speed: -1.42, radius: 24 },
    ].map((obs) => ({
      ...obs,
      x: obs.originX + Math.cos(obs.angle) * obs.orbitR,
      y: obs.originY + Math.sin(obs.angle) * obs.orbitR,
      vx: 0,
      vy: 0,
      rotation: obs.angle,
    }));

    // Unstable plasma energy fields creating hazardous shear pockets along shortcuts.
    this.unstableFields = [
      { name: "Ion Instability Alpha", x: 165, y: -260, radius: 118, energyDrain: 28, hullDps: 4.2, sailDps: 5.0 },
      { name: "Plasma Surge Beta", x: 540, y: -95, radius: 125, energyDrain: 30, hullDps: 4.6, sailDps: 5.4 },
      { name: "Void Flux Pocket Gamma", x: 940, y: -575, radius: 122, energyDrain: 28, hullDps: 4.8, sailDps: 5.6 },
      { name: "Portal Shear Delta", x: 1265, y: -380, radius: 130, energyDrain: 30, hullDps: 5.0, sailDps: 5.8 },
    ];

    // High-speed cosmic stream streaks.
    this.cosmicStreams = Array.from({ length: 42 }, (_, i) => ({
      nx: ((i * 59 + 17) % 100) / 100,
      ny: ((i * 37 + 11) % 100) / 100,
      speed: 0.9 + (i % 5) * 0.25,
      length: 24 + (i % 4) * 10,
      color: i % 3 === 0 ? "#67e8f9" : i % 3 === 1 ? "#c084fc" : "#fde047",
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      gatesTotal: this.energyGates.length,
    };
  }

  /**
   * Generate powerful cosmic solar wind streams channeled across the gateway lanes.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applyGatewayWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const activeTarget =
      this.energyGates[this.nextGateIndex] ?? this.portal;
    const dx = activeTarget.x - shipX;
    const dy = activeTarget.y - shipY;
    const baseHeading = Math.atan2(dy, dx);
    const wave = Math.sin(this.time * 1.15 + shipX * 0.003) * 0.28;
    const jetStrength = lerp(1.62, 2.22, 0.5 + 0.5 * Math.cos(this.time * 0.9));

    return {
      ...baseWind,
      angle: baseHeading + wave,
      strength: jetStrength,
      regionName: this.sectorName,
    };
  }

  /**
   * Advance rotating gates, barrier obstacles, unstable energy fields, and checkpoint captures.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   gateCleared: object | null,
   *   telemetry: object
   * }}
   */
  update(dt, ship) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        gateCleared: null,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;

    // 1. Rotate energy gate rings & track sequential checkpoint clearance.
    let gateCleared = null;
    for (let i = 0; i < this.energyGates.length; i += 1) {
      const gate = this.energyGates[i];
      gate.ringAngle = normalizeAngle(gate.ringAngle + gate.spinSpeed * dt);
      if (i === this.nextGateIndex && !gate.cleared) {
        const dist = Math.hypot(ship.x - gate.x, ship.y - gate.y);
        if (dist <= gate.radius + ship.collisionRadius) {
          gate.cleared = true;
          this.nextGateIndex += 1;
          gateCleared = gate;
          ship.sail.addCredits(40);
          ship.progression?.addResources({ navigationComponents: 3 }, 25);
        }
      }
    }

    // 2. Advance rotating barrier obstacles along spinning orbits.
    for (const obs of this.rotatingObstacles) {
      obs.angle = normalizeAngle(obs.angle + obs.speed * dt);
      obs.rotation = obs.angle * 2;
      obs.x = obs.originX + Math.cos(obs.angle) * obs.orbitR;
      obs.y = obs.originY + Math.sin(obs.angle) * obs.orbitR;
      obs.vx = -Math.sin(obs.angle) * obs.orbitR * obs.speed;
      obs.vy = Math.cos(obs.angle) * obs.orbitR * obs.speed;
    }

    // 3. Advance cosmic stream visuals.
    for (const s of this.cosmicStreams) {
      s.nx = (s.nx + 0.24 * s.speed * dt) % 1;
      s.ny = (s.ny - 0.1 * s.speed * dt + 1) % 1;
    }

    // 4. Resolve collisions with rotating barrier obstacles.
    let collided = false;
    for (const obs of this.rotatingObstacles) {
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

    // 5. Enforce unstable energy fields.
    let inUnstableField = false;
    let activeFieldName = null;
    for (const field of this.unstableFields) {
      const dx = ship.x - field.x;
      const dy = ship.y - field.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= field.radius) {
        continue;
      }
      inUnstableField = true;
      activeFieldName = field.name;
      const depth = clamp(1 - dist / field.radius, 0, 1);

      ship.energy = Math.max(0, ship.energy - field.energyDrain * (0.5 + depth * 0.5) * dt);
      const sailMul = ship.sail.isDeployed ? 1.0 : 0.45;
      ship.applyHullDamage(field.hullDps * (0.4 + depth * 0.6) * dt);
      ship.sail.applyDamage(field.sailDps * (0.4 + depth * 0.6) * sailMul * dt);
      ship.rotation += Math.sin(this.time * 5.2) * 0.55 * dt;
    }

    // 6. Warning & HUD telemetry.
    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (inUnstableField) {
      warningLevel = "danger";
      warningMessage = `UNSTABLE ENERGY FIELD: ${(activeFieldName || "ANOMALY").toUpperCase()}`;
      warningKind = "gateway_danger";
    } else if (gateCleared) {
      warningLevel = "nominal";
      warningMessage = `ENERGY GATE CLEARED (${this.nextGateIndex}/${this.energyGates.length}) — +40 CR`;
      warningKind = "gateway_gate";
    } else if (this.nextGateIndex >= this.energyGates.length) {
      warningLevel = "nominal";
      warningMessage = "ALL GATES CLEARED — ENTER FINAL GALACTIC GATEWAY";
      warningKind = "gateway_gate";
    }

    this.lastTelemetry = {
      active: true,
      gatesCleared: this.nextGateIndex,
      gatesTotal: this.energyGates.length,
      inUnstableField,
      activeFieldName,
      windStrength: this.applyGatewayWind({ angle: 0, strength: 1.5, regionName: "" }, ship.x, ship.y).strength,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      gateCleared,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render rotating energy gates, final galactic gateway portal, cosmic streams,
   * rotating barriers, and unstable energy fields.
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

    // 1. Cosmic wind stream streaks.
    for (const s of this.cosmicStreams) {
      const sx = s.nx * viewport.width;
      const sy = s.ny * viewport.height;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - s.length * 0.9, sy + s.length * 0.35);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 2. Unstable energy fields.
    for (const field of this.unstableFields) {
      const fx = halfW + (field.x - camera.x);
      const fy = halfH + (field.y - camera.y);
      if (
        fx < -field.radius - 20 ||
        fx > viewport.width + field.radius + 20 ||
        fy < -field.radius - 20 ||
        fy > viewport.height + field.radius + 20
      ) {
        continue;
      }
      const fGrad = ctx.createRadialGradient(fx, fy, 8, fx, fy, field.radius);
      fGrad.addColorStop(0, "rgba(244, 63, 94, 0.34)");
      fGrad.addColorStop(0.6, "rgba(168, 85, 247, 0.18)");
      fGrad.addColorStop(1, "rgba(168, 85, 247, 0)");
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, field.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(251, 113, 133, 0.72)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.arc(fx, fy, field.radius, t * 0.8, t * 0.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Sequential Rotating Energy Gates.
    for (let i = 0; i < this.energyGates.length; i += 1) {
      const gate = this.energyGates[i];
      const gx = halfW + (gate.x - camera.x);
      const gy = halfH + (gate.y - camera.y);
      if (
        gx < -gate.radius - 30 ||
        gx > viewport.width + gate.radius + 30 ||
        gy < -gate.radius - 30 ||
        gy > viewport.height + gate.radius + 30
      ) {
        continue;
      }

      const isActive = i === this.nextGateIndex;
      const color = gate.cleared
        ? "rgba(52, 211, 153, 0.55)"
        : isActive
          ? "rgba(34, 211, 238, 0.92)"
          : "rgba(148, 163, 184, 0.45)";

      ctx.strokeStyle = color;
      ctx.lineWidth = isActive ? 4 : 2.2;
      ctx.beginPath();
      ctx.arc(gx, gy, gate.radius, gate.ringAngle, gate.ringAngle + Math.PI * 0.82);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(
        gx,
        gy,
        gate.radius,
        gate.ringAngle + Math.PI,
        gate.ringAngle + Math.PI * 1.82
      );
      ctx.stroke();

      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(gx, gy, gate.radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Final Galactic Gateway Portal.
    const px = halfW + (this.portal.x - camera.x);
    const py = halfH + (this.portal.y - camera.y);
    if (
      px > -this.portal.radius * 2 &&
      px < viewport.width + this.portal.radius * 2 &&
      py > -this.portal.radius * 2 &&
      py < viewport.height + this.portal.radius * 2
    ) {
      const pGrad = ctx.createRadialGradient(
        px,
        py,
        10,
        px,
        py,
        this.portal.radius * 1.45
      );
      pGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      pGrad.addColorStop(0.35, "rgba(56, 189, 248, 0.65)");
      pGrad.addColorStop(0.7, "rgba(192, 132, 252, 0.36)");
      pGrad.addColorStop(1, "rgba(192, 132, 252, 0)");
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, this.portal.radius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      for (let ring = 0; ring < 3; ring += 1) {
        const spin = t * (ring % 2 === 0 ? 0.9 : -0.7);
        ctx.strokeStyle =
          ring === 0 ? "#fde047" : ring === 1 ? "#67e8f9" : "#e879f9";
        ctx.lineWidth = 3 - ring * 0.5;
        ctx.beginPath();
        ctx.arc(
          px,
          py,
          this.portal.radius * (0.65 + ring * 0.22),
          spin,
          spin + Math.PI * 1.5
        );
        ctx.stroke();
      }
    }

    // 5. Rotating barrier obstacles.
    for (const obs of this.rotatingObstacles) {
      const ox = halfW + (obs.x - camera.x);
      const oy = halfH + (obs.y - camera.y);
      if (
        ox < -obs.radius - 20 ||
        ox > viewport.width + obs.radius + 20 ||
        oy < -obs.radius - 20 ||
        oy > viewport.height + obs.radius + 20
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(reducedMotion ? 0 : obs.rotation);
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const sides = 5;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const rad = obs.radius * (i % 2 === 0 ? 1 : 0.72);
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

    ctx.restore();
  }
}
