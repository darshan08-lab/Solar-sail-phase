import { clamp } from "../utils/math.js";

/**
 * Simulates Phase 23 "The Deep Space Finale":
 * - Multi-stage cosmic frontier combining void shadow low-wind zones, pulsar wave bursts,
 *   void rift singularities, hyper-velocity meteor streams, and deep-space relay checkpoints
 * - Climactic final voyage culminating at Sanctuary Citadel Gate
 */
export class DeepSpaceFinaleSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Sanctuary Frontier";
    this.relayCheckpoints = [];
    this.nextRelayIndex = 0;
    this.voidShadows = [];
    this.riftHazards = [];
    this.hyperMeteors = [];
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      relaysCleared: 0,
      relaysTotal: 0,
      pulsarActive: false,
      inVoidShadow: false,
      inRiftHazard: false,
      activeHazardName: null,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure the Deep Space Finale encounter, or disable it cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.nextRelayIndex = 0;
    if (!config) {
      this.active = false;
      this.relayCheckpoints = [];
      this.voidShadows = [];
      this.riftHazards = [];
      this.hyperMeteors = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Sanctuary Frontier";

    // Two sequential Deep Space Relay Beacons leading to Sanctuary Citadel Gate.
    this.relayCheckpoints = [
      { id: "fin-relay-1", label: "Frontier Relay I", x: 180, y: -90, radius: 74, cleared: false },
      { id: "fin-relay-2", label: "Sanctuary Approach Relay", x: 760, y: -330, radius: 76, cleared: false },
    ];

    // Shadowed low-wind regions requiring conserved inertia and optimal trim.
    this.voidShadows = [
      { name: "First Umbral Belt", x: 420, y: -210, radius: 165 },
      { name: "Citadel Lee Shadow", x: 1020, y: -440, radius: 170 },
    ];

    // Deep-space singularity rift hazards flanking shortcuts.
    this.riftHazards = [
      { name: "Subspace Rift Alpha", x: 20, y: -265, radius: 120, energyDrain: 20, hullDps: 5.0, sailDps: 6.0, pull: 28 },
      { name: "Void Tear Beta", x: 540, y: 10, radius: 132, energyDrain: 22, hullDps: 5.4, sailDps: 6.4, pull: 32 },
      { name: "Horizon Abyss Gamma", x: 930, y: -195, radius: 125, energyDrain: 21, hullDps: 5.2, sailDps: 6.2, pull: 30 },
    ];

    // High-speed moving hyper-meteor obstacles.
    this.hyperMeteors = [
      { name: "Hyper-Meteor 01", x: -120, y: 15, baseVx: 18, baseVy: -22, radius: 19, phase: 0.2 },
      { name: "Hyper-Meteor 02", x: 85, y: 95, baseVx: -20, baseVy: -18, radius: 21, phase: 1.0 },
      { name: "Hyper-Meteor 03", x: 265, y: -195, baseVx: 22, baseVy: 20, radius: 23, phase: 1.8 },
      { name: "Hyper-Meteor 04", x: 425, y: -45, baseVx: -24, baseVy: 19, radius: 20, phase: 2.7 },
      { name: "Hyper-Meteor 05", x: 615, y: -245, baseVx: 21, baseVy: 24, radius: 24, phase: 3.4 },
      { name: "Hyper-Meteor 06", x: 745, y: -145, baseVx: -22, baseVy: -21, radius: 21, phase: 4.2 },
      { name: "Hyper-Meteor 07", x: 895, y: -395, baseVx: 20, baseVy: 22, radius: 23, phase: 4.9 },
      { name: "Hyper-Meteor 08", x: 1065, y: -285, baseVx: -23, baseVy: -19, radius: 22, phase: 0.6 },
      { name: "Hyper-Meteor 09", x: 1170, y: -535, baseVx: 19, baseVy: -24, radius: 20, phase: 2.3 },
      { name: "Hyper-Meteor 10", x: 350, y: 110, baseVx: 20, baseVy: -17, radius: 18, phase: 3.9 },
    ].map((m, idx) => ({
      ...m,
      originX: m.x,
      originY: m.y,
      vx: m.baseVx,
      vy: m.baseVy,
      rotation: idx * 0.5,
      spin: (idx % 2 === 0 ? 1 : -1) * (1.0 + (idx % 3) * 0.4),
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      relaysTotal: this.relayCheckpoints.length,
    };
  }

  /**
   * Combine void-shadow low-wind troughs with periodic pulsar wind surges.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applyFrontierWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const cycle = this.time % 9.0;
    const pulsarActive = cycle >= 5.5 && cycle < 7.6;

    let inVoidShadow = false;
    for (const shadow of this.voidShadows) {
      if (Math.hypot(shipX - shadow.x, shipY - shadow.y) < shadow.radius) {
        inVoidShadow = true;
        break;
      }
    }

    let strength = inVoidShadow ? 0.42 : 1.38;
    let angle = -0.38 + Math.sin(this.time * 0.55) * 0.25;
    let regionName = inVoidShadow ? "Umbral Shadow Zone" : this.sectorName;

    if (pulsarActive) {
      strength = inVoidShadow ? 1.15 : 1.92;
      angle = -0.45 + Math.cos(this.time * 1.4) * 0.48;
      regionName = "Pulsar Wavefront";
    }

    return {
      ...baseWind,
      angle,
      strength,
      regionName,
      pulsarActive,
      inVoidShadow,
    };
  }

  /**
   * Advance relay checkpoints, hyper-meteors, pulsar surges, rift hazards, and collisions.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   relayCleared: object | null,
   *   telemetry: object
   * }}
   */
  update(dt, ship) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        relayCleared: null,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;

    // 1. Advance hyper-meteors.
    for (const m of this.hyperMeteors) {
      const wave = Math.sin(this.time * 0.95 + m.phase);
      const deriv = Math.cos(this.time * 0.95 + m.phase) * 0.95;
      m.x = m.originX + m.baseVx * wave * 4.4;
      m.y = m.originY + m.baseVy * wave * 4.4;
      m.vx = m.baseVx * deriv * 4.4;
      m.vy = m.baseVy * deriv * 4.4;
      m.rotation += m.spin * dt;
    }

    // 2. Sequential Relay Beacon progression.
    let relayCleared = null;
    const relay = this.relayCheckpoints[this.nextRelayIndex];
    if (relay && !relay.cleared) {
      if (Math.hypot(ship.x - relay.x, ship.y - relay.y) <= relay.radius + ship.collisionRadius) {
        relay.cleared = true;
        relayCleared = relay;
        this.nextRelayIndex += 1;
        ship.progression.addResources({ navigationComponents: 3, researchData: 2 }, 30);
        ship.sail.addCredits(35);
      }
    }

    // 3. Evaluate void shadows & rift hazards.
    let inVoidShadow = false;
    for (const shadow of this.voidShadows) {
      if (Math.hypot(ship.x - shadow.x, ship.y - shadow.y) < shadow.radius) {
        inVoidShadow = true;
        break;
      }
    }

    let inRiftHazard = false;
    let activeHazardName = null;
    for (const rift of this.riftHazards) {
      const dx = rift.x - ship.x;
      const dy = rift.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= rift.radius) {
        continue;
      }
      inRiftHazard = true;
      activeHazardName = rift.name;
      const depth = clamp(1 - dist / rift.radius, 0, 1);
      if (dist > 1) {
        ship.vx += (dx / dist) * rift.pull * (0.4 + depth * 0.6) * dt;
        ship.vy += (dy / dist) * rift.pull * (0.4 + depth * 0.6) * dt;
      }
      ship.energy = Math.max(0, ship.energy - rift.energyDrain * (0.5 + depth * 0.5) * dt);
      const sailMul = ship.sail.isDeployed ? 1.0 : 0.45;
      ship.applyHullDamage(rift.hullDps * (0.5 + depth * 0.5) * dt);
      ship.sail.applyDamage(rift.sailDps * (0.5 + depth * 0.5) * sailMul * dt);
    }

    // 4. Hyper-meteor collisions.
    let collided = false;
    for (const m of this.hyperMeteors) {
      const dx = ship.x - m.x;
      const dy = ship.y - m.y;
      const minDist = ship.collisionRadius + m.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) {
        continue;
      }
      const dist = Math.sqrt(distSq);
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const overlap = minDist - dist;
      if (ship.resolveCollision(m, nx, ny, overlap)) {
        collided = true;
      }
    }

    const cycle = this.time % 9.0;
    const pulsarPreWarning = cycle >= 4.4 && cycle < 5.5;
    const pulsarActive = cycle >= 5.5 && cycle < 7.6;

    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (inRiftHazard) {
      warningLevel = "danger";
      warningMessage = `VOID RIFT HAZARD: ${(activeHazardName || "RIFT").toUpperCase()} — PULLING SHIP`;
      warningKind = "finale_danger";
    } else if (pulsarActive) {
      warningLevel = "surge";
      warningMessage = "PULSAR WAVEFRONT SURGE — TRIM SAIL TO RIDE WAVE";
      warningKind = "finale_surge";
    } else if (pulsarPreWarning) {
      warningLevel = "caution";
      warningMessage = "PULSAR SHOCKWAVE INCOMING — PREPARE SAIL ANGLE";
      warningKind = "finale_surge";
    } else if (inVoidShadow) {
      warningLevel = "caution";
      warningMessage = "VOID SHADOW BELT — LOW SOLAR WIND, COAST ON INERTIA";
      warningKind = "weak";
    }

    this.lastTelemetry = {
      active: true,
      relaysCleared: this.nextRelayIndex,
      relaysTotal: this.relayCheckpoints.length,
      pulsarActive,
      inVoidShadow,
      inRiftHazard,
      activeHazardName,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      relayCleared,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render void shadow regions, subspace rift hazards, pulsar surges, relays, and hyper-meteors.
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

    // 1. Void Shadow weak-wind belts.
    for (const shadow of this.voidShadows) {
      const sx = halfW + (shadow.x - camera.x);
      const sy = halfH + (shadow.y - camera.y);
      if (
        sx < -shadow.radius - 20 ||
        sx > viewport.width + shadow.radius + 20 ||
        sy < -shadow.radius - 20 ||
        sy > viewport.height + shadow.radius + 20
      ) {
        continue;
      }
      const grad = ctx.createRadialGradient(sx, sy, 15, sx, sy, shadow.radius);
      grad.addColorStop(0, "rgba(2, 6, 23, 0.72)");
      grad.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, shadow.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(sx, sy, shadow.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Subspace Rift Hazards.
    for (const rift of this.riftHazards) {
      const rx = halfW + (rift.x - camera.x);
      const ry = halfH + (rift.y - camera.y);
      if (
        rx < -rift.radius - 20 ||
        rx > viewport.width + rift.radius + 20 ||
        ry < -rift.radius - 20 ||
        ry > viewport.height + rift.radius + 20
      ) {
        continue;
      }
      const rGrad = ctx.createRadialGradient(rx, ry, 8, rx, ry, rift.radius);
      rGrad.addColorStop(0, "rgba(192, 132, 252, 0.42)");
      rGrad.addColorStop(0.6, "rgba(244, 63, 94, 0.2)");
      rGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.arc(rx, ry, rift.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(244, 114, 182, 0.7)";
      ctx.lineWidth = 2;
      ctx.setLineDash([9, 6]);
      ctx.beginPath();
      ctx.arc(rx, ry, rift.radius, t * 0.5, t * 0.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Frontier Relay Checkpoints.
    for (let i = 0; i < this.relayCheckpoints.length; i += 1) {
      const relay = this.relayCheckpoints[i];
      const gx = halfW + (relay.x - camera.x);
      const gy = halfH + (relay.y - camera.y);
      if (
        gx < -relay.radius - 20 ||
        gx > viewport.width + relay.radius + 20 ||
        gy < -relay.radius - 20 ||
        gy > viewport.height + relay.radius + 20
      ) {
        continue;
      }
      ctx.strokeStyle = relay.cleared
        ? "rgba(52, 211, 153, 0.45)"
        : i === this.nextRelayIndex
          ? "rgba(250, 204, 21, 0.9)"
          : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = i === this.nextRelayIndex ? 3 : 1.6;
      ctx.beginPath();
      ctx.arc(gx, gy, relay.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Hyper-Meteor obstacles.
    for (const m of this.hyperMeteors) {
      const mx = halfW + (m.x - camera.x);
      const my = halfH + (m.y - camera.y);
      if (
        mx < -m.radius - 20 ||
        mx > viewport.width + m.radius + 20 ||
        my < -m.radius - 20 ||
        my > viewport.height + m.radius + 20
      ) {
        continue;
      }
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(m.rotation);
      ctx.fillStyle = "#451a03";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const r = m.radius * (i % 2 === 0 ? 1 : 0.72);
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

    // 5. Pulsar Surge screen border glow when active.
    if (this.lastTelemetry.pulsarActive) {
      ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(halfW, halfH, Math.min(viewport.width, viewport.height) * 0.46, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
