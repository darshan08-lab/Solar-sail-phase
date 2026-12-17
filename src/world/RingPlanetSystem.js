import { clamp } from "../utils/math.js";
import { normalizeAngle } from "../entities/Spaceship.js";

/**
 * Simulates Phase 19 "The Ring Planet Run":
 * - Giant ringed gas planet surrounded by concentric rotating ring bands
 * - Narrow navigable ring gaps providing Inner (high-risk) and Outer (wider) navigation routes
 * - Dangerous ring sections that damage & deflect colliding spacecraft
 * - Moving orbital ring boulders, ice particles, and rotating orbital debris
 * - Escalating orbital wind currents & HUD warning indicators
 */
export class RingPlanetSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.planetName = "Kronos Major";
    this.planet = { x: 260, y: -160, radius: 112 };
    this.ringBands = [];
    this.ringObstacles = [];
    this.debrisChunks = [];
    this.iceParticles = [];
    this.clearedRingIds = new Set();
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      planetDistanceKm: 0,
      ringsCleared: 0,
      selectedRoute: "Approach Corridor",
      inDangerRing: false,
      nearGap: false,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Enable and configure the Ring Planet Run encounter, or disable it cleanly for other levels.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.clearedRingIds.clear();
    if (!config) {
      this.active = false;
      this.ringBands = [];
      this.ringObstacles = [];
      this.debrisChunks = [];
      this.iceParticles = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.planetName = config.planetName ?? "Kronos Major";
    this.planet = {
      x: config.x ?? 260,
      y: config.y ?? -160,
      radius: config.radius ?? 112,
    };

    // 3 concentric rotating planetary ring bands with 2 navigable gaps each (Inner vs Outer route options).
    // Closer inner rings rotate faster and have tighter gaps for increasing difficulty.
    this.ringBands = [
      {
        id: "inner_ring",
        label: "Inner Ring Belt",
        radius: 205,
        halfWidth: 16,
        rotationOffset: 0.25,
        spinSpeed: 0.16,
        gapAngles: [0.55, 3.65],
        gapHalfSpan: 0.28,
        hullDamage: 16,
        sailDamage: 14,
        color: "rgba(251, 191, 36, 0.56)",
      },
      {
        id: "mid_ring",
        label: "Shear Crystal Ring",
        radius: 325,
        halfWidth: 18,
        rotationOffset: 1.15,
        spinSpeed: -0.11,
        gapAngles: [0.15, 2.95],
        gapHalfSpan: 0.34,
        hullDamage: 13,
        sailDamage: 12,
        color: "rgba(56, 189, 248, 0.52)",
      },
      {
        id: "outer_ring",
        label: "Outer Debris Halo",
        radius: 455,
        halfWidth: 19,
        rotationOffset: 2.05,
        spinSpeed: 0.08,
        gapAngles: [-0.35, 2.65],
        gapHalfSpan: 0.4,
        hullDamage: 11,
        sailDamage: 10,
        color: "rgba(192, 132, 252, 0.48)",
      },
    ];

    // Moving orbital rocks / ice moonlets revolving inside and between ring bands.
    const rockSpecs = [
      { orbitRadius: 165, angle: 0.8, speed: 0.48, radius: 17, kind: "ring_rock" },
      { orbitRadius: 170, angle: 3.9, speed: 0.46, radius: 18, kind: "ring_rock" },
      { orbitRadius: 265, angle: 1.7, speed: -0.34, radius: 21, kind: "ice_moonlet" },
      { orbitRadius: 270, angle: 4.9, speed: -0.32, radius: 20, kind: "ring_rock" },
      { orbitRadius: 385, angle: 0.3, speed: 0.24, radius: 22, kind: "ice_moonlet" },
      { orbitRadius: 392, angle: 2.6, speed: 0.23, radius: 19, kind: "ring_rock" },
      { orbitRadius: 398, angle: 4.6, speed: 0.22, radius: 23, kind: "ice_moonlet" },
      { orbitRadius: 515, angle: 1.1, speed: -0.17, radius: 20, kind: "ring_rock" },
      { orbitRadius: 525, angle: 3.5, speed: -0.16, radius: 24, kind: "ice_moonlet" },
      { orbitRadius: 540, angle: 5.5, speed: -0.15, radius: 19, kind: "ring_rock" },
    ];

    this.ringObstacles = rockSpecs.map((spec, idx) => ({
      id: `ring-obs-${idx}`,
      name: spec.kind === "ice_moonlet" ? "Orbital Ice Moonlet" : "Ring Boulder",
      kind: spec.kind,
      orbitRadius: spec.orbitRadius,
      orbitAngle: spec.angle,
      orbitSpeed: spec.speed,
      x: this.planet.x + Math.cos(spec.angle) * spec.orbitRadius,
      y: this.planet.y + Math.sin(spec.angle) * spec.orbitRadius,
      vx: -Math.sin(spec.angle) * spec.orbitRadius * spec.speed,
      vy: Math.cos(spec.angle) * spec.orbitRadius * spec.speed,
      radius: spec.radius,
      rotation: spec.angle,
      spin: (idx % 2 === 0 ? 1 : -1) * (0.8 + (idx % 3) * 0.3),
    }));

    // Rotating orbital debris plates positioned around outer ring approaches and exit lanes.
    this.debrisChunks = [
      { name: "Spinning Fairing", x: -120, y: 35, radius: 18, spin: 1.4, vx: 6, vy: -8 },
      { name: "Shattered Solar Wing", x: 15, y: -230, radius: 20, spin: -1.6, vx: 8, vy: 10 },
      { name: "Cryo Sat Strut", x: 470, y: 120, radius: 21, spin: 1.3, vx: -9, vy: 7 },
      { name: "Ring Harvester Husk", x: 640, y: -155, radius: 22, spin: -1.5, vx: 7, vy: -9 },
      { name: "Nav Relay Plate", x: 760, y: -330, radius: 19, spin: 1.7, vx: -6, vy: 9 },
      { name: "Orbital Hull Shard", x: 540, y: -470, radius: 20, spin: -1.2, vx: 9, vy: 6 },
      { name: "Frozen Booster Fin", x: 85, y: 215, radius: 18, spin: 1.5, vx: -7, vy: -8 },
      { name: "Fractured Antenna", x: 865, y: -235, radius: 19, spin: -1.4, vx: -8, vy: 7 },
    ].map((d, idx) => ({
      ...d,
      originX: d.x,
      originY: d.y,
      rotation: idx * 0.7,
      phase: idx * 0.9,
    }));

    // Orbital ice particles swirling around the planet.
    this.iceParticles = Array.from({ length: 54 }, (_, i) => ({
      orbitRadius: 150 + ((i * 37) % 410),
      angle: (i * 1.37) % (Math.PI * 2),
      speed: (0.28 + (i % 5) * 0.08) * (i % 3 === 0 ? -1 : 1),
      size: 1.2 + (i % 3) * 0.75,
      color: i % 2 === 0 ? "#bae6fd" : "#fde68a",
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
    };
  }

  /**
   * Apply orbital solar wind currents around the ringed planet (escalating inner wind shear).
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {{ angle: number, strength: number, regionName: string }}
   */
  applyRingWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const dx = shipX - this.planet.x;
    const dy = shipY - this.planet.y;
    const dist = Math.hypot(dx, dy);

    // Closer inner ring lanes experience stronger, sharper orbital cross-currents.
    const innerFactor = clamp(1 - (dist - 160) / 420, 0, 1);
    const tangentAngle = Math.atan2(dx, -dy);
    const baseTarget = -0.38;
    const blendedAngle =
      baseTarget +
      normalizeAngle(tangentAngle - baseTarget) * (0.22 + innerFactor * 0.35);

    return {
      ...baseWind,
      angle: blendedAngle,
      strength: clamp(1.22 + innerFactor * 0.55, 1.15, 1.78),
      regionName: innerFactor > 0.45 ? "Inner Ring Jetstream" : "Outer Ring Current",
    };
  }

  /**
   * Check whether a given angle around the planet falls inside a ring's safe navigable gap.
   * @param {object} ring
   * @param {number} worldAngle
   * @returns {boolean}
   */
  isAngleInRingGap(ring, worldAngle) {
    for (const gapOffset of ring.gapAngles) {
      const gapWorldAngle = normalizeAngle(ring.rotationOffset + gapOffset);
      const diff = Math.abs(normalizeAngle(worldAngle - gapWorldAngle));
      if (diff <= ring.gapHalfSpan) {
        return true;
      }
    }
    return false;
  }

  /**
   * Advance ring rotation, orbital boulders, debris, ice particles, and collision detection.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   telemetry: object
   * }}
   */
  update(dt, ship) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;

    // 1. Rotate planetary rings.
    for (const ring of this.ringBands) {
      ring.rotationOffset = normalizeAngle(ring.rotationOffset + ring.spinSpeed * dt);
    }

    // 2. Advance moving orbital ring obstacles.
    for (const obs of this.ringObstacles) {
      obs.orbitAngle += obs.orbitSpeed * dt;
      obs.rotation += obs.spin * dt;
      obs.x = this.planet.x + Math.cos(obs.orbitAngle) * obs.orbitRadius;
      obs.y = this.planet.y + Math.sin(obs.orbitAngle) * obs.orbitRadius;
      obs.vx = -Math.sin(obs.orbitAngle) * obs.orbitRadius * obs.orbitSpeed;
      obs.vy = Math.cos(obs.orbitAngle) * obs.orbitRadius * obs.orbitSpeed;
    }

    // 3. Advance rotating orbital debris chunks & ice particles.
    for (const d of this.debrisChunks) {
      d.rotation += d.spin * dt;
      const wave = Math.sin(this.time * 0.75 + d.phase);
      d.x = d.originX + d.vx * wave * 3.8;
      d.y = d.originY + d.vy * wave * 3.8;
    }
    for (const p of this.iceParticles) {
      p.angle = normalizeAngle(p.angle + p.speed * dt);
    }

    // 4. Planet core collision, dangerous ring section checks & gap progress tracking.
    let collided = false;
    let inDangerRing = false;
    let nearGap = false;
    let activeRingName = null;

    const dxP = ship.x - this.planet.x;
    const dyP = ship.y - this.planet.y;
    const distP = Math.hypot(dxP, dyP);
    const angleP = Math.atan2(dyP, dxP);

    // Solid ringed planet core collision.
    const minPlanetDist = this.planet.radius + ship.collisionRadius;
    if (distP < minPlanetDist) {
      const nx = distP > 0.0001 ? dxP / distP : 1;
      const ny = distP > 0.0001 ? dyP / distP : 0;
      const overlap = minPlanetDist - distP;
      if (ship.resolveCollision({ x: this.planet.x, y: this.planet.y, vx: 0, vy: 0 }, nx, ny, overlap)) {
        collided = true;
      }
    }

    // Check concentric ring bands for safe gap passage vs dangerous ring section impact.
    for (const ring of this.ringBands) {
      const radialDelta = Math.abs(distP - ring.radius);
      const hitBand = radialDelta <= ring.halfWidth + ship.collisionRadius;
      const inGap = this.isAngleInRingGap(ring, angleP);

      if (radialDelta <= ring.halfWidth + 45 && inGap) {
        nearGap = true;
        this.clearedRingIds.add(ring.id);
      }

      if (hitBand && !inGap) {
        inDangerRing = true;
        activeRingName = ring.label;
        const outward = distP >= ring.radius ? 1 : -1;
        const nx = distP > 0.0001 ? (dxP / distP) * outward : 1;
        const ny = distP > 0.0001 ? (dyP / distP) * outward : 0;
        const overlap = ring.halfWidth + ship.collisionRadius - radialDelta;

        ship.x += nx * (overlap + 3);
        ship.y += ny * (overlap + 3);
        if (ship.invulnerableTimer <= 0) {
          collided = true;
          ship.vx = ship.vx * 0.4 + nx * 42;
          ship.vy = ship.vy * 0.4 + ny * 42;
          ship.applyHullDamage(ring.hullDamage);
          ship.sail.applyDamage(ring.sailDamage);
          ship.invulnerableTimer = 0.55;
        }
      }
    }

    // 5. Collisions against moving orbital rocks & rotating debris chunks.
    for (const obs of [...this.ringObstacles, ...this.debrisChunks]) {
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

    // 6. Navigation route status & warning indicator telemetry.
    const selectedRoute =
      distP <= 275
        ? "Inner Ring Route (High Risk)"
        : distP <= 510
          ? "Mid-Ring Gap Corridor"
          : "Outer Bypass Lane";

    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (inDangerRing) {
      warningLevel = "danger";
      warningMessage = `DANGEROUS RING SECTION: ${(activeRingName || "RING WALL").toUpperCase()} — FIND GAP`;
      warningKind = "ring_danger";
    } else if (distP <= 250) {
      warningLevel = "caution";
      warningMessage = "TIGHT INNER RING ORBIT — STEER FOR GLOWING GAP";
      warningKind = "ring_caution";
    } else if (nearGap) {
      warningLevel = "nominal";
      warningMessage = "RING GAP ALIGNED — HOLD COURSE THROUGH CORRIDOR";
      warningKind = "ring_caution";
    }

    this.lastTelemetry = {
      active: true,
      planetDistanceKm: Math.round(Math.max(0, (distP - this.planet.radius) * 3.8)),
      ringsCleared: this.clearedRingIds.size,
      selectedRoute,
      inDangerRing,
      nearGap,
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render the giant ringed planet, dangerous ring arcs, illuminated navigation gaps,
   * orbital rocks, ice particles, and rotating debris.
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
    const px = halfW + (this.planet.x - camera.x);
    const py = halfH + (this.planet.y - camera.y);

    ctx.save();

    // 1. Concentric Planetary Ring Bands (segmented around gap angles).
    for (const ring of this.ringBands) {
      const sortedGaps = ring.gapAngles
        .map((g) => normalizeAngle(ring.rotationOffset + g))
        .sort((a, b) => a - b);

      // Draw each solid dangerous ring segment between consecutive gaps.
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.halfWidth * 2;
      ctx.lineCap = "butt";

      for (let i = 0; i < sortedGaps.length; i += 1) {
        const g1 = sortedGaps[i];
        const g2 =
          i + 1 < sortedGaps.length
            ? sortedGaps[i + 1]
            : sortedGaps[0] + Math.PI * 2;

        const segStart = g1 + ring.gapHalfSpan;
        const segEnd = g2 - ring.gapHalfSpan;
        if (segEnd > segStart + 0.05) {
          ctx.beginPath();
          ctx.arc(px, py, ring.radius, segStart, segEnd);
          ctx.stroke();

          // Red/amber danger edge highlights along solid ring walls.
          ctx.save();
          ctx.strokeStyle = "rgba(248, 113, 113, 0.55)";
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.arc(px, py, ring.radius + ring.halfWidth, segStart, segEnd);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px, py, ring.radius - ring.halfWidth, segStart, segEnd);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Highlight safe gap navigation markers in cyan/emerald.
      for (const gapAngle of sortedGaps) {
        const gx = px + Math.cos(gapAngle) * ring.radius;
        const gy = py + Math.sin(gapAngle) * ring.radius;
        ctx.strokeStyle = "rgba(52, 211, 153, 0.82)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(gx, gy, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 2. Banded Giant Ring Planet body.
    const bodyGrad = ctx.createRadialGradient(
      px - this.planet.radius * 0.28,
      py - this.planet.radius * 0.28,
      10,
      px,
      py,
      this.planet.radius
    );
    bodyGrad.addColorStop(0, "#bae6fd");
    bodyGrad.addColorStop(0.55, "#0284c7");
    bodyGrad.addColorStop(1, "#1e1b4b");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(px, py, this.planet.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(125, 211, 252, 0.65)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(px, py, this.planet.radius + 3, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Swirling Ice Particles around the rings.
    for (const p of this.iceParticles) {
      const ix = px + Math.cos(p.angle) * p.orbitRadius;
      const iy = py + Math.sin(p.angle) * p.orbitRadius;
      if (ix < -10 || ix > viewport.width + 10 || iy < -10 || iy > viewport.height + 10) {
        continue;
      }
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(ix, iy, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4. Moving Orbital Ring Boulders & Ice Moonlets.
    for (const obs of this.ringObstacles) {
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
      ctx.fillStyle = obs.kind === "ice_moonlet" ? "#0e7490" : "#57534e";
      ctx.strokeStyle = obs.kind === "ice_moonlet" ? "#a5f3fc" : "#fcd34d";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      const sides = 7;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const rad = obs.radius * (i % 2 === 0 ? 1 : 0.78);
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

    // 5. Rotating Orbital Debris Chunks.
    for (const d of this.debrisChunks) {
      const dx = halfW + (d.x - camera.x);
      const dy = halfH + (d.y - camera.y);
      if (
        dx < -d.radius - 20 ||
        dx > viewport.width + d.radius + 20 ||
        dy < -d.radius - 20 ||
        dy > viewport.height + d.radius + 20
      ) {
        continue;
      }
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(reducedMotion ? 0 : d.rotation);
      ctx.fillStyle = "#64748b";
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const hw = d.radius * 0.85;
      const hh = d.radius * 0.45;
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(hw, -hh);
      ctx.lineTo(hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
