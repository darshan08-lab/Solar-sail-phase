import { clamp, lerp } from "../utils/math.js";

/**
 * Simulates Phase 24 "The Quantum Tunnel":
 * - Narrow twisting energy tunnel flanked by conductive barrier pylons & glowing walls
 * - Unstable gravity anomaly wells shifting ship trajectory inside bends
 * - Moving & disappearing (phasing) quantum barriers requiring timed navigation
 * - 3 sequential Energy Checkpoints that must be activated along the conduit
 * - Tunnel collapse countdown timer (reaching 0 triggers Game Over)
 * - Channeled shifting solar wind currents & glowing quantum particle trails
 */
export class QuantumTunnelSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Subspace Conduit";
    this.timeLimit = 78;
    this.timeRemaining = 78;
    this.tunnelCollapsed = false;

    this.spinePoints = [];
    this.corridorHalfWidth = 148;
    this.energyCheckpoints = [];
    this.nextCheckpointIndex = 0;
    this.phasingBarriers = [];
    this.gravityZones = [];
    this.energyParticles = [];
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      checkpointsCleared: 0,
      checkpointsTotal: 3,
      timeRemaining: 78,
      tunnelCollapsed: false,
      inGravityZone: false,
      hitWall: false,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure The Quantum Tunnel, or disable cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.nextCheckpointIndex = 0;
    if (!config) {
      this.active = false;
      this.spinePoints = [];
      this.energyCheckpoints = [];
      this.phasingBarriers = [];
      this.gravityZones = [];
      this.energyParticles = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Subspace Conduit";
    this.timeLimit = config.timeLimit ?? 78;
    this.timeRemaining = this.timeLimit;
    this.tunnelCollapsed = false;
    this.corridorHalfWidth = config.corridorHalfWidth ?? 150;

    // Winding tunnel spine from start (-340, 120) to Quantum Exit (1080, -440).
    this.spinePoints = [
      { x: -340, y: 120 },
      { x: -40, y: -30 },
      { x: 260, y: 70 },
      { x: 540, y: -180 },
      { x: 820, y: -130 },
      { x: 1080, y: -440 },
    ];

    // 3 sequential Energy Checkpoints positioned cleanly along corridor bends.
    this.energyCheckpoints = [
      { id: "qcp-0", name: "Phase Node Alpha", x: 110, y: 20, radius: 64, activated: false },
      { id: "qcp-1", name: "Flux Node Beta", x: 510, y: -155, radius: 64, activated: false },
      { id: "qcp-2", name: "Collapse Core Gamma", x: 845, y: -165, radius: 64, activated: false },
    ];

    // Moving & disappearing (phasing) quantum barriers toggling visibility/collision every cycle.
    this.phasingBarriers = [
      {
        name: "Quantum Shutter A",
        originX: -155,
        originY: 30,
        moveX: 24,
        moveY: -45,
        radius: 26,
        cyclePeriod: 5.0,
        solidFraction: 0.56,
        phaseOffset: 0.2,
      },
      {
        name: "Phase Gate B",
        originX: 215,
        originY: 50,
        moveX: 30,
        moveY: 52,
        radius: 27,
        cyclePeriod: 4.6,
        solidFraction: 0.54,
        phaseOffset: 1.4,
      },
      {
        name: "Resonance Wall C",
        originX: 395,
        originY: -70,
        moveX: -36,
        moveY: 48,
        radius: 28,
        cyclePeriod: 4.8,
        solidFraction: 0.55,
        phaseOffset: 2.3,
      },
      {
        name: "Harmonic Blocker D",
        originX: 665,
        originY: -155,
        moveX: 22,
        moveY: 54,
        radius: 27,
        cyclePeriod: 4.4,
        solidFraction: 0.54,
        phaseOffset: 0.9,
      },
      {
        name: "Singularity Shutter E",
        originX: 955,
        originY: -290,
        moveX: 44,
        moveY: -36,
        radius: 28,
        cyclePeriod: 4.2,
        solidFraction: 0.55,
        phaseOffset: 3.1,
      },
    ].map((b) => ({
      ...b,
      x: b.originX,
      y: b.originY,
      vx: 0,
      vy: 0,
      isSolid: true,
      phaseProgress: 0,
    }));

    // Unstable gravity wells near tunnel turns pulling ship toward walls if uncorrected.
    this.gravityZones = [
      { name: "Quantum Shear Pocket 1", x: 60, y: -95, radius: 110, pullAccel: 28, polarity: 1 },
      { name: "Inverted Gravity Well 2", x: 465, y: -35, radius: 115, pullAccel: 31, polarity: -1 },
      { name: "Tunnelling Vortex 3", x: 785, y: -285, radius: 118, pullAccel: 32, polarity: 1 },
    ];

    // Glowing energy particles drifting along the conduit.
    this.energyParticles = Array.from({ length: 48 }, (_, i) => ({
      t: (i * 0.021) % 1,
      laneOffset: ((i % 7) - 3) * 34,
      speed: 0.06 + (i % 4) * 0.018,
      size: 1.5 + (i % 3) * 0.8,
      color: i % 3 === 0 ? "#22d3ee" : i % 3 === 1 ? "#c084fc" : "#a7f3d0",
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      timeRemaining: this.timeRemaining,
      checkpointsTotal: this.energyCheckpoints.length,
    };
  }

  /**
   * Compute channeled shifting solar wind flowing down the next tunnel segment.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applyTunnelWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const nearest = this._closestSpineSample(shipX, shipY);
    const windShift = Math.sin(this.time * 1.45 + nearest.t * 6.0) * 0.42;
    const strength = clamp(1.38 + Math.cos(this.time * 1.1) * 0.3, 1.05, 1.72);

    return {
      ...baseWind,
      angle: nearest.tangentAngle + windShift,
      strength,
      regionName: `${this.sectorName} (${this.nextCheckpointIndex}/${this.energyCheckpoints.length})`,
    };
  }

  /**
   * Advance tunnel collapse timer, phasing moving barriers, gravity zones, checkpoints, and wall bounds.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {boolean} [levelCompleted=false]
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   checkpointActivated: object | null,
   *   tunnelCollapsed: boolean,
   *   telemetry: object
   * }}
   */
  update(dt, ship, levelCompleted = false) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        checkpointActivated: null,
        tunnelCollapsed: false,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;
    if (!levelCompleted && this.timeRemaining > 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    }

    const tunnelCollapsed = !levelCompleted && this.timeRemaining <= 0;
    if (tunnelCollapsed) {
      this.tunnelCollapsed = true;
    }

    // 1. Advance glowing quantum stream particles along the corridor.
    for (const p of this.energyParticles) {
      p.t = (p.t + p.speed * dt) % 1;
    }

    // 2. Advance moving & disappearing phasing barriers.
    let collided = false;
    for (const b of this.phasingBarriers) {
      const wave = Math.sin(this.time * 1.1 + b.phaseOffset);
      const deriv = Math.cos(this.time * 1.1 + b.phaseOffset) * 1.1;
      b.x = b.originX + b.moveX * wave;
      b.y = b.originY + b.moveY * wave;
      b.vx = b.moveX * deriv;
      b.vy = b.moveY * deriv;

      const cyc = ((this.time + b.phaseOffset) % b.cyclePeriod) / b.cyclePeriod;
      b.phaseProgress = cyc;
      b.isSolid = cyc < b.solidFraction;

      if (b.isSolid) {
        const dx = ship.x - b.x;
        const dy = ship.y - b.y;
        const minDist = ship.collisionRadius + b.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dist > 0.0001 ? dx / dist : 1;
          const ny = dist > 0.0001 ? dy / dist : 0;
          const overlap = minDist - dist;
          if (ship.resolveCollision(b, nx, ny, overlap)) {
            collided = true;
          }
        }
      }
    }

    // 3. Apply unstable gravity zone deflections inside tunnel bends.
    let inGravityZone = false;
    let activeZoneName = null;
    for (const gz of this.gravityZones) {
      const dx = gz.x - ship.x;
      const dy = gz.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= gz.radius) {
        continue;
      }
      inGravityZone = true;
      activeZoneName = gz.name;
      const intensity = clamp(1 - dist / gz.radius, 0.25, 1);
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const pulse = Math.sin(this.time * 3.0) >= 0 ? 1 : -1;
      ship.vx += nx * gz.pullAccel * intensity * dt;
      ship.vy += ny * gz.pullAccel * intensity * dt;
      ship.rotation += gz.polarity * pulse * 0.48 * intensity * dt;
    }

    // 4. Enforce narrow energy tunnel walls (soft bounce + wall shock damage if drifting far outside spine).
    let hitWall = false;
    const sample = this._closestSpineSample(ship.x, ship.y);
    const maxCenterOffset = Math.max(20, this.corridorHalfWidth - ship.collisionRadius);
    if (sample.dist > maxCenterOffset) {
      hitWall = true;
      const toCenterX = sample.x - ship.x;
      const toCenterY = sample.y - ship.y;
      const len = Math.hypot(toCenterX, toCenterY) || 1;
      const nx = toCenterX / len;
      const ny = toCenterY / len;
      const overlap = sample.dist - maxCenterOffset;
      ship.x += nx * (overlap + 3);
      ship.y += ny * (overlap + 3);
      if (ship.invulnerableTimer <= 0) {
        collided = true;
        ship.vx = ship.vx * 0.45 + nx * 42;
        ship.vy = ship.vy * 0.45 + ny * 42;
        ship.applyHullDamage(11);
        ship.sail.applyDamage(9);
        ship.invulnerableTimer = 0.5;
      }
    }

    // 5. Sequential Energy Checkpoint activation (must be activated 1 -> 2 -> 3).
    let checkpointActivated = null;
    for (let i = 0; i < this.energyCheckpoints.length; i += 1) {
      const cp = this.energyCheckpoints[i];
      if (i === this.nextCheckpointIndex && !cp.activated) {
        const dist = Math.hypot(ship.x - cp.x, ship.y - cp.y);
        if (dist <= cp.radius + ship.collisionRadius) {
          cp.activated = true;
          this.nextCheckpointIndex += 1;
          checkpointActivated = cp;
          ship.energy = clamp(ship.energy + 20, 0, 100);
          ship.sail.addCredits(45);
          ship.progression?.addResources({ navigationComponents: 3, researchData: 2 }, 30);
        }
      }
    }

    // 6. HUD telemetry & warnings.
    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (hitWall) {
      warningLevel = "danger";
      warningMessage = "QUANTUM WALL CONTACT — STEER BACK INTO CONDUIT";
      warningKind = "quantum_danger";
    } else if (this.timeRemaining <= 15 && !levelCompleted) {
      warningLevel = "urgent";
      warningMessage = `TUNNEL COLLAPSE IN ${this.timeRemaining.toFixed(1)}s — REACH EXIT`;
      warningKind = "quantum_danger";
    } else if (checkpointActivated) {
      warningLevel = "nominal";
      warningMessage = `${checkpointActivated.name.toUpperCase()} ACTIVATED (${this.nextCheckpointIndex}/${this.energyCheckpoints.length})`;
      warningKind = "quantum_node";
    } else if (inGravityZone) {
      warningLevel = "caution";
      warningMessage = `UNSTABLE GRAVITY POCKET: ${(activeZoneName || "SHEAR").toUpperCase()}`;
      warningKind = "quantum_caution";
    }

    this.lastTelemetry = {
      active: true,
      checkpointsCleared: this.nextCheckpointIndex,
      checkpointsTotal: this.energyCheckpoints.length,
      timeRemaining: Number(this.timeRemaining.toFixed(1)),
      tunnelCollapsed: this.tunnelCollapsed,
      inGravityZone,
      hitWall,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      checkpointActivated,
      tunnelCollapsed,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render glowing energy tunnel walls, particle stream, phasing moving barriers,
   * unstable gravity pockets, and sequential energy checkpoints.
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

    // 1. Tunnel Corridor Floor Glow & Glowing Flanking Walls.
    if (this.spinePoints.length >= 2) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Wide outer energy glow wall.
      ctx.strokeStyle = "rgba(139, 92, 246, 0.22)";
      ctx.lineWidth = this.corridorHalfWidth * 2 + 16;
      ctx.beginPath();
      this.spinePoints.forEach((pt, idx) => {
        const sx = halfW + (pt.x - camera.x);
        const sy = halfH + (pt.y - camera.y);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();

      // Inner dark channel cutout effect via crisp cyan rail borders along offset normals.
      for (let i = 0; i < this.spinePoints.length - 1; i += 1) {
        const a = this.spinePoints[i];
        const b = this.spinePoints[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        for (const side of [-1, 1]) {
          const ax = halfW + (a.x + nx * this.corridorHalfWidth * side - camera.x);
          const ay = halfH + (a.y + ny * this.corridorHalfWidth * side - camera.y);
          const bx = halfW + (b.x + nx * this.corridorHalfWidth * side - camera.x);
          const by = halfH + (b.y + ny * this.corridorHalfWidth * side - camera.y);
          ctx.strokeStyle = "rgba(34, 211, 238, 0.65)";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }
    }

    // 2. Glowing Quantum Energy Particles drifting down the tunnel.
    for (const p of this.energyParticles) {
      const sample = this._sampleSpineAt(p.t);
      const px = halfW + (sample.x + sample.normalX * p.laneOffset - camera.x);
      const py = halfH + (sample.y + sample.normalY * p.laneOffset - camera.y);
      if (px < -10 || px > viewport.width + 10 || py < -10 || py > viewport.height + 10) {
        continue;
      }
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Unstable Gravity Pockets.
    for (const gz of this.gravityZones) {
      const gx = halfW + (gz.x - camera.x);
      const gy = halfH + (gz.y - camera.y);
      if (
        gx < -gz.radius - 20 ||
        gx > viewport.width + gz.radius + 20 ||
        gy < -gz.radius - 20 ||
        gy > viewport.height + gz.radius + 20
      ) {
        continue;
      }
      const gGrad = ctx.createRadialGradient(gx, gy, 6, gx, gy, gz.radius);
      gGrad.addColorStop(0, "rgba(192, 132, 252, 0.34)");
      gGrad.addColorStop(1, "rgba(192, 132, 252, 0)");
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(gx, gy, gz.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(232, 121, 249, 0.58)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(gx, gy, gz.radius * 0.72, t * 0.9 * gz.polarity, t * 0.9 * gz.polarity + Math.PI * 1.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Sequential Energy Checkpoints.
    for (let i = 0; i < this.energyCheckpoints.length; i += 1) {
      const cp = this.energyCheckpoints[i];
      const cx = halfW + (cp.x - camera.x);
      const cy = halfH + (cp.y - camera.y);
      if (
        cx < -cp.radius - 20 ||
        cx > viewport.width + cp.radius + 20 ||
        cy < -cp.radius - 20 ||
        cy > viewport.height + cp.radius + 20
      ) {
        continue;
      }
      const isCurrent = i === this.nextCheckpointIndex;
      ctx.strokeStyle = cp.activated
        ? "rgba(52, 211, 153, 0.85)"
        : isCurrent
          ? "rgba(34, 211, 238, 0.95)"
          : "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = isCurrent ? 3.4 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, cp.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Moving & Disappearing Phasing Barriers.
    for (const b of this.phasingBarriers) {
      const bx = halfW + (b.x - camera.x);
      const by = halfH + (b.y - camera.y);
      if (
        bx < -b.radius - 20 ||
        bx > viewport.width + b.radius + 20 ||
        by < -b.radius - 20 ||
        by > viewport.height + b.radius + 20
      ) {
        continue;
      }
      ctx.save();
      if (b.isSolid) {
        ctx.fillStyle = "rgba(244, 63, 94, 0.42)";
        ctx.strokeStyle = "#fda4af";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Phased out (passable ghost state with subtle dashed outline).
        ctx.strokeStyle = "rgba(103, 232, 249, 0.36)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _sampleSpineAt(tNorm) {
    const pts = this.spinePoints;
    const segCount = pts.length - 1;
    const scaled = clamp(tNorm, 0, 1) * segCount;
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
      normalX: -dy / len,
      normalY: dx / len,
    };
  }

  _closestSpineSample(px, py) {
    let best = {
      x: px,
      y: py,
      dist: 0,
      tangentAngle: -0.4,
      t: 0,
    };
    let bestDistSq = Infinity;
    const segCount = this.spinePoints.length - 1;

    for (let i = 0; i < segCount; i += 1) {
      const a = this.spinePoints[i];
      const b = this.spinePoints[i + 1];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abLenSq = abx * abx + aby * aby || 1;
      const proj = clamp(((px - a.x) * abx + (py - a.y) * aby) / abLenSq, 0, 1);
      const cx = a.x + abx * proj;
      const cy = a.y + aby * proj;
      const dSq = (px - cx) ** 2 + (py - cy) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = {
          x: cx,
          y: cy,
          dist: Math.sqrt(dSq),
          tangentAngle: Math.atan2(aby, abx),
          t: (i + proj) / segCount,
        };
      }
    }
    return best;
  }
}
