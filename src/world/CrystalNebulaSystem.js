import { clamp } from "../utils/math.js";

/**
 * Simulates Phase 25 "The Crystal Nebula":
 * - Colourful multi-hue nebula clouds with giant floating crystal formations & reflective space particles
 * - Reflected solar wind currents deflected off prism faces to steer around crystal corridors
 * - Rotating razor-edged crystal obstacles
 * - 5 collectible rare Energy Crystals granting energy, credits, research, and shimmer bursts
 */
export class CrystalNebulaSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Prism Nebula";
    this.nebulaClouds = [];
    this.crystalFormations = [];
    this.rotatingCrystals = [];
    this.rareCrystals = [];
    this.reflectiveParticles = [];
    this.shimmerBursts = [];
    this.crystalsCollected = 0;
    this._pickupTimer = 0;
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      crystalsCollected: 0,
      crystalsTotal: 5,
      inReflectedStream: false,
      reflectionLabel: "Direct Wind",
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure The Crystal Nebula, or disable cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.crystalsCollected = 0;
    this._pickupTimer = 0;
    this.shimmerBursts = [];

    if (!config) {
      this.active = false;
      this.nebulaClouds = [];
      this.crystalFormations = [];
      this.rotatingCrystals = [];
      this.rareCrystals = [];
      this.reflectiveParticles = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Prism Nebula";

    // Colourful multi-layered cosmic clouds.
    this.nebulaClouds = [
      { x: -160, y: 20, radius: 340, color: "rgba(232, 121, 249, 0.16)" },
      { x: 180, y: -150, radius: 390, color: "rgba(34, 211, 238, 0.16)" },
      { x: 520, y: 40, radius: 370, color: "rgba(250, 204, 21, 0.13)" },
      { x: 820, y: -270, radius: 410, color: "rgba(52, 211, 153, 0.15)" },
      { x: 1080, y: -440, radius: 360, color: "rgba(168, 85, 247, 0.16)" },
    ];

    // Giant floating crystal formations that reflect local solar wind jets.
    this.crystalFormations = [
      { name: "Rose Quartz Monolith", x: -40, y: -120, radius: 48, reflectAngle: 0.45, color: "#f472b6", rotation: 0.3 },
      { name: "Azure Prism Cluster", x: 245, y: 110, radius: 52, reflectAngle: -0.95, color: "#22d3ee", rotation: -0.5 },
      { name: "Citrine Spire", x: 495, y: -230, radius: 50, reflectAngle: 0.55, color: "#facc15", rotation: 0.8 },
      { name: "Emerald Geode", x: 760, y: -15, radius: 54, reflectAngle: -0.82, color: "#34d399", rotation: -0.4 },
      { name: "Amethyst Bastion", x: 930, y: -395, radius: 49, reflectAngle: 0.35, color: "#c084fc", rotation: 1.1 },
    ];

    // Rotating crystal shard obstacles patrolling corridors.
    this.rotatingCrystals = [
      { name: "Spinning Prism Shard A", originX: 60, originY: 15, moveX: 14, moveY: 36, radius: 21, spin: 1.5, phase: 0.2 },
      { name: "Razor Crystal B", originX: 185, originY: -95, moveX: -18, moveY: 32, radius: 22, spin: -1.7, phase: 1.1 },
      { name: "Faceted Spinner C", originX: 355, y: -10, originY: -10, moveX: 16, moveY: -38, radius: 23, spin: 1.6, phase: 2.0 },
      { name: "Refraction Blade D", originX: 430, originY: -115, moveX: -20, moveY: 34, radius: 21, spin: -1.8, phase: 2.8 },
      { name: "Diamond Rotor E", originX: 605, originY: -145, moveX: 15, moveY: 40, radius: 24, spin: 1.9, phase: 0.7 },
      { name: "Quartz Sentinel F", originX: 695, originY: -255, moveX: -17, moveY: 35, radius: 22, spin: -1.5, phase: 3.6 },
      { name: "Prism Cutter G", originX: 855, originY: -185, moveX: 18, moveY: -36, radius: 23, spin: 1.8, phase: 4.3 },
      { name: "Opal Shard H", originX: 985, originY: -325, moveX: -16, moveY: 34, radius: 21, spin: -1.6, phase: 1.6 },
    ].map((c, idx) => ({
      ...c,
      x: c.originX,
      y: c.originY,
      vx: 0,
      vy: 0,
      rotation: idx * 0.7,
    }));

    // 5 Collectible Rare Energy Crystals along scenic routes.
    this.rareCrystals = [
      { id: "cry-0", name: "Solar Sapphire", x: -110, y: -35, radius: 17, collected: false, color: "#38bdf8", phase: 0.2 },
      { id: "cry-1", name: "Nebula Ruby", x: 145, y: 75, radius: 17, collected: false, color: "#fb7185", phase: 1.3 },
      { id: "cry-2", name: "Starlight Emerald", x: 390, y: -170, radius: 17, collected: false, color: "#34d399", phase: 2.4 },
      { id: "cry-3", name: "Photon Topaz", x: 655, y: -65, radius: 17, collected: false, color: "#facc15", phase: 3.5 },
      { id: "cry-4", name: "Astral Amethyst", x: 895, y: -290, radius: 17, collected: false, color: "#c084fc", phase: 4.6 },
    ];

    // Reflective space dust glints.
    this.reflectiveParticles = Array.from({ length: 50 }, (_, i) => ({
      nx: ((i * 71 + 19) % 100) / 100,
      ny: ((i * 43 + 7) % 100) / 100,
      speed: 0.55 + (i % 5) * 0.2,
      size: 1.8 + (i % 3) * 0.9,
      phase: i * 0.65,
      color: i % 4 === 0 ? "#67e8f9" : i % 4 === 1 ? "#f9a8d4" : i % 4 === 2 ? "#fde047" : "#a7f3d0",
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
    };
  }

  /**
   * Compute crystal-reflected solar wind streams near giant formations.
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applyCrystalWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return { ...baseWind, inReflectedStream: false };
    }

    let nearest = null;
    let nearestDist = Infinity;
    for (const form of this.crystalFormations) {
      const d = Math.hypot(shipX - form.x, shipY - form.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = form;
      }
    }

    const reflectRadius = 260;
    if (nearest && nearestDist <= reflectRadius) {
      const proximity = clamp(1 - nearestDist / reflectRadius, 0.25, 1);
      return {
        ...baseWind,
        angle: nearest.reflectAngle,
        strength: clamp(1.38 + proximity * 0.52, 1.35, 1.92),
        regionName: `${nearest.name} Reflection`,
        inReflectedStream: true,
        reflectionLabel: nearest.name,
      };
    }

    return {
      ...baseWind,
      angle: -0.38 + Math.sin(this.time * 0.75 + shipX * 0.003) * 0.22,
      strength: 1.35,
      regionName: this.sectorName,
      inReflectedStream: false,
      reflectionLabel: "Ambient Prism Stream",
    };
  }

  /**
   * Advance crystal formations, rotating obstacles, rare crystal pickups, and particles.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   collectedCrystals: number,
   *   telemetry: object
   * }}
   */
  update(dt, ship) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        collectedCrystals: 0,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;
    this._pickupTimer = Math.max(0, this._pickupTimer - dt);

    // 1. Update shimmer burst particles.
    for (let i = this.shimmerBursts.length - 1; i >= 0; i -= 1) {
      const b = this.shimmerBursts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        this.shimmerBursts.splice(i, 1);
      }
    }

    // 2. Advance reflective space particles.
    for (const p of this.reflectiveParticles) {
      p.nx = (p.nx + 0.08 * p.speed * dt) % 1;
      p.ny = (p.ny - 0.03 * p.speed * dt + 1) % 1;
    }

    // 3. Oscillate & spin rotating crystal obstacles.
    for (const c of this.rotatingCrystals) {
      const wave = Math.sin(this.time * 0.95 + c.phase);
      const deriv = Math.cos(this.time * 0.95 + c.phase) * 0.95;
      c.x = c.originX + c.moveX * wave;
      c.y = c.originY + c.moveY * wave;
      c.vx = c.moveX * deriv;
      c.vy = c.moveY * deriv;
      c.rotation += c.spin * dt;
    }

    // 4. Gently rotate giant crystal formations.
    for (const f of this.crystalFormations) {
      f.rotation += 0.14 * dt;
    }

    // 5. Collect 5 Rare Energy Crystals.
    let collectedNow = 0;
    let lastCollectedName = null;
    for (const cry of this.rareCrystals) {
      if (cry.collected) {
        continue;
      }
      const dist = Math.hypot(ship.x - cry.x, ship.y - cry.y);
      if (dist <= cry.radius + ship.collisionRadius + 16) {
        cry.collected = true;
        collectedNow += 1;
        this.crystalsCollected += 1;
        lastCollectedName = cry.name;
        this._pickupTimer = 2.8;

        ship.energy = clamp(ship.energy + 18, 0, 100);
        ship.sail.addCredits(35);
        ship.progression?.addResources(
          { researchData: 4, navigationComponents: 2 },
          25
        );
        this._spawnShimmer(cry.x, cry.y, cry.color, 10);
      }
    }

    // 6. Collisions with rotating crystal shards & giant crystal monoliths.
    let collided = false;
    for (const obs of [...this.rotatingCrystals, ...this.crystalFormations]) {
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
        this._spawnShimmer(
          ship.x - nx * ship.collisionRadius,
          ship.y - ny * ship.collisionRadius,
          "#f9a8d4",
          8
        );
      }
    }

    // 7. Wind reflection telemetry & HUD alerts.
    const windInfo = this.applyCrystalWind(
      { angle: -0.38, strength: 1.35, regionName: this.sectorName },
      ship.x,
      ship.y
    );

    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (this._pickupTimer > 0) {
      warningLevel = "pickup";
      warningMessage = `RARE CRYSTAL COLLECTED${lastCollectedName ? `: ${lastCollectedName.toUpperCase()}` : ""} (${this.crystalsCollected}/${this.rareCrystals.length})`;
      warningKind = "crystal_pickup";
    } else if (windInfo.inReflectedStream) {
      warningLevel = "reflect";
      warningMessage = `REFLECTED SOLAR STREAM (${windInfo.reflectionLabel.toUpperCase()})`;
      warningKind = "crystal_reflect";
    }

    this.lastTelemetry = {
      active: true,
      crystalsCollected: this.crystalsCollected,
      crystalsTotal: this.rareCrystals.length,
      inReflectedStream: windInfo.inReflectedStream,
      reflectionLabel: windInfo.reflectionLabel,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      collectedCrystals: collectedNow,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render colourful clouds, reflective glint particles, giant crystal monoliths with reflection rays,
   * rotating crystal blades, rare collectible gems, and shimmer bursts.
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

    // 1. Colourful Crystal Nebula Backdrop Clouds.
    for (const cloud of this.nebulaClouds) {
      const cx = halfW + (cloud.x - camera.x);
      const cy = halfH + (cloud.y - camera.y);
      if (
        cx < -cloud.radius ||
        cx > viewport.width + cloud.radius ||
        cy < -cloud.radius ||
        cy > viewport.height + cloud.radius
      ) {
        continue;
      }
      const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, cloud.radius);
      grad.addColorStop(0, cloud.color);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, cloud.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Reflective Crystalline Glint Particles.
    for (const p of this.reflectiveParticles) {
      const px = p.nx * viewport.width;
      const py = p.ny * viewport.height;
      const twinkle = reducedMotion ? 0.65 : 0.35 + 0.55 * Math.abs(Math.sin(t * 3.2 + p.phase));
      ctx.fillStyle = p.color;
      ctx.globalAlpha = twinkle;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Giant Floating Crystal Formations & Reflected Solar Stream Arcs.
    for (const f of this.crystalFormations) {
      const fx = halfW + (f.x - camera.x);
      const fy = halfH + (f.y - camera.y);
      if (
        fx < -280 ||
        fx > viewport.width + 280 ||
        fy < -280 ||
        fy > viewport.height + 280
      ) {
        continue;
      }

      // Reflected wind zone aura + directional refraction ray.
      ctx.strokeStyle = "rgba(253, 224, 71, 0.25)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(fx, fy, 260, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = f.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(
        fx + Math.cos(f.reflectAngle) * 165,
        fy + Math.sin(f.reflectAngle) * 165
      );
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Crystal hexagonal prism polygon.
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(reducedMotion ? 0 : f.rotation);
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const sides = 6;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const rad = f.radius * (i % 2 === 0 ? 1.08 : 0.74);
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

    // 4. Collectible Rare Energy Crystals.
    for (const cry of this.rareCrystals) {
      if (cry.collected) {
        continue;
      }
      const gx = halfW + (cry.x - camera.x);
      const gy = halfH + (cry.y - camera.y);
      if (gx < -40 || gx > viewport.width + 40 || gy < -40 || gy > viewport.height + 40) {
        continue;
      }
      const pulse = reducedMotion ? 1 : 1 + 0.18 * Math.sin(t * 4.4 + cry.phase);
      const gGrad = ctx.createRadialGradient(gx, gy, 2, gx, gy, cry.radius * 1.9 * pulse);
      gGrad.addColorStop(0, "#ffffff");
      gGrad.addColorStop(0.4, cry.color);
      gGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(gx, gy, cry.radius * 1.9 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gx, gy - cry.radius * 0.85);
      ctx.lineTo(gx + cry.radius * 0.65, gy);
      ctx.lineTo(gx, gy + cry.radius * 0.85);
      ctx.lineTo(gx - cry.radius * 0.65, gy);
      ctx.closePath();
      ctx.stroke();
    }

    // 5. Rotating Crystal Obstacles.
    for (const c of this.rotatingCrystals) {
      const rx = halfW + (c.x - camera.x);
      const ry = halfH + (c.y - camera.y);
      if (
        rx < -c.radius - 20 ||
        rx > viewport.width + c.radius + 20 ||
        ry < -c.radius - 20 ||
        ry > viewport.height + c.radius + 20
      ) {
        continue;
      }
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(reducedMotion ? 0 : c.rotation);
      ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
      ctx.strokeStyle = "#f9a8d4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-c.radius, 0);
      ctx.lineTo(0, -c.radius * 0.62);
      ctx.lineTo(c.radius, 0);
      ctx.lineTo(0, c.radius * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 6. Shimmer bursts.
    for (const b of this.shimmerBursts) {
      const sx = halfW + (b.x - camera.x);
      const sy = halfH + (b.y - camera.y);
      ctx.globalAlpha = clamp(b.life / b.maxLife, 0, 1);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(sx, sy, b.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  _spawnShimmer(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const ang = (i / count) * Math.PI * 2 + (this.time % 1);
      const spd = 48 + (i % 4) * 26;
      this.shimmerBursts.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.55,
        maxLife: 0.55,
        size: 2.3,
        color,
      });
    }
  }
}
