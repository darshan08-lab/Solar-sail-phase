import { clamp } from "../utils/math.js";

/**
 * Simulates Phase 21 "The Space Debris Field":
 * - Abandoned spacecraft graveyard with derelict carrier hulks and broken satellites
 * - Dense moving wreckage obstacles with varied shapes, tumbling spin, and collision spark bursts
 * - Strong responsive solar wind gusts enabling quick directional changes
 * - Optional collectible energy cells granting capacitor energy, credits, resources, and XP
 */
export class DebrisFieldSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Kessler Graveyard";
    this.graveyardHulks = [];
    this.wreckageObstacles = [];
    this.energyCells = [];
    this.collisionSparks = [];
    this.cellsCollected = 0;
    this.collisionHits = 0;
    this._pickupBannerTimer = 0;
    this._impactBannerTimer = 0;
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      cellsCollected: 0,
      cellsTotal: 0,
      collisionHits: 0,
      nearWreckage: false,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and populate the Space Debris Field, or disable it cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.cellsCollected = 0;
    this.collisionHits = 0;
    this._pickupBannerTimer = 0;
    this._impactBannerTimer = 0;
    this.collisionSparks = [];

    if (!config) {
      this.active = false;
      this.graveyardHulks = [];
      this.wreckageObstacles = [];
      this.energyCells = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Kessler Graveyard";

    // Large broken derelict spacecraft hulks framing graveyard sectors.
    this.graveyardHulks = [
      { name: "Freighter Husk", x: -40, y: -190, radius: 58, rotation: 0.4 },
      { name: "Relay Wreckage", x: 310, y: 170, radius: 62, rotation: -0.7 },
      { name: "Cruiser Stern", x: 640, y: -340, radius: 60, rotation: 1.1 },
      { name: "Colony Barge Ruins", x: 820, y: 20, radius: 64, rotation: -0.3 },
    ];

    // Dense moving satellites, broken solar arrays, hull girders, and booster casings.
    this.wreckageObstacles = [
      { name: "Broken Recon Sat", kind: "satellite", x: -160, y: 25, baseVx: 14, baseVy: -20, radius: 19, phase: 0.2 },
      { name: "Severed Truss", kind: "girder", x: -45, y: 95, baseVx: -18, baseVy: 15, radius: 22, phase: 1.0 },
      { name: "Torn Solar Wing", kind: "wing", x: 65, y: -45, baseVx: 16, baseVy: 22, radius: 21, phase: 1.9 },
      { name: "Comms Dish Wreck", kind: "satellite", x: 145, y: 135, baseVx: -15, baseVy: -21, radius: 20, phase: 2.8 },
      { name: "Spent Booster Core", kind: "booster", x: 225, y: -145, baseVx: 20, baseVy: 14, radius: 24, phase: 0.6 },
      { name: "Reactor Baffle", kind: "girder", x: 295, y: -10, baseVx: -19, baseVy: 18, radius: 22, phase: 3.5 },
      { name: "Decommissioned Probe", kind: "satellite", x: 385, y: -230, baseVx: 15, baseVy: 24, radius: 18, phase: 4.1 },
      { name: "Hull Bulkhead Plate", kind: "wing", x: 430, y: 55, baseVx: -21, baseVy: -16, radius: 23, phase: 2.3 },
      { name: "Twisted Cargo Pod", kind: "booster", x: 515, y: -115, baseVx: 18, baseVy: -22, radius: 22, phase: 1.4 },
      { name: "Derelict Sensor Boom", kind: "girder", x: 585, y: 120, baseVx: -16, baseVy: 20, radius: 20, phase: 4.8 },
      { name: "Crashed Lander Shell", kind: "booster", x: 675, y: -160, baseVx: 22, baseVy: 16, radius: 25, phase: 0.9 },
      { name: "Shattered Gyro Ring", kind: "satellite", x: 735, y: -290, baseVx: -18, baseVy: 21, radius: 19, phase: 3.1 },
      { name: "Solar Panel Slab", kind: "wing", x: 790, y: -125, baseVx: 17, baseVy: -19, radius: 21, phase: 5.2 },
      { name: "Split Thruster Bell", kind: "booster", x: 870, y: -355, baseVx: -20, baseVy: 17, radius: 23, phase: 2.1 },
      { name: "Dead Weather Sat", kind: "satellite", x: 935, y: -230, baseVx: 16, baseVy: -22, radius: 18, phase: 3.9 },
      { name: "Corridor Girder", kind: "girder", x: 990, y: -515, baseVx: -15, baseVy: 19, radius: 21, phase: 1.6 },
      { name: "Outer Scrap Raft", kind: "wing", x: 185, y: 245, baseVx: 19, baseVy: -15, radius: 22, phase: 4.4 },
      { name: "Graveyard Beacon Wreck", kind: "satellite", x: 545, y: -265, baseVx: -17, baseVy: -18, radius: 20, phase: 0.4 },
    ].map((w, idx) => ({
      ...w,
      originX: w.x,
      originY: w.y,
      vx: w.baseVx,
      vy: w.baseVy,
      rotation: idx * 0.5,
      spin: (idx % 2 === 0 ? 1 : -1) * (0.9 + (idx % 4) * 0.32),
    }));

    // Optional glowing Energy Cells tucked along alternate wreckage lanes.
    this.energyCells = [
      { id: "cell-0", x: -120, y: -75, radius: 15, collected: false, pulsePhase: 0.2 },
      { id: "cell-1", x: 130, y: 55, radius: 15, collected: false, pulsePhase: 1.3 },
      { id: "cell-2", x: 350, y: -120, radius: 15, collected: false, pulsePhase: 2.4 },
      { id: "cell-3", x: 560, y: 25, radius: 15, collected: false, pulsePhase: 3.5 },
      { id: "cell-4", x: 740, y: -205, radius: 15, collected: false, pulsePhase: 4.6 },
      { id: "cell-5", x: 910, y: -395, radius: 15, collected: false, pulsePhase: 5.4 },
    ];

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      cellsTotal: this.energyCells.length,
    };
  }

  /**
   * Supply brisk, high-response solar wind currents across wreckage gaps for sharp maneuvering.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applyGraveyardWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const corridorShift = Math.sin(shipX * 0.0042 + this.time * 0.85) * 0.38;
    const strength = clamp(1.62 + Math.cos(shipY * 0.005 + this.time * 1.1) * 0.26, 1.38, 1.9);

    return {
      ...baseWind,
      angle: -0.42 + corridorShift,
      strength,
      regionName: this.sectorName,
      quickResponse: true,
    };
  }

  /**
   * Advance moving wreckage, collect optional energy cells, resolve collisions, and spawn sparks.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   collectedCells: number,
   *   telemetry: object
   * }}
   */
  update(dt, ship) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        collectedCells: 0,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;
    this._pickupBannerTimer = Math.max(0, this._pickupBannerTimer - dt);
    this._impactBannerTimer = Math.max(0, this._impactBannerTimer - dt);

    // 1. Update collision spark particles.
    for (let i = this.collisionSparks.length - 1; i >= 0; i -= 1) {
      const sp = this.collisionSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) {
        this.collisionSparks.splice(i, 1);
      }
    }

    // 2. Advance moving wreckage obstacles.
    let nearWreckage = false;
    for (const w of this.wreckageObstacles) {
      const wave = Math.sin(this.time * 0.9 + w.phase);
      const deriv = Math.cos(this.time * 0.9 + w.phase) * 0.9;
      w.x = w.originX + w.baseVx * wave * 4.2;
      w.y = w.originY + w.baseVy * wave * 4.2;
      w.vx = w.baseVx * deriv * 4.2;
      w.vy = w.baseVy * deriv * 4.2;
      w.rotation += w.spin * dt;

      if (Math.hypot(ship.x - w.x, ship.y - w.y) < w.radius + 75) {
        nearWreckage = true;
      }
    }

    // 3. Collect optional energy cells along the route.
    let collectedNow = 0;
    for (const cell of this.energyCells) {
      if (cell.collected) {
        continue;
      }
      const dist = Math.hypot(ship.x - cell.x, ship.y - cell.y);
      if (dist <= cell.radius + ship.collisionRadius + 16) {
        cell.collected = true;
        collectedNow += 1;
        this.cellsCollected += 1;
        this._pickupBannerTimer = 2.6;

        ship.energy = clamp(ship.energy + 22, 0, 100);
        ship.sail.addCredits(30);
        ship.progression.addResources({ metalFragments: 4, repairMaterials: 2 }, 15);
        this._spawnSparks(cell.x, cell.y, "#34d399", 8);
      }
    }

    // 4. Resolve collisions with moving wreckage & derelict hulks.
    let collided = false;
    for (const obs of [...this.wreckageObstacles, ...this.graveyardHulks]) {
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
        this.collisionHits += 1;
        this._impactBannerTimer = 2.0;
        const hitX = ship.x - nx * ship.collisionRadius;
        const hitY = ship.y - ny * ship.collisionRadius;
        this._spawnSparks(hitX, hitY, "#fb923c", 10);
      }
    }

    // 5. Build warning & feedback telemetry.
    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (this._impactBannerTimer > 0) {
      warningLevel = "danger";
      warningMessage = "WRECKAGE IMPACT — RE-TRIM SAIL & AVOID DEBRIS";
      warningKind = "debris_danger";
    } else if (this._pickupBannerTimer > 0) {
      warningLevel = "pickup";
      warningMessage = `ENERGY CELL SALVAGED (+22 ENERGY · +30 CR · ${this.cellsCollected}/${this.energyCells.length})`;
      warningKind = "debris_pickup";
    } else if (nearWreckage) {
      warningLevel = "caution";
      warningMessage = "DENSE WRECKAGE AHEAD — ADJUST SAIL ANGLE";
      warningKind = "mag_caution";
    }

    this.lastTelemetry = {
      active: true,
      cellsCollected: this.cellsCollected,
      cellsTotal: this.energyCells.length,
      collisionHits: this.collisionHits,
      nearWreckage,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      collectedCells: collectedNow,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render abandoned hulks, broken satellites, moving wreckage, collectible energy cells, and impact sparks.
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

    // 1. Derelict carrier hulks & ruins.
    for (const hulk of this.graveyardHulks) {
      const hx = halfW + (hulk.x - camera.x);
      const hy = halfH + (hulk.y - camera.y);
      if (
        hx < -hulk.radius - 30 ||
        hx > viewport.width + hulk.radius + 30 ||
        hy < -hulk.radius - 30 ||
        hy > viewport.height + hulk.radius + 30
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(hulk.rotation);
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-hulk.radius, -hulk.radius * 0.45);
      ctx.lineTo(hulk.radius * 0.8, -hulk.radius * 0.3);
      ctx.lineTo(hulk.radius, hulk.radius * 0.25);
      ctx.lineTo(-hulk.radius * 0.65, hulk.radius * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Collectible Optional Energy Cells.
    for (const cell of this.energyCells) {
      if (cell.collected) {
        continue;
      }
      const cx = halfW + (cell.x - camera.x);
      const cy = halfH + (cell.y - camera.y);
      if (
        cx < -30 ||
        cx > viewport.width + 30 ||
        cy < -30 ||
        cy > viewport.height + 30
      ) {
        continue;
      }
      const pulse = reducedMotion ? 1 : 1 + 0.16 * Math.sin(t * 4.5 + cell.pulsePhase);
      const cGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell.radius * 1.8 * pulse);
      cGrad.addColorStop(0, "#ecfdf5");
      cGrad.addColorStop(0.45, "rgba(52, 211, 153, 0.82)");
      cGrad.addColorStop(1, "rgba(52, 211, 153, 0)");
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, cell.radius * 1.8 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#6ee7b7";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, cell.radius * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Moving satellites & broken wreckage pieces.
    for (const w of this.wreckageObstacles) {
      const wx = halfW + (w.x - camera.x);
      const wy = halfH + (w.y - camera.y);
      if (
        wx < -w.radius - 20 ||
        wx > viewport.width + w.radius + 20 ||
        wy < -w.radius - 20 ||
        wy > viewport.height + w.radius + 20
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(w.rotation);
      ctx.fillStyle = w.kind === "satellite" ? "#475569" : "#57534e";
      ctx.strokeStyle = w.kind === "wing" ? "#38bdf8" : "#f59e0b";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-w.radius, -w.radius * 0.42);
      ctx.lineTo(w.radius * 0.85, -w.radius * 0.6);
      ctx.lineTo(w.radius, w.radius * 0.4);
      ctx.lineTo(-w.radius * 0.7, w.radius * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Collision / salvage spark bursts.
    for (const sp of this.collisionSparks) {
      const sx = halfW + (sp.x - camera.x);
      const sy = halfH + (sp.y - camera.y);
      ctx.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  _spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const ang = (i / count) * Math.PI * 2 + (this.time % 1);
      const speed = 45 + (i % 4) * 28;
      this.collisionSparks.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 0.55,
        maxLife: 0.55,
        size: 2.2 + (i % 2) * 1.1,
        color,
      });
    }
  }
}
