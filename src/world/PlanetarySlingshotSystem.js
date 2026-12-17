import { clamp } from "../utils/math.js";
import { normalizeAngle } from "../entities/Spaceship.js";

/**
 * Simulates Phase 26 "The Planetary Slingshot":
 * - Multiple planets with escalating gravitational fields & orbiting natural moons
 * - Gravity-assisted orbital acceleration (radial pull + tangential slingshot velocity assist)
 * - 3 sequential Orbital Checkpoints positioned along slingshot exit arcs
 * - Orbital gravity rings, tangent trajectory indicators, and HUD alerts
 */
export class PlanetarySlingshotSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Kepler Slingshot Lane";
    this.planets = [];
    this.moons = [];
    this.orbitalCheckpoints = [];
    this.nextCheckpointIndex = 0;
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      checkpointsCleared: 0,
      checkpointsTotal: 3,
      activePlanetName: null,
      gravityPullPct: 0,
      slingshotBoostActive: false,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure The Planetary Slingshot encounter, or disable cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.nextCheckpointIndex = 0;
    if (!config) {
      this.active = false;
      this.planets = [];
      this.moons = [];
      this.orbitalCheckpoints = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Kepler Slingshot Lane";

    // Three planets with progressively stronger gravitational fields for escalating slingshot difficulty.
    this.planets = [
      {
        name: "Vega Minor",
        x: 0,
        y: -90,
        radius: 62,
        gravityWellRadius: 275,
        gravityConstant: 1950000,
        maxGravityAccel: 38,
        slingshotAssist: 24,
        colorTop: "#38bdf8",
        colorBottom: "#1e3a8a",
        ringColor: "rgba(56, 189, 248, 0.34)",
      },
      {
        name: "Helios Titan",
        x: 450,
        y: 95,
        radius: 74,
        gravityWellRadius: 320,
        gravityConstant: 2650000,
        maxGravityAccel: 48,
        slingshotAssist: 32,
        colorTop: "#fbbf24",
        colorBottom: "#7c2d12",
        ringColor: "rgba(251, 191, 36, 0.36)",
      },
      {
        name: "Hyperion Mass",
        x: 880,
        y: -240,
        radius: 86,
        gravityWellRadius: 365,
        gravityConstant: 3400000,
        maxGravityAccel: 58,
        slingshotAssist: 40,
        colorTop: "#c084fc",
        colorBottom: "#311042",
        ringColor: "rgba(192, 132, 252, 0.38)",
      },
    ];

    // Orbiting moons circling each planet (tighter orbits & higher speed on later planets).
    this.moons = [
      { name: "Vega-I", planetIndex: 0, orbitRadius: 138, angle: 0.9, speed: 0.65, radius: 16, color: "#cbd5e1" },
      { name: "Titan-A", planetIndex: 1, orbitRadius: 155, angle: 2.3, speed: -0.78, radius: 18, color: "#fde68a" },
      { name: "Titan-B", planetIndex: 1, orbitRadius: 215, angle: 5.1, speed: 0.56, radius: 20, color: "#fdba74" },
      { name: "Hyper-I", planetIndex: 2, orbitRadius: 175, angle: 0.4, speed: 0.95, radius: 19, color: "#e9d5ff" },
      { name: "Hyper-II", planetIndex: 2, orbitRadius: 245, angle: 3.4, speed: -0.74, radius: 22, color: "#bae6fd" },
    ].map((m) => {
      const p = this.planets[m.planetIndex];
      return {
        ...m,
        x: p.x + Math.cos(m.angle) * m.orbitRadius,
        y: p.y + Math.sin(m.angle) * m.orbitRadius,
        vx: 0,
        vy: 0,
      };
    });

    // Three sequential orbital checkpoints placed on slingshot swingby arcs.
    this.orbitalCheckpoints = [
      { id: "sling-0", name: "Vega Swingby Arc", x: 110, y: -225, radius: 66, cleared: false },
      { id: "sling-1", name: "Titan Periapsis Arc", x: 565, y: -55, radius: 66, cleared: false },
      { id: "sling-2", name: "Hyperion Escape Arc", x: 1005, y: -390, radius: 68, cleared: false },
    ];

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      checkpointsTotal: this.orbitalCheckpoints.length,
    };
  }

  /**
   * Supply variable orbital-corridor solar wind guiding craft cleanly into planetary gravity wells.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applySlingshotWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const activeCp =
      this.orbitalCheckpoints[this.nextCheckpointIndex] ?? {
        x: 1260,
        y: -490,
      };
    const desiredHeading = Math.atan2(activeCp.y - shipY, activeCp.x - shipX);
    const wave = Math.sin(this.time * 0.9 + shipX * 0.003) * 0.24;

    return {
      ...baseWind,
      angle: desiredHeading + wave,
      strength: clamp(1.28 + Math.cos(this.time * 0.7) * 0.2, 1.08, 1.48),
      regionName: `${this.sectorName} (${this.nextCheckpointIndex}/${this.orbitalCheckpoints.length})`,
    };
  }

  /**
   * Advance orbiting moons, apply planetary gravitational pull + tangential slingshot assist,
   * enforce planet/moon collisions, and track sequential orbital checkpoint captures.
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

    // 1. Advance orbiting moons around their host planets.
    for (const m of this.moons) {
      const host = this.planets[m.planetIndex];
      m.angle = normalizeAngle(m.angle + m.speed * dt);
      m.x = host.x + Math.cos(m.angle) * m.orbitRadius;
      m.y = host.y + Math.sin(m.angle) * m.orbitRadius;
      m.vx = -Math.sin(m.angle) * m.orbitRadius * m.speed;
      m.vy = Math.cos(m.angle) * m.orbitRadius * m.speed;
    }

    // 2. Apply planetary gravitational pull + tangential orbital slingshot acceleration.
    let activePlanetName = null;
    let maxPullPct = 0;
    let slingshotBoostActive = false;
    let pullDirX = 0;
    let pullDirY = 0;
    let activePlanetRef = null;

    for (const p of this.planets) {
      const toPX = p.x - ship.x;
      const toPY = p.y - ship.y;
      const dist = Math.hypot(toPX, toPY);
      if (dist > p.gravityWellRadius) {
        continue;
      }

      const rx = dist > 0.0001 ? toPX / dist : 1;
      const ry = dist > 0.0001 ? toPY / dist : 0;
      const taper = clamp((p.gravityWellRadius - dist) / 90, 0, 1);
      const rawAccel = p.gravityConstant / (dist * dist + 14000);
      const accel = Math.min(p.maxGravityAccel, rawAccel * taper);

      ship.vx += rx * accel * dt;
      ship.vy += ry * accel * dt;

      // Slingshot orbital assist when ship velocity is largely perpendicular (tangential) to planet radius!
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 4) {
        const vxUnit = ship.vx / speed;
        const vyUnit = ship.vy / speed;
        const radialAlignment = Math.abs(vxUnit * rx + vyUnit * ry);
        const tangentialFactor = clamp(1 - radialAlignment, 0, 1);

        if (tangentialFactor >= 0.35 && taper > 0.15) {
          const boostMag = p.slingshotAssist * tangentialFactor * taper;
          ship.vx += vxUnit * boostMag * dt;
          ship.vy += vyUnit * boostMag * dt;
          slingshotBoostActive = true;
        }
      }

      const pct = Math.round(clamp((accel / p.maxGravityAccel) * 100, 0, 100));
      if (pct >= maxPullPct) {
        maxPullPct = pct;
        activePlanetName = p.name;
        pullDirX = rx;
        pullDirY = ry;
        activePlanetRef = p;
      }
    }

    // 3. Solid Planet & Moon collision resolution.
    let collided = false;
    for (const body of [...this.planets, ...this.moons]) {
      const dx = ship.x - body.x;
      const dy = ship.y - body.y;
      const minDist = ship.collisionRadius + body.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) {
        continue;
      }
      const dist = Math.sqrt(distSq);
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const overlap = minDist - dist;
      if (ship.resolveCollision(body, nx, ny, overlap)) {
        collided = true;
      }
    }

    // 4. Track sequential Orbital Checkpoints along slingshot arcs.
    let checkpointCleared = null;
    for (let i = 0; i < this.orbitalCheckpoints.length; i += 1) {
      const cp = this.orbitalCheckpoints[i];
      if (i === this.nextCheckpointIndex && !cp.cleared) {
        const dist = Math.hypot(ship.x - cp.x, ship.y - cp.y);
        if (dist <= cp.radius + ship.collisionRadius) {
          cp.cleared = true;
          this.nextCheckpointIndex += 1;
          checkpointCleared = cp;
          ship.sail.addCredits(50);
          ship.progression?.addResources({ navigationComponents: 4 }, 35);
        }
      }
    }

    // 5. Build telemetry & HUD warnings.
    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (activePlanetRef && Math.hypot(ship.x - activePlanetRef.x, ship.y - activePlanetRef.y) < activePlanetRef.radius + 52) {
      warningLevel = "danger";
      warningMessage = `COLLISION PROXIMITY: ${activePlanetRef.name.toUpperCase()} — SLINGSHOT OUTWARD`;
      warningKind = "sling_danger";
    } else if (checkpointCleared) {
      warningLevel = "boost";
      warningMessage = `${checkpointCleared.name.toUpperCase()} CLEARED (${this.nextCheckpointIndex}/${this.orbitalCheckpoints.length})`;
      warningKind = "sling_boost";
    } else if (slingshotBoostActive) {
      warningLevel = "boost";
      warningMessage = `GRAVITY SLINGSHOT ASSIST (${activePlanetName?.toUpperCase() || "ORBIT"}) · +SPEED`;
      warningKind = "sling_boost";
    } else if (maxPullPct >= 15) {
      warningLevel = "caution";
      warningMessage = `${activePlanetName?.toUpperCase() || "PLANET"} GRAVITY WELL (${maxPullPct}% PULL)`;
      warningKind = "sling_caution";
    }

    this.lastTelemetry = {
      active: true,
      checkpointsCleared: this.nextCheckpointIndex,
      checkpointsTotal: this.orbitalCheckpoints.length,
      activePlanetName,
      gravityPullPct: maxPullPct,
      slingshotBoostActive,
      pullDirX,
      pullDirY,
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
   * Render multiple gravity wells, orbital trajectory arcs, planets, orbiting moons,
   * orbital checkpoints, and ship gravity-assist vectors.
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

    // 1. Slingshot Route Trajectory Curve connecting checkpoints.
    if (this.orbitalCheckpoints.length >= 2) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      this.orbitalCheckpoints.forEach((cp, idx) => {
        const cx = halfW + (cp.x - camera.x);
        const cy = halfH + (cp.y - camera.y);
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Planets & Gravitational Field Wells.
    for (const p of this.planets) {
      const px = halfW + (p.x - camera.x);
      const py = halfH + (p.y - camera.y);
      if (
        px < -p.gravityWellRadius - 30 ||
        px > viewport.width + p.gravityWellRadius + 30 ||
        py < -p.gravityWellRadius - 30 ||
        py > viewport.height + p.gravityWellRadius + 30
      ) {
        continue;
      }

      const wellGrad = ctx.createRadialGradient(
        px,
        py,
        p.radius,
        px,
        py,
        p.gravityWellRadius
      );
      wellGrad.addColorStop(0, p.ringColor);
      wellGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = wellGrad;
      ctx.beginPath();
      ctx.arc(px, py, p.gravityWellRadius, 0, Math.PI * 2);
      ctx.fill();

      // Concentric orbital gravity field indicators.
      for (const ratio of [0.58, 0.8, 1.0]) {
        ctx.strokeStyle = p.ringColor;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(px, py, p.gravityWellRadius * ratio, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Planet Body.
      const bGrad = ctx.createRadialGradient(
        px - p.radius * 0.3,
        py - p.radius * 0.3,
        6,
        px,
        py,
        p.radius
      );
      bGrad.addColorStop(0, p.colorTop);
      bGrad.addColorStop(1, p.colorBottom);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Orbiting Moons.
    for (const m of this.moons) {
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
      ctx.fillStyle = m.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(mx, my, m.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Sequential Orbital Slingshot Checkpoints.
    for (let i = 0; i < this.orbitalCheckpoints.length; i += 1) {
      const cp = this.orbitalCheckpoints[i];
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
      const isActive = i === this.nextCheckpointIndex;
      ctx.strokeStyle = cp.cleared
        ? "rgba(52, 211, 153, 0.78)"
        : isActive
          ? "rgba(250, 204, 21, 0.94)"
          : "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = isActive ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, cp.radius, t * 0.6, t * 0.6 + Math.PI * 1.65);
      ctx.stroke();
    }

    // 5. Ship Gravity Pull & Slingshot Assist Vector Indicator.
    if (this.lastTelemetry.activePlanetName && this.lastTelemetry.gravityPullPct >= 10) {
      const sx = halfW + (ship.x - camera.x);
      const sy = halfH + (ship.y - camera.y);
      const len = 28 + this.lastTelemetry.gravityPullPct * 0.45;
      ctx.strokeStyle = this.lastTelemetry.slingshotBoostActive
        ? "rgba(52, 211, 153, 0.9)"
        : "rgba(250, 204, 21, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(
        sx + this.lastTelemetry.pullDirX * len,
        sy + this.lastTelemetry.pullDirY * len
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }
}
