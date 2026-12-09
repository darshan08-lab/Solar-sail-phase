import { clamp } from "../utils/math.js";

/**
 * Manages narrow navigation passages (chokepoint corridors) and space hazard zones
 * (ion storms and plasma vortices).
 */
export class SpaceHazards {
  constructor() {
    this.time = 0;
    this.reset();
  }

  /**
   * Initialize space hazard zones and narrow navigation passages.
   */
  reset() {
    this.time = 0;
    this.hazards = [
      {
        name: "Ion Storm Alpha",
        type: "ion_storm",
        x: -740,
        y: -320,
        radius: 185,
        energyDrain: 14,
        hullDps: 2.5,
        sailDps: 3.0,
        swirlForce: 32,
      },
      {
        name: "Plasma Vortex",
        type: "plasma_vortex",
        x: 920,
        y: -140,
        radius: 170,
        energyDrain: 8,
        hullDps: 4.8,
        sailDps: 5.2,
        swirlForce: 48,
      },
      {
        name: "Magnetar Shear",
        type: "ion_storm",
        x: 340,
        y: 860,
        radius: 180,
        energyDrain: 16,
        hullDps: 3.0,
        sailDps: 3.5,
        swirlForce: 36,
      },
      {
        name: "Cryo Plasma Squall",
        type: "plasma_vortex",
        x: -1180,
        y: 120,
        radius: 165,
        energyDrain: 10,
        hullDps: 4.2,
        sailDps: 4.5,
        swirlForce: 44,
      },
    ];

    this.passages = [
      this._createPassage("Obsidian Narrows", -620, 260, -0.45, 290, 148),
      this._createPassage("Solis Canyon Gate", 720, 420, 0.65, 280, 144),
      this._createPassage("Vega Chokepoint", -340, -680, 1.15, 270, 146),
    ];
  }

  /**
   * Advance hazard animation timers.
   * @param {number} dt
   */
  update(dt) {
    this.time += dt;
  }

  /**
   * Apply space hazard effects (energy drain, turbulence, gradual hull/sail damage)
   * when the spacecraft enters an ion storm or plasma vortex.
   *
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {number} dt
   * @returns {{ inHazard: boolean, hazardName: string | null, damageDealt: number }}
   */
  applyHazardEffects(ship, dt) {
    let activeHazard = null;
    let damageDealt = 0;

    for (const h of this.hazards) {
      const dx = ship.x - h.x;
      const dy = ship.y - h.y;
      const dist = Math.hypot(dx, dy);

      if (dist >= h.radius) {
        continue;
      }

      const intensity = 1 - dist / h.radius;
      activeHazard = h;

      // Drain capacitor energy inside storm core.
      ship.energy = clamp(ship.energy - h.energyDrain * (0.4 + intensity * 0.6) * dt, 0, 100);

      // Tangential vortex turbulence pushes ship sideways.
      if (dist > 1) {
        const tx = -dy / dist;
        const ty = dx / dist;
        ship.vx += tx * h.swirlForce * intensity * dt;
        ship.vy += ty * h.swirlForce * intensity * dt;
      }

      if (ship.invulnerableTimer <= 0) {
        const hullLost = ship.applyHullDamage(h.hullDps * (0.4 + intensity * 0.6) * dt);
        const sailLost = ship.sail.applyDamage(h.sailDps * (0.4 + intensity * 0.6) * dt);
        damageDealt += hullLost + sailLost;
      }
      break;
    }

    return {
      inHazard: Boolean(activeHazard),
      hazardName: activeHazard ? activeHazard.name : null,
      damageDealt,
    };
  }

  /**
   * Check collisions against narrow passage flanking boulders and detect clean passage transits.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   collided: boolean,
   *   passageCleared: object | null
   * }}
   */
  checkPassageCollisions(ship) {
    let collided = false;
    let passageCleared = null;

    for (const passage of this.passages) {
      for (const wallNode of passage.wallNodes) {
        const dx = ship.x - wallNode.x;
        const dy = ship.y - wallNode.y;
        const minDist = ship.collisionRadius + wallNode.radius;
        const distSq = dx * dx + dy * dy;

        if (distSq >= minDist * minDist) {
          continue;
        }

        const dist = Math.sqrt(distSq);
        const nx = dist > 0.0001 ? dx / dist : 1;
        const ny = dist > 0.0001 ? dy / dist : 0;
        const overlap = minDist - dist;

        if (ship.resolveCollision(wallNode, nx, ny, overlap)) {
          collided = true;
          passage.touchedWall = true;
        }
      }

      // Check clean transit through corridor center.
      if (!passage.cleared) {
        const relX = ship.x - passage.x;
        const relY = ship.y - passage.y;
        const dirX = Math.cos(passage.angle);
        const dirY = Math.sin(passage.angle);
        const along = relX * dirX + relY * dirY;
        const lateral = Math.abs(-relX * dirY + relY * dirX);

        if (
          Math.abs(along) < passage.length * 0.28 &&
          lateral < passage.channelWidth * 0.42 &&
          !passage.touchedWall
        ) {
          passage.cleared = true;
          passageCleared = passage;
        }
      }
    }

    return { collided, passageCleared };
  }

  /**
   * Render visible space hazards and narrow navigation passage corridors.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, camera, viewport) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;

    // 1. Space Hazards (Ion storms & plasma vortices).
    ctx.save();
    for (const h of this.hazards) {
      const sx = halfW + (h.x - camera.x);
      const sy = halfH + (h.y - camera.y);
      const r = h.radius;

      if (
        sx < -r ||
        sx > viewport.width + r ||
        sy < -r ||
        sy > viewport.height + r
      ) {
        continue;
      }

      const isIon = h.type === "ion_storm";
      const grad = ctx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
      grad.addColorStop(
        0,
        isIon ? "rgba(128, 110, 255, 0.28)" : "rgba(255, 114, 92, 0.28)"
      );
      grad.addColorStop(
        0.65,
        isIon ? "rgba(86, 62, 198, 0.12)" : "rgba(182, 54, 48, 0.12)"
      );
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Rotating vortex arcs.
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.time * (isIon ? 0.55 : -0.7));
      ctx.strokeStyle = isIon
        ? "rgba(164, 146, 255, 0.45)"
        : "rgba(255, 142, 112, 0.45)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.62, a, a + 1.1);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // 2. Narrow Navigation Passages.
    ctx.save();
    for (const p of this.passages) {
      const psx = halfW + (p.x - camera.x);
      const psy = halfH + (p.y - camera.y);
      const boundR = p.length * 0.8 + p.channelWidth;

      if (
        psx < -boundR ||
        psx > viewport.width + boundR ||
        psy < -boundR ||
        psy > viewport.height + boundR
      ) {
        continue;
      }

      // Draw lane guide lines between passage walls.
      const dirX = Math.cos(p.angle);
      const dirY = Math.sin(p.angle);
      const startX = psx - dirX * p.length * 0.5;
      const startY = psy - dirY * p.length * 0.5;
      const endX = psx + dirX * p.length * 0.5;
      const endY = psy + dirY * p.length * 0.5;

      ctx.strokeStyle = p.cleared
        ? "rgba(94, 227, 161, 0.36)"
        : "rgba(92, 225, 255, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 9]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw flanking passage boulders.
      for (const node of p.wallNodes) {
        const nx = halfW + (node.x - camera.x);
        const ny = halfH + (node.y - camera.y);
        ctx.fillStyle = "#3c4659";
        ctx.strokeStyle = "rgba(186, 206, 236, 0.32)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(nx, ny, node.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _createPassage(name, x, y, angle, length, channelWidth) {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const perpX = -dirY;
    const perpY = dirX;
    const wallNodes = [];
    const steps = 5;
    const nodeRadius = 26;
    const wallOffset = channelWidth * 0.5 + nodeRadius;

    for (let i = 0; i < steps; i += 1) {
      const t = (i / (steps - 1) - 0.5) * length;
      const cx = x + dirX * t;
      const cy = y + dirY * t;

      wallNodes.push({
        x: cx + perpX * wallOffset,
        y: cy + perpY * wallOffset,
        radius: nodeRadius,
      });
      wallNodes.push({
        x: cx - perpX * wallOffset,
        y: cy - perpY * wallOffset,
        radius: nodeRadius,
      });
    }

    return {
      name,
      x,
      y,
      angle,
      length,
      channelWidth,
      wallNodes,
      cleared: false,
      touchedWall: false,
    };
  }
}
