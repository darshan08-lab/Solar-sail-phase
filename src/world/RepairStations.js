/**
 * Manages orbital Repair Stations and collectible Repair Resource crates across space.
 */
export class RepairStations {
  constructor() {
    this.time = 0;
    this.reset();
  }

  /**
   * Initialize repair stations and collectible repair resource crates.
   */
  reset() {
    this.time = 0;
    this.stations = [
      {
        id: "solis_drydock",
        name: "Solis Drydock",
        x: -240,
        y: -260,
        dockRadius: 84,
      },
      {
        id: "vega_repair_bay",
        name: "Vega Repair Bay",
        x: -1120,
        y: 620,
        dockRadius: 86,
      },
      {
        id: "ember_salvage_dock",
        name: "Ember Salvage Dock",
        x: 1120,
        y: 580,
        dockRadius: 84,
      },
    ];

    this.repairCrates = [
      { id: "crate_1", x: 220, y: 240, radius: 22, collected: false },
      { id: "crate_2", x: -480, y: 120, radius: 22, collected: false },
      { id: "crate_3", x: 520, y: -320, radius: 22, collected: false },
      { id: "crate_4", x: -780, y: -480, radius: 22, collected: false },
      { id: "crate_5", x: 760, y: 540, radius: 22, collected: false },
      { id: "crate_6", x: -320, y: 920, radius: 22, collected: false },
    ];
  }

  /**
   * Find the nearest Repair Station to given world coordinates.
   * @param {number} x
   * @param {number} y
   * @returns {object}
   */
  findNearestStation(x, y) {
    let nearest = this.stations[0];
    let bestDist = Infinity;
    for (const s of this.stations) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bestDist) {
        bestDist = d;
        nearest = s;
      }
    }
    return nearest;
  }

  /**
   * Check repair crate pickups and Repair Station docking repairs.
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{
   *   collectedCrates: number,
   *   dockedStation: object | null,
   *   repairedAtStation: boolean
   * }}
   */
  update(dt, ship) {
    this.time += dt;
    let collectedCrates = 0;
    let dockedStation = null;
    let repairedAtStation = false;

    for (const crate of this.repairCrates) {
      if (crate.collected) {
        continue;
      }
      const dist = Math.hypot(ship.x - crate.x, ship.y - crate.y);
      if (dist <= ship.collisionRadius + crate.radius) {
        crate.collected = true;
        ship.damage.addRepairKits(1);
        collectedCrates += 1;
      }
    }

    for (const station of this.stations) {
      const dist = Math.hypot(ship.x - station.x, ship.y - station.y);
      if (dist <= station.dockRadius) {
        dockedStation = station;
        const res = ship.damage.repairAtStation(ship, dt);
        repairedAtStation = res.repairedAny;
        break;
      }
    }

    return { collectedCrates, dockedStation, repairedAtStation };
  }

  /**
   * Serialize collected crate IDs for Save / Continue persistence.
   * @returns {object}
   */
  toSnapshot() {
    return {
      collectedCrateIds: this.repairCrates
        .filter((c) => c.collected)
        .map((c) => c.id),
    };
  }

  /**
   * Restore collected repair crates from snapshot.
   * @param {object} snapshot
   */
  loadSnapshot(snapshot) {
    this.reset();
    const collected = new Set(snapshot?.collectedCrateIds ?? []);
    for (const crate of this.repairCrates) {
      crate.collected = collected.has(crate.id);
    }
  }

  /**
   * Render Repair Stations and collectible Repair Resource crates with viewport culling.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   * @param {boolean} [reducedMotion=false]
   */
  render(ctx, camera, viewport, reducedMotion = false) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;

    // 1. Repair Stations (emerald docking bays with rotating repair cross beacons).
    for (const station of this.stations) {
      const sx = halfW + (station.x - camera.x);
      const sy = halfH + (station.y - camera.y);
      const r = station.dockRadius + 20;

      if (sx < -r || sx > viewport.width + r || sy < -r || sy > viewport.height + r) {
        continue;
      }

      ctx.save();
      ctx.translate(sx, sy);

      const bayGlow = ctx.createRadialGradient(0, 0, 12, 0, 0, station.dockRadius);
      bayGlow.addColorStop(0, "rgba(94, 227, 161, 0.22)");
      bayGlow.addColorStop(1, "rgba(94, 227, 161, 0)");
      ctx.fillStyle = bayGlow;
      ctx.beginPath();
      ctx.arc(0, 0, station.dockRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(94, 227, 161, 0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, station.dockRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner repair cross symbol.
      ctx.rotate(reducedMotion ? 0 : Math.sin(this.time * 0.8) * 0.12);
      ctx.fillStyle = "#5ee3a1";
      ctx.fillRect(-10, -3, 20, 6);
      ctx.fillRect(-3, -10, 6, 20);
      ctx.restore();
    }

    // 2. Collectible Repair Resource Crates.
    ctx.save();
    for (const crate of this.repairCrates) {
      if (crate.collected) {
        continue;
      }
      const cx = halfW + (crate.x - camera.x);
      const cy = halfH + (crate.y - camera.y);
      if (
        cx < -32 ||
        cx > viewport.width + 32 ||
        cy < -32 ||
        cy > viewport.height + 32
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(reducedMotion ? 0 : this.time * 0.9);
      ctx.fillStyle = "rgba(94, 227, 161, 0.22)";
      ctx.beginPath();
      ctx.arc(0, 0, crate.radius * 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#183e38";
      ctx.strokeStyle = "#5ee3a1";
      ctx.lineWidth = 1.6;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);

      ctx.fillStyle = "#5ee3a1";
      ctx.fillRect(-5, -1.5, 10, 3);
      ctx.fillRect(-1.5, -5, 3, 10);
      ctx.restore();
    }
    ctx.restore();
  }
}
