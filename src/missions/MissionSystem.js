import { clamp } from "../utils/math.js";

export const MISSION_DEFINITIONS = Object.freeze([
  {
    id: "reach_planet",
    type: "reach_planet",
    title: "Planetary Reconnaissance",
    description: "Sail to distant planet Aurelia in the Solis Prime system.",
    targetPlanetName: "Aurelia",
    rewardCredits: 80,
    rewardEnergy: 25,
    rewardRepair: 0,
    rewardXp: 80,
    rewardResources: { researchData: 4, navigationComponents: 2 },
    rewardSummary: "+80 Cr · +4 Research · +2 Nav",
  },
  {
    id: "wind_zones",
    type: "wind_zones",
    title: "Wind Stream Mastery",
    description: "Navigate through 2 distinct solar wind zones with sail deployed.",
    targetCount: 2,
    rewardCredits: 90,
    rewardEnergy: 15,
    rewardRepair: 15,
    rewardXp: 95,
    rewardResources: { navigationComponents: 4, repairMaterials: 3 },
    rewardSummary: "+90 Cr · +4 Nav · +3 Repair Mat",
  },
  {
    id: "research_data",
    type: "research_data",
    title: "Deep Space Telemetry",
    description: "Collect 3 space research data probes across nearby sectors.",
    targetCount: 3,
    rewardCredits: 100,
    rewardEnergy: 25,
    rewardRepair: 0,
    rewardXp: 110,
    rewardResources: { researchData: 6, metalFragments: 6 },
    rewardSummary: "+100 Cr · +6 Research · +6 Metal",
  },
  {
    id: "avoid_asteroids",
    type: "avoid_asteroids",
    title: "Clean Corridor Transit",
    description: "Sail 900 km without colliding with any asteroids.",
    targetKm: 900,
    rewardCredits: 110,
    rewardEnergy: 15,
    rewardRepair: 20,
    rewardXp: 120,
    rewardResources: { metalFragments: 10, repairMaterials: 4 },
    rewardSummary: "+110 Cr · +10 Metal · +4 Repair Mat",
  },
  {
    id: "checkpoints",
    type: "checkpoints",
    title: "Photon Slalom",
    description: "Tack through 3 sequential navigation checkpoints.",
    targetCount: 3,
    rewardCredits: 120,
    rewardEnergy: 25,
    rewardRepair: 0,
    rewardXp: 130,
    rewardResources: { navigationComponents: 6, researchData: 3 },
    rewardSummary: "+120 Cr · +6 Nav · +3 Research",
  },
  {
    id: "space_station",
    type: "space_station",
    title: "Station Docking",
    description: "Reach and dock at Helios Haven orbital space station.",
    targetStationId: "helios_haven",
    rewardCredits: 160,
    rewardEnergy: 50,
    rewardRepair: 100,
    rewardXp: 180,
    rewardResources: { metalFragments: 12, researchData: 6, repairMaterials: 5, navigationComponents: 5 },
    rewardSummary: "+160 Cr · Resource Cache · Full Repair",
  },
]);

/**
 * Manages sequential playable missions, space stations, research data probes,
 * navigation checkpoints, progress tracking, indicators, and rewards.
 */
export class MissionSystem {
  constructor() {
    this.time = 0;
    this.reset();
  }

  /**
   * Reset all mission progress, stations, research probes, and checkpoints.
   * @param {number} [shipX=0]
   * @param {number} [shipY=0]
   * @param {number} [windAngle=2.65]
   */
  reset(shipX = 0, shipY = 0, windAngle = 2.65) {
    this.time = 0;
    this.missionIndex = 0;
    this.completedIds = new Set();
    this.allCompleted = false;

    this.visitedWindZones = new Set();
    this.dataCollectedCount = 0;
    this.cleanDistanceKm = 0;
    this.checkpointsPassed = 0;
    this.totalRewardsEarned = 0;
    this.lastAsteroidResetNotice = false;

    this.spaceStations = this._createSpaceStations();
    this.researchNodes = this._createResearchNodes();
    this.checkpoints = this._createCheckpoints(shipX, shipY, windAngle);
  }

  /**
   * Switch directly to a specific mission index (useful for replay or testing).
   * @param {number} index
   * @param {number} [shipX=0]
   * @param {number} [shipY=0]
   * @param {number} [windAngle=2.65]
   */
  setMission(index, shipX = 0, shipY = 0, windAngle = 2.65) {
    this.missionIndex = clamp(index, 0, MISSION_DEFINITIONS.length - 1);
    this.allCompleted = false;
    this.visitedWindZones.clear();
    this.dataCollectedCount = 0;
    this.cleanDistanceKm = 0;
    this.checkpointsPassed = 0;
    this.lastAsteroidResetNotice = false;
    this.researchNodes = this._createResearchNodes();
    this.checkpoints = this._createCheckpoints(shipX, shipY, windAngle);
  }

  /**
   * Return the active mission definition.
   * @returns {object}
   */
  getCurrentMission() {
    return (
      MISSION_DEFINITIONS[this.missionIndex] ??
      MISSION_DEFINITIONS[MISSION_DEFINITIONS.length - 1]
    );
  }

  /**
   * Reset clean-transit progress if an asteroid collision occurs during Mission 4.
   * @returns {boolean} True if active mission was affected.
   */
  onAsteroidCollision() {
    const current = this.getCurrentMission();
    if (!this.allCompleted && current.type === "avoid_asteroids") {
      if (this.cleanDistanceKm > 0) {
        this.cleanDistanceKm = 0;
        this.lastAsteroidResetNotice = true;
        return true;
      }
    }
    return false;
  }

  /**
   * Advance mission progress based on ship physics, position, wind zone, and world state.
   *
   * @param {number} dt
   * @param {object} ctx
   * @param {import("../entities/Spaceship.js").Spaceship} ctx.ship
   * @param {import("../world/SpaceEnvironment.js").SpaceEnvironment} ctx.environment
   * @param {object} ctx.solarWind
   * @param {number} ctx.movedDistanceKm
   * @returns {{
   *   completedMission: object | null,
   *   dataCollected: boolean,
   *   checkpointPassed: boolean,
   *   progress: number,
   *   progressLabel: string,
   *   targetPos: { x: number, y: number, label: string } | null
   * }}
   */
  update(dt, { ship, environment, solarWind, movedDistanceKm }) {
    this.time += dt;
    let dataCollected = false;
    let checkpointPassed = false;
    let completedMission = null;

    if (this.allCompleted) {
      return {
        completedMission: null,
        dataCollected: false,
        checkpointPassed: false,
        progress: 1,
        progressLabel: "All Missions Complete",
        targetPos: null,
      };
    }

    const mission = this.getCurrentMission();
    let isComplete = false;
    let progress = 0;
    let progressLabel = "";

    if (mission.type === "reach_planet") {
      const planet = this._findPlanetByName(environment, mission.targetPlanetName);
      if (planet) {
        const dist = Math.hypot(ship.x - planet.x, ship.y - planet.y);
        const scanDist = planet.radius + 95;
        progress = clamp(1 - (dist - scanDist) / 650, 0, 1);
        progressLabel = `${Math.round(Math.max(0, (dist - scanDist) * 3.8)).toLocaleString()} km to ${planet.name}`;
        if (dist <= scanDist) {
          isComplete = true;
          progress = 1;
        }
      }
    } else if (mission.type === "wind_zones") {
      if (
        ship.sail.isDeployed &&
        solarWind.regionName &&
        solarWind.regionName !== "Interstellar Drift"
      ) {
        this.visitedWindZones.add(solarWind.regionName);
      }
      progress = clamp(this.visitedWindZones.size / mission.targetCount, 0, 1);
      progressLabel = `${this.visitedWindZones.size} / ${mission.targetCount} Wind Zones`;
      if (this.visitedWindZones.size >= mission.targetCount) {
        isComplete = true;
      }
    } else if (mission.type === "research_data") {
      for (const node of this.researchNodes) {
        if (node.collected) {
          continue;
        }
        const dist = Math.hypot(ship.x - node.x, ship.y - node.y);
        if (dist <= ship.collisionRadius + node.radius) {
          node.collected = true;
          this.dataCollectedCount += 1;
          dataCollected = true;
        }
      }
      progress = clamp(this.dataCollectedCount / mission.targetCount, 0, 1);
      progressLabel = `${this.dataCollectedCount} / ${mission.targetCount} Data Probes`;
      if (this.dataCollectedCount >= mission.targetCount) {
        isComplete = true;
      }
    } else if (mission.type === "avoid_asteroids") {
      if (ship.sail.isDeployed && ship.getSpeed() >= 8) {
        this.cleanDistanceKm += Math.max(0, movedDistanceKm);
        this.lastAsteroidResetNotice = false;
      }
      progress = clamp(this.cleanDistanceKm / mission.targetKm, 0, 1);
      progressLabel = this.lastAsteroidResetNotice
        ? "Asteroid Hit! Clean Run Reset"
        : `${Math.round(this.cleanDistanceKm)} / ${mission.targetKm} km Clean`;
      if (this.cleanDistanceKm >= mission.targetKm) {
        isComplete = true;
      }
    } else if (mission.type === "checkpoints") {
      const activeGate = this.checkpoints[this.checkpointsPassed];
      if (activeGate) {
        const dist = Math.hypot(ship.x - activeGate.x, ship.y - activeGate.y);
        if (dist <= ship.collisionRadius + activeGate.radius) {
          activeGate.passed = true;
          this.checkpointsPassed += 1;
          checkpointPassed = true;
        }
      }
      progress = clamp(this.checkpointsPassed / mission.targetCount, 0, 1);
      progressLabel = `${this.checkpointsPassed} / ${mission.targetCount} Checkpoints`;
      if (this.checkpointsPassed >= mission.targetCount) {
        isComplete = true;
      }
    } else if (mission.type === "space_station") {
      const station = this.spaceStations.find(
        (s) => s.id === mission.targetStationId
      );
      if (station) {
        const dist = Math.hypot(ship.x - station.x, ship.y - station.y);
        progress = clamp(1 - (dist - station.dockRadius) / 1400, 0, 1);
        progressLabel = `${Math.round(Math.max(0, (dist - station.dockRadius) * 3.8)).toLocaleString()} km to ${station.name}`;
        if (dist <= station.dockRadius) {
          isComplete = true;
          progress = 1;
        }
      }
    }

    if (isComplete) {
      completedMission = mission;
      this._grantRewards(mission, ship);
      this.completedIds.add(mission.id);

      if (this.missionIndex < MISSION_DEFINITIONS.length - 1) {
        this.missionIndex += 1;
        this._prepareNextMission(ship, solarWind.angle);
      } else {
        this.allCompleted = true;
      }
    }

    const targetPos = this.getActiveTargetPosition(ship, environment, solarWind);
    return {
      completedMission,
      dataCollected,
      checkpointPassed,
      progress,
      progressLabel,
      targetPos,
    };
  }

  /**
   * Resolve world-space coordinates for the current mission's primary target indicator.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {import("../world/SpaceEnvironment.js").SpaceEnvironment} environment
   * @param {object} solarWind
   * @returns {{ x: number, y: number, label: string } | null}
   */
  getActiveTargetPosition(ship, environment, solarWind) {
    if (this.allCompleted) {
      return null;
    }
    const mission = this.getCurrentMission();

    if (mission.type === "reach_planet") {
      const p = this._findPlanetByName(environment, mission.targetPlanetName);
      return p ? { x: p.x, y: p.y, label: p.name } : null;
    }

    if (mission.type === "wind_zones") {
      const unvisited = environment.windRegions.find(
        (r) => !this.visitedWindZones.has(r.name)
      );
      return unvisited
        ? { x: unvisited.x, y: unvisited.y, label: unvisited.name }
        : null;
    }

    if (mission.type === "research_data") {
      let nearest = null;
      let bestDist = Infinity;
      for (const n of this.researchNodes) {
        if (n.collected) continue;
        const d = Math.hypot(n.x - ship.x, n.y - ship.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = n;
        }
      }
      return nearest ? { x: nearest.x, y: nearest.y, label: nearest.label } : null;
    }

    if (mission.type === "checkpoints") {
      const gate = this.checkpoints[this.checkpointsPassed];
      return gate ? { x: gate.x, y: gate.y, label: gate.label } : null;
    }

    if (mission.type === "space_station") {
      const station = this.spaceStations.find(
        (s) => s.id === mission.targetStationId
      );
      return station
        ? { x: station.x, y: station.y, label: station.name }
        : null;
    }

    return {
      x: ship.x + solarWind.directionX * 420,
      y: ship.y + solarWind.directionY * 420,
      label: "Clean Course",
    };
  }

  /**
   * Return mission summaries for HUD / Missions Log modal.
   * @returns {Array<object>}
   */
  getMissionSummaries() {
    return MISSION_DEFINITIONS.map((m, idx) => {
      let status = "pending";
      if (this.completedIds.has(m.id)) {
        status = "completed";
      } else if (!this.allCompleted && idx === this.missionIndex) {
        status = "active";
      }
      return {
        ...m,
        status,
      };
    });
  }

  /**
   * Serialize mission progress for Save / Continue persistence.
   * @returns {object}
   */
  toSnapshot() {
    return {
      missionIndex: this.missionIndex,
      completedIds: [...this.completedIds],
      allCompleted: this.allCompleted,
      visitedWindZones: [...this.visitedWindZones],
      dataCollectedCount: this.dataCollectedCount,
      collectedNodeIds: this.researchNodes
        .filter((n) => n.collected)
        .map((n) => n.id),
      cleanDistanceKm: Number(this.cleanDistanceKm.toFixed(1)),
      checkpointsPassed: this.checkpointsPassed,
      totalRewardsEarned: this.totalRewardsEarned,
    };
  }

  /**
   * Restore mission progress from a persisted snapshot.
   * @param {object} snapshot
   * @param {number} [shipX=0]
   * @param {number} [shipY=0]
   * @param {number} [windAngle=2.65]
   */
  loadSnapshot(snapshot, shipX = 0, shipY = 0, windAngle = 2.65) {
    if (!snapshot) {
      return;
    }
    this.reset(shipX, shipY, windAngle);
    this.missionIndex = clamp(
      Number(snapshot.missionIndex ?? 0),
      0,
      MISSION_DEFINITIONS.length - 1
    );
    this.completedIds = new Set(snapshot.completedIds ?? []);
    this.allCompleted = Boolean(snapshot.allCompleted);
    this.visitedWindZones = new Set(snapshot.visitedWindZones ?? []);
    this.dataCollectedCount = Math.max(0, Number(snapshot.dataCollectedCount ?? 0));
    const collectedSet = new Set(snapshot.collectedNodeIds ?? []);
    for (const node of this.researchNodes) {
      node.collected = collectedSet.has(node.id);
    }
    this.cleanDistanceKm = Math.max(0, Number(snapshot.cleanDistanceKm ?? 0));
    this.checkpointsPassed = Math.max(0, Number(snapshot.checkpointsPassed ?? 0));
    this.totalRewardsEarned = Math.max(0, Number(snapshot.totalRewardsEarned ?? 0));
  }

  /**
   * Render Space Stations, Research Data Probes, Checkpoint Gates, and Target Mission Indicators.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {import("../world/SpaceEnvironment.js").SpaceEnvironment} environment
   * @param {object} solarWind
   * @param {boolean} [reducedMotion=false]
   */
  render(ctx, camera, viewport, ship, environment, solarWind, reducedMotion = false) {
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    const mission = this.getCurrentMission();

    // 1. Orbital Space Stations.
    for (const station of this.spaceStations) {
      const sx = halfW + (station.x - camera.x);
      const sy = halfH + (station.y - camera.y);
      const r = station.dockRadius + 24;
      if (
        sx < -r ||
        sx > viewport.width + r ||
        sy < -r ||
        sy > viewport.height + r
      ) {
        continue;
      }

      const isTarget =
        !this.allCompleted &&
        mission.type === "space_station" &&
        mission.targetStationId === station.id;

      ctx.save();
      ctx.translate(sx, sy);

      // Docking zone ring.
      ctx.strokeStyle = isTarget
        ? "rgba(94, 227, 161, 0.72)"
        : "rgba(148, 197, 255, 0.28)";
      ctx.lineWidth = isTarget ? 2.2 : 1.3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, station.dockRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rotating station ring & solar arrays.
      ctx.rotate(reducedMotion ? 0 : this.time * 0.28);
      ctx.strokeStyle = "#cfe4ff";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#5ce1ff";
      ctx.fillRect(-40, -4, 14, 8);
      ctx.fillRect(26, -4, 14, 8);

      ctx.fillStyle = "#ffd479";
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Research Data Probes (highlighted during Mission 3).
    if (!this.allCompleted && mission.type === "research_data") {
      for (const node of this.researchNodes) {
        if (node.collected) continue;
        const nx = halfW + (node.x - camera.x);
        const ny = halfH + (node.y - camera.y);
        if (
          nx < -40 ||
          nx > viewport.width + 40 ||
          ny < -40 ||
          ny > viewport.height + 40
        ) {
          continue;
        }

        ctx.save();
        ctx.translate(nx, ny);
        ctx.rotate(reducedMotion ? 0 : this.time * 1.4);
        ctx.fillStyle = "rgba(182, 134, 255, 0.25)";
        ctx.beginPath();
        ctx.arc(0, 0, node.radius * 1.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#c89eff";
        ctx.strokeStyle = "#eef6ff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 12);
        ctx.lineTo(-12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Navigation Checkpoint Gates (Mission 5).
    if (!this.allCompleted && mission.type === "checkpoints") {
      for (let i = 0; i < this.checkpoints.length; i += 1) {
        const gate = this.checkpoints[i];
        const gx = halfW + (gate.x - camera.x);
        const gy = halfH + (gate.y - camera.y);
        if (
          gx < -60 ||
          gx > viewport.width + 60 ||
          gy < -60 ||
          gy > viewport.height + 60
        ) {
          continue;
        }

        const isNext = i === this.checkpointsPassed;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.strokeStyle = gate.passed
          ? "rgba(94, 227, 161, 0.4)"
          : isNext
            ? "#ffd479"
            : "rgba(148, 197, 255, 0.35)";
        ctx.lineWidth = isNext ? 2.6 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, gate.radius, 0, Math.PI * 2);
        ctx.stroke();

        if (isNext) {
          ctx.strokeStyle = "#5ce1ff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, gate.radius * 0.65, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 4. Mission Target Edge Indicator when target is off-screen.
    const target = this.getActiveTargetPosition(ship, environment, solarWind);
    if (target) {
      const tx = halfW + (target.x - camera.x);
      const ty = halfH + (target.y - camera.y);
      const onScreen =
        tx >= 0 && tx <= viewport.width && ty >= 0 && ty <= viewport.height;

      if (!onScreen) {
        const margin = 46;
        const angle = Math.atan2(ty - halfH, tx - halfW);
        const cx = clamp(tx, margin, viewport.width - margin);
        const cy = clamp(ty, margin + 56, viewport.height - margin - 76);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.fillStyle = "#5ee3a1";
        ctx.strokeStyle = "rgba(3, 8, 22, 0.9)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-8, -7);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  _grantRewards(mission, ship) {
    ship.sail.addCredits(mission.rewardCredits);
    this.totalRewardsEarned += mission.rewardCredits;
    if (ship.progression) {
      ship.progression.addResources(mission.rewardResources, mission.rewardXp ?? 60);
      ship.progression.stats.missionsCompleted += 1;
    }
    if (mission.rewardEnergy > 0) {
      ship.energy = clamp(ship.energy + mission.rewardEnergy, 0, 100);
    }
    if (mission.rewardRepair > 0) {
      ship.sail.repair(mission.rewardRepair);
      ship.hull = clamp(ship.hull + mission.rewardRepair * 0.6, 0, ship.maxHull);
    }
  }

  _prepareNextMission(ship, windAngle) {
    const next = this.getCurrentMission();
    this.visitedWindZones.clear();
    this.dataCollectedCount = 0;
    this.cleanDistanceKm = 0;
    this.checkpointsPassed = 0;
    this.lastAsteroidResetNotice = false;

    if (next.type === "checkpoints") {
      this.checkpoints = this._createCheckpoints(ship.x, ship.y, windAngle);
    }
  }

  _findPlanetByName(environment, name) {
    for (const sys of environment.solarSystems) {
      for (const p of sys.planets) {
        if (p.name === name) {
          return p;
        }
      }
    }
    return null;
  }

  _createSpaceStations() {
    return [
      {
        id: "solis_hub",
        name: "Solis Hub",
        x: -220,
        y: -260,
        dockRadius: 72,
      },
      {
        id: "helios_haven",
        name: "Helios Haven",
        x: 980,
        y: -780,
        dockRadius: 78,
      },
      {
        id: "vega_outpost",
        name: "Vega Outpost",
        x: -1120,
        y: 620,
        dockRadius: 74,
      },
    ];
  }

  _createResearchNodes() {
    return [
      { id: "probe_1", label: "Data Probe Alpha", x: -340, y: -180, radius: 28, collected: false },
      { id: "probe_2", label: "Data Probe Beta", x: 320, y: 260, radius: 28, collected: false },
      { id: "probe_3", label: "Data Probe Gamma", x: -640, y: 360, radius: 28, collected: false },
      { id: "probe_4", label: "Data Probe Delta", x: 640, y: -620, radius: 28, collected: false },
    ];
  }

  _createCheckpoints(shipX, shipY, windAngle) {
    const offsets = [-0.55, 0.45, -0.35];
    const gates = [];
    let cx = shipX;
    let cy = shipY;
    for (let i = 0; i < offsets.length; i += 1) {
      const a = windAngle + offsets[i];
      cx += Math.cos(a) * 320;
      cy += Math.sin(a) * 320;
      gates.push({
        label: `Checkpoint ${i + 1}`,
        x: cx,
        y: cy,
        radius: 44,
        passed: false,
      });
    }
    return gates;
  }
}
