import { clamp } from "../utils/math.js";

/**
 * Simulates a massive Black Hole singularity, gravitational pull physics,
 * orbiting accretion obstacles, localized tidal shear danger pockets,
 * gravitational lensing/distortion visuals, and proximity warnings.
 */
export class BlackHoleSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.blackHole = this._createDefaultBlackHole();
    this.dangerPockets = [];
    this.orbitObstacles = [];
    this.lastTelemetry = this._emptyTelemetry();
  }

  _createDefaultBlackHole() {
    return {
      name: "Gargantua Singularity",
      x: 240,
      y: -180,
      eventHorizonRadius: 72,
      dangerZoneRadius: 220,
      gravityWellRadius: 780,
      gravityConstant: 4000000,
      softeningSq: 28000,
      maxGravityAccel: 72,
      accretionTilt: -0.34,
    };
  }

  _emptyTelemetry() {
    return {
      active: false,
      distToCenter: Infinity,
      distanceKm: 0,
      gravityAccel: 0,
      gravityPullPct: 0,
      inGravityWell: false,
      inDangerZone: false,
      hitEventHorizon: false,
      inPocketName: null,
      pullDirX: 0,
      pullDirY: 0,
      warningLevel: "nominal",
      warningMessage: null,
    };
  }

  /**
   * Enable and configure the black hole encounter, or disable it cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    if (!config) {
      this.active = false;
      this.dangerPockets = [];
      this.orbitObstacles = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.blackHole = {
      ...this._createDefaultBlackHole(),
      ...config,
    };

    const bx = this.blackHole.x;
    const by = this.blackHole.y;

    this.dangerPockets = [
      {
        name: "Tidal Shear Eddy North",
        x: bx - 170,
        y: by - 310,
        radius: 112,
        pullAccel: 26,
        hullDps: 3.4,
        sailDps: 4.0,
        energyDrain: 9,
      },
      {
        name: "Gravitational Pinch South",
        x: bx + 110,
        y: by + 325,
        radius: 118,
        pullAccel: 28,
        hullDps: 3.6,
        sailDps: 4.2,
        energyDrain: 10,
      },
      {
        name: "Singularity Wake",
        x: bx + 365,
        y: by - 45,
        radius: 105,
        pullAccel: 24,
        hullDps: 3.2,
        sailDps: 3.8,
        energyDrain: 8,
      },
    ];

    // Unique orbiting accretion shards revolving smoothly around the singularity.
    const specs = [
      { orbitRadius: 245, angle: 0.4, speed: 0.42, radius: 19, kind: "accretion_shard" },
      { orbitRadius: 265, angle: 2.6, speed: 0.39, radius: 22, kind: "accretion_shard" },
      { orbitRadius: 315, angle: 4.5, speed: 0.32, radius: 24, kind: "dense_core" },
      { orbitRadius: 345, angle: 1.5, speed: 0.29, radius: 20, kind: "accretion_shard" },
      { orbitRadius: 410, angle: 5.4, speed: 0.24, radius: 25, kind: "dense_core" },
      { orbitRadius: 440, angle: 3.3, speed: 0.22, radius: 21, kind: "accretion_shard" },
      { orbitRadius: 510, angle: 0.9, speed: 0.18, radius: 26, kind: "dense_core" },
      { orbitRadius: 545, angle: 2.2, speed: 0.16, radius: 20, kind: "accretion_shard" },
      { orbitRadius: 615, angle: 4.1, speed: 0.13, radius: 23, kind: "dense_core" },
      { orbitRadius: 650, angle: 5.8, speed: 0.12, radius: 19, kind: "accretion_shard" },
    ];

    this.orbitObstacles = specs.map((spec, idx) => {
      const ox = bx + Math.cos(spec.angle) * spec.orbitRadius;
      const oy = by + Math.sin(spec.angle) * spec.orbitRadius;
      return {
        id: `bh-obs-${idx}`,
        name: spec.kind === "dense_core" ? "Captured Moonlet" : "Accretion Shard",
        kind: spec.kind,
        orbitRadius: spec.orbitRadius,
        orbitAngle: spec.angle,
        orbitSpeed: spec.speed,
        x: ox,
        y: oy,
        vx: -Math.sin(spec.angle) * spec.orbitRadius * spec.speed,
        vy: Math.cos(spec.angle) * spec.orbitRadius * spec.speed,
        radius: spec.radius,
        rotation: spec.angle * 1.4,
        spin: (idx % 2 === 0 ? 1 : -1) * (0.7 + (idx % 3) * 0.35),
      };
    });

    this.lastTelemetry = this._emptyTelemetry();
    this.lastTelemetry.active = true;
  }

  /**
   * Advance orbiting obstacles, apply gravitational pull, danger zones, and collisions.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   active: boolean,
   *   telemetry: object,
   *   collided: boolean,
   *   hitEventHorizon: boolean
   * }}
   */
  update(dt, ship) {
    if (!this.active) {
      return {
        active: false,
        telemetry: this.lastTelemetry,
        collided: false,
        hitEventHorizon: false,
      };
    }

    this.time += dt;
    const bh = this.blackHole;

    // 1. Advance orbiting accretion obstacles along their orbital rings.
    for (const obs of this.orbitObstacles) {
      obs.orbitAngle += obs.orbitSpeed * dt;
      obs.rotation += obs.spin * dt;
      obs.x = bh.x + Math.cos(obs.orbitAngle) * obs.orbitRadius;
      obs.y = bh.y + Math.sin(obs.orbitAngle) * obs.orbitRadius;
      obs.vx = -Math.sin(obs.orbitAngle) * obs.orbitRadius * obs.orbitSpeed;
      obs.vy = Math.cos(obs.orbitAngle) * obs.orbitRadius * obs.orbitSpeed;
    }

    // 2. Compute gravitational pull toward black hole singularity.
    const toHoleX = bh.x - ship.x;
    const toHoleY = bh.y - ship.y;
    const dist = Math.hypot(toHoleX, toHoleY);
    const pullDirX = dist > 0.0001 ? toHoleX / dist : 1;
    const pullDirY = dist > 0.0001 ? toHoleY / dist : 0;

    const inGravityWell = dist <= bh.gravityWellRadius;
    const inDangerZone = dist <= bh.dangerZoneRadius;
    let gravityAccel = 0;

    if (inGravityWell) {
      const edgeTaper = clamp((bh.gravityWellRadius - dist) / 140, 0, 1);
      const rawAccel =
        bh.gravityConstant / (dist * dist + bh.softeningSq);
      gravityAccel = Math.min(bh.maxGravityAccel, rawAccel * edgeTaper);

      ship.vx += pullDirX * gravityAccel * dt;
      ship.vy += pullDirY * gravityAccel * dt;

      // Inner danger zone introduces tidal angular torque & continuous hull/sail strain.
      if (inDangerZone) {
        const depth = clamp(
          1 - (dist - bh.eventHorizonRadius) /
            Math.max(1, bh.dangerZoneRadius - bh.eventHorizonRadius),
          0,
          1
        );
        const tidalShearTorque = Math.sin(this.time * 2.4) * (0.28 + depth * 0.45);
        ship.rotation += tidalShearTorque * dt;

        const sailFactor = ship.sail.isDeployed ? 1.15 : 0.45;
        ship.energy = Math.max(0, ship.energy - (6 + depth * 8) * dt);
        ship.applyHullDamage((3.5 + depth * 6.5) * dt);
        ship.sail.applyDamage((3.0 + depth * 5.0) * sailFactor * dt);
      }
    }

    // 3. Apply secondary localized gravitational danger pockets.
    let inPocketName = null;
    for (const pocket of this.dangerPockets) {
      const pdx = pocket.x - ship.x;
      const pdy = pocket.y - ship.y;
      const pdist = Math.hypot(pdx, pdy);
      if (pdist < pocket.radius) {
        inPocketName = pocket.name;
        const pNormX = pdist > 0.0001 ? pdx / pdist : 1;
        const pNormY = pdist > 0.0001 ? pdy / pdist : 0;
        const strength = 1 - (pdist / pocket.radius) * 0.4;
        ship.vx += pNormX * pocket.pullAccel * strength * dt;
        ship.vy += pNormY * pocket.pullAccel * strength * dt;
        ship.energy = Math.max(0, ship.energy - pocket.energyDrain * dt);
        const sailMul = ship.sail.isDeployed ? 1 : 0.4;
        ship.applyHullDamage(pocket.hullDps * dt);
        ship.sail.applyDamage(pocket.sailDps * sailMul * dt);
      }
    }

    // 4. Resolve orbiting obstacle collisions.
    let collided = false;
    for (const obs of this.orbitObstacles) {
      const dx = ship.x - obs.x;
      const dy = ship.y - obs.y;
      const minDist = ship.collisionRadius + obs.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) {
        continue;
      }

      const cdist = Math.sqrt(distSq);
      const nx = cdist > 0.0001 ? dx / cdist : 1;
      const ny = cdist > 0.0001 ? dy / cdist : 0;
      const overlap = minDist - cdist;
      if (ship.resolveCollision(obs, nx, ny, overlap)) {
        collided = true;
      }
    }

    // 5. Event Horizon critical boundary enforcement & crush damage.
    let hitEventHorizon = false;
    const minHorizonDist = bh.eventHorizonRadius + ship.collisionRadius;
    if (dist < minHorizonDist) {
      hitEventHorizon = true;
      collided = true;
      const outX = -pullDirX;
      const outY = -pullDirY;
      ship.x = bh.x + outX * (minHorizonDist + 8);
      ship.y = bh.y + outY * (minHorizonDist + 8);
      ship.vx = outX * 72;
      ship.vy = outY * 72;
      ship.applyHullDamage(34);
      ship.sail.applyDamage(18);
    }

    // 6. Compute warning indicator levels for HUD and renderer.
    const gravityPullPct = Math.round(
      clamp((gravityAccel / bh.maxGravityAccel) * 100, 0, 100)
    );
    let warningLevel = "nominal";
    let warningMessage = null;

    if (hitEventHorizon || dist <= bh.eventHorizonRadius + 48) {
      warningLevel = "critical";
      warningMessage = `EVENT HORIZON CRITICAL · ${gravityPullPct}% GRAVITY PULL`;
    } else if (inDangerZone) {
      warningLevel = "danger";
      warningMessage = `GRAVITY DANGER ZONE · ${gravityPullPct}% PULL — ANGLE SAIL OUTWARD`;
    } else if (inPocketName) {
      warningLevel = "danger";
      warningMessage = `TIDAL ANOMALY: ${inPocketName.toUpperCase()}`;
    } else if (gravityPullPct >= 18) {
      warningLevel = "caution";
      warningMessage = `BLACK HOLE GRAVITY WELL · ${gravityPullPct}% PULL`;
    }

    this.lastTelemetry = {
      active: true,
      distToCenter: dist,
      distanceKm: Math.round(Math.max(0, (dist - bh.eventHorizonRadius) * 3.8)),
      gravityAccel: Number(gravityAccel.toFixed(2)),
      gravityPullPct,
      inGravityWell,
      inDangerZone,
      hitEventHorizon,
      inPocketName,
      pullDirX,
      pullDirY,
      warningLevel,
      warningMessage,
    };

    return {
      active: true,
      telemetry: this.lastTelemetry,
      collided,
      hitEventHorizon,
    };
  }

  /**
   * Render gravitational lensing distortion rings, accretion disk, danger zones,
   * orbiting obstacles, and ship gravity-pull warning overlays.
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

    const bh = this.blackHole;
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    const sx = halfW + (bh.x - camera.x);
    const sy = halfH + (bh.y - camera.y);
    const t = reducedMotion ? 0 : this.time;

    ctx.save();

    // Gravitational Well outer distortion boundary ring.
    const wellGrad = ctx.createRadialGradient(
      sx,
      sy,
      bh.eventHorizonRadius * 0.8,
      sx,
      sy,
      bh.gravityWellRadius
    );
    wellGrad.addColorStop(0, "rgba(6, 2, 16, 0.92)");
    wellGrad.addColorStop(0.24, "rgba(88, 28, 135, 0.24)");
    wellGrad.addColorStop(0.55, "rgba(124, 58, 237, 0.08)");
    wellGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = wellGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, bh.gravityWellRadius, 0, Math.PI * 2);
    ctx.fill();

    // Secondary gravitational shear pockets.
    for (const pocket of this.dangerPockets) {
      const px = halfW + (pocket.x - camera.x);
      const py = halfH + (pocket.y - camera.y);
      if (
        px < -pocket.radius - 30 ||
        px > viewport.width + pocket.radius + 30 ||
        py < -pocket.radius - 30 ||
        py > viewport.height + pocket.radius + 30
      ) {
        continue;
      }
      const pGrad = ctx.createRadialGradient(px, py, 10, px, py, pocket.radius);
      pGrad.addColorStop(0, "rgba(168, 85, 247, 0.28)");
      pGrad.addColorStop(0.7, "rgba(239, 68, 68, 0.14)");
      pGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, pocket.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(244, 114, 182, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(px, py, pocket.radius, t * 0.4, t * 0.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Outer Gravity Well dashed perimeter.
    ctx.strokeStyle = "rgba(167, 139, 250, 0.28)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(sx, sy, bh.gravityWellRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Gravitational Lensing / Warped Light Distortion Rings around the black hole.
    for (let ring = 0; ring < 4; ring += 1) {
      const baseR = bh.eventHorizonRadius + 34 + ring * 44;
      const pulse = reducedMotion ? 0 : Math.sin(t * 2.1 + ring * 1.3) * 6;
      const startAng = t * (0.45 - ring * 0.08) + ring * 1.1;
      ctx.strokeStyle =
        ring < 2
          ? "rgba(251, 191, 36, 0.34)"
          : "rgba(192, 132, 252, 0.26)";
      ctx.lineWidth = ring === 0 ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, baseR + pulse, startAng, startAng + Math.PI * 1.45);
      ctx.stroke();
    }

    // Gravitational Danger Zone warning ring.
    const dangerPulse = reducedMotion ? 0.65 : 0.48 + 0.28 * Math.sin(t * 4.5);
    ctx.strokeStyle = `rgba(248, 113, 113, ${dangerPulse.toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, bh.dangerZoneRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Swirling Accretion Disk (tilted relativistic plasma rings).
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(bh.accretionTilt);
    for (let layer = 0; layer < 3; layer += 1) {
      const rx = bh.eventHorizonRadius * (1.85 + layer * 0.48);
      const ry = bh.eventHorizonRadius * (0.58 + layer * 0.16);
      ctx.strokeStyle =
        layer === 0
          ? "rgba(255, 224, 130, 0.78)"
          : layer === 1
            ? "rgba(251, 146, 60, 0.48)"
            : "rgba(168, 85, 247, 0.35)";
      ctx.lineWidth = 5 - layer * 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Photon Sphere Halo & Event Horizon Pitch-Black Void.
    ctx.strokeStyle = "rgba(255, 232, 163, 0.88)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(sx, sy, bh.eventHorizonRadius + 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#010104";
    ctx.beginPath();
    ctx.arc(sx, sy, bh.eventHorizonRadius, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting Accretion Shard Obstacles + subtle orbital path guides.
    for (const obs of this.orbitObstacles) {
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
      ctx.rotate(obs.rotation);
      ctx.fillStyle = obs.kind === "dense_core" ? "#4c3f59" : "#64504a";
      ctx.strokeStyle = obs.kind === "dense_core" ? "#c084fc" : "#fb923c";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const sides = 7;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const jitter = i % 2 === 0 ? 1 : 0.78;
        const px = Math.cos(a) * obs.radius * jitter;
        const py = Math.sin(a) * obs.radius * jitter;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Ship Gravitational Pull Vector Indicator & Danger Vignette Distortion.
    if (this.lastTelemetry.inGravityWell && this.lastTelemetry.gravityPullPct >= 10) {
      const shipScreenX = halfW + (ship.x - camera.x);
      const shipScreenY = halfH + (ship.y - camera.y);
      const pullLen = 28 + this.lastTelemetry.gravityPullPct * 0.52;
      const tipX = shipScreenX + this.lastTelemetry.pullDirX * pullLen;
      const tipY = shipScreenY + this.lastTelemetry.pullDirY * pullLen;

      const warnColor =
        this.lastTelemetry.warningLevel === "critical" ||
        this.lastTelemetry.warningLevel === "danger"
          ? "rgba(248, 113, 113, 0.88)"
          : "rgba(250, 204, 21, 0.76)";

      ctx.strokeStyle = warnColor;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(shipScreenX, shipScreenY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tidal distortion ring pulsing around ship when inside danger zone.
      if (this.lastTelemetry.inDangerZone || this.lastTelemetry.inPocketName) {
        const vigGrad = ctx.createRadialGradient(
          halfW,
          halfH,
          Math.min(viewport.width, viewport.height) * 0.28,
          halfW,
          halfH,
          Math.max(viewport.width, viewport.height) * 0.72
        );
        vigGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
        vigGrad.addColorStop(1, "rgba(153, 27, 27, 0.34)");
        ctx.fillStyle = vigGrad;
        ctx.fillRect(0, 0, viewport.width, viewport.height);
      }
    }

    ctx.restore();
  }
}
