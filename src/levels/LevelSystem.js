import { clamp } from "../utils/math.js";

export const LEVEL_DEFINITIONS = Object.freeze([
  {
    index: 0,
    id: "first_flight",
    name: "First Flight",
    subtitle: "Learn basic sail controls",
    difficulty: 1,
    description:
      "Angle your solar sail to catch the golden photon stream and glide to the First Flight Waypoint.",
    startPos: { x: 0, y: 0, vx: 12, vy: 4, rotation: 0.2, sailAngle: 0 },
    asteroidCount: 8,
    baseWind: { angle: 0.26, strength: 1.15 },
    weatherMode: "calm",
    completion: {
      type: "waypoint",
      targetPoint: { x: 240, y: 65, radius: 55, label: "Training Buoy" },
      minDistanceKm: 0,
    },
    rewards: {
      credits: 60,
      xp: 60,
      resources: { metalFragments: 4, navigationComponents: 2 },
      summary: "+60 Cr · +4 Metal · +2 Nav · +60 XP",
    },
  },
  {
    index: 1,
    id: "solar_drift",
    name: "Solar Drift",
    subtitle: "Navigate using changing solar winds",
    difficulty: 2,
    description:
      "Tack across shifting regional currents to reach the Drift Relay inside the Azure sector.",
    startPos: { x: 0, y: 0, vx: 10, vy: 6, rotation: 2.5, sailAngle: 12 },
    asteroidCount: 12,
    baseWind: null,
    weatherMode: "standard",
    completion: {
      type: "wind_waypoint",
      targetPoint: { x: -460, y: 310, radius: 58, label: "Drift Relay" },
      minWindZones: 1,
    },
    rewards: {
      credits: 80,
      xp: 85,
      resources: { researchData: 4, navigationComponents: 3 },
      summary: "+80 Cr · +4 Research · +3 Nav · +85 XP",
    },
  },
  {
    index: 2,
    id: "asteroid_passage",
    name: "Asteroid Passage",
    subtitle: "Avoid moving asteroids",
    difficulty: 3,
    description:
      "Thread through moving asteroid clusters and the Obsidian Narrows to reach the safe exit beacon.",
    startPos: { x: -160, y: 80, vx: 14, vy: 6, rotation: 2.7, sailAngle: 8 },
    asteroidCount: 24,
    baseWind: null,
    weatherMode: "standard",
    completion: {
      type: "waypoint",
      targetPoint: { x: -560, y: 240, radius: 58, label: "Passage Beacon" },
      minDistanceKm: 450,
    },
    rewards: {
      credits: 100,
      xp: 110,
      resources: { metalFragments: 8, repairMaterials: 3 },
      summary: "+100 Cr · +8 Metal · +3 Repair · +110 XP",
    },
  },
  {
    index: 3,
    id: "wind_reversal",
    name: "Wind Reversal",
    subtitle: "Handle changing solar wind directions",
    difficulty: 4,
    description:
      "Frequent wind shears reverse solar wind direction mid-flight. Re-trim your sail to reach the Reversal Spire.",
    startPos: { x: 0, y: 0, vx: 12, vy: -8, rotation: -0.65, sailAngle: 15 },
    asteroidCount: 14,
    baseWind: null,
    weatherMode: "reversal",
    completion: {
      type: "waypoint",
      targetPoint: { x: 420, y: -340, radius: 58, label: "Reversal Spire" },
      minDistanceKm: 350,
    },
    rewards: {
      credits: 120,
      xp: 135,
      resources: { navigationComponents: 6, researchData: 4 },
      summary: "+120 Cr · +6 Nav · +4 Research · +135 XP",
    },
  },
  {
    index: 4,
    id: "planetary_orbit",
    name: "Planetary Orbit",
    subtitle: "Navigate around planets",
    difficulty: 5,
    description:
      "Skirt safely around Solis Prime's solar corona and volcanic Pyros to scan ringed planet Aurelia.",
    startPos: { x: 220, y: -240, vx: 16, vy: -6, rotation: -0.4, sailAngle: 10 },
    asteroidCount: 14,
    baseWind: null,
    weatherMode: "standard",
    completion: {
      type: "planet",
      targetPlanetName: "Aurelia",
    },
    rewards: {
      credits: 140,
      xp: 160,
      resources: { researchData: 8, metalFragments: 5 },
      summary: "+140 Cr · +8 Research · +5 Metal · +160 XP",
    },
  },
  {
    index: 5,
    id: "solar_storm",
    name: "Solar Storm",
    subtitle: "Survive powerful solar wind bursts",
    difficulty: 6,
    description:
      "Endure intense solar wind bursts and reach Solis Drydock shelter before storm wear overwhelms your sail.",
    startPos: { x: 180, y: 140, vx: -12, vy: -10, rotation: -2.4, sailAngle: 0 },
    asteroidCount: 16,
    baseWind: null,
    weatherMode: "storm",
    completion: {
      type: "waypoint",
      targetPoint: { x: -240, y: -260, radius: 84, label: "Solis Drydock" },
      minDistanceKm: 600,
    },
    rewards: {
      credits: 165,
      xp: 190,
      resources: { repairMaterials: 6, metalFragments: 6 },
      repairKitsBonus: 1,
      summary: "+165 Cr · +6 Repair · +1 Kit · +190 XP",
    },
  },
  {
    index: 6,
    id: "deep_space",
    name: "Deep Space",
    subtitle: "Travel through weak wind regions",
    difficulty: 7,
    description:
      "Conserve momentum across the shadowed Umbral Void where solar wind fades and reach the Deep Observatory.",
    startPos: { x: -340, y: -740, vx: -14, vy: -14, rotation: -2.2, sailAngle: 0 },
    asteroidCount: 16,
    baseWind: null,
    weatherMode: "standard",
    completion: {
      type: "weak_waypoint",
      targetPoint: { x: -760, y: -1180, radius: 62, label: "Deep Observatory" },
      minDistanceKm: 400,
    },
    rewards: {
      credits: 190,
      xp: 220,
      resources: { researchData: 10, navigationComponents: 8 },
      summary: "+190 Cr · +10 Research · +8 Nav · +220 XP",
    },
  },
  {
    index: 7,
    id: "final_voyage",
    name: "Final Voyage",
    subtitle: "Complete a difficult long-distance mission",
    difficulty: 8,
    description:
      "Master every solar wind current, storm burst, and obstacle field across 1,800 km to dock at Helios Haven.",
    startPos: { x: -420, y: 340, vx: 16, vy: -12, rotation: -0.6, sailAngle: 12 },
    asteroidCount: 22,
    baseWind: null,
    weatherMode: "unstable",
    completion: {
      type: "waypoint",
      targetPoint: { x: 980, y: -780, radius: 78, label: "Helios Haven" },
      minDistanceKm: 1800,
    },
    rewards: {
      credits: 300,
      xp: 350,
      resources: {
        metalFragments: 15,
        researchData: 12,
        repairMaterials: 8,
        navigationComponents: 10,
      },
      summary: "+300 Cr · Full Resource Cache · +350 XP",
    },
  },
]);

/**
 * Manages the 8 playable Solar Sail levels, difficulty configurations,
 * completion conditions, rewards, and persistent level unlocking.
 */
export class LevelSystem {
  /**
   * @param {object} [options]
   */
  constructor(options = {}) {
    this.unlockedLevelIndex = clamp(
      options.unlockedLevelIndex ?? 0,
      0,
      LEVEL_DEFINITIONS.length - 1
    );
    this.completedLevelIds = new Set(options.completedLevelIds ?? []);
    this.currentLevelIndex = 0;
    this.levelDistanceKm = 0;
    this.levelCompleted = false;
    this.visitedWeakZone = false;
    this.visitedWindZones = new Set();
    this.time = 0;
  }

  /**
   * Return the active level definition.
   * @returns {object}
   */
  getCurrentLevel() {
    return (
      LEVEL_DEFINITIONS[this.currentLevelIndex] ?? LEVEL_DEFINITIONS[0]
    );
  }

  /**
   * Check whether a level index is unlocked.
   * @param {number} index
   * @returns {boolean}
   */
  isUnlocked(index) {
    return index >= 0 && index <= this.unlockedLevelIndex;
  }

  /**
   * Start or reset runtime tracking for a specific level index.
   * @param {number} index
   * @returns {object} Level definition.
   */
  startLevel(index) {
    const safeIdx = clamp(index, 0, LEVEL_DEFINITIONS.length - 1);
    this.currentLevelIndex = safeIdx;
    this.levelDistanceKm = 0;
    this.levelCompleted = false;
    this.visitedWeakZone = false;
    this.visitedWindZones.clear();
    this.time = 0;
    return this.getCurrentLevel();
  }

  /**
   * Evaluate current level completion condition and grant rewards & unlock next level.
   *
   * @param {number} dt
   * @param {object} ctx
   * @param {import("../entities/Spaceship.js").Spaceship} ctx.ship
   * @param {import("../world/SpaceEnvironment.js").SpaceEnvironment} ctx.environment
   * @param {object} ctx.solarWind
   * @param {number} ctx.movedDistanceKm
   * @param {boolean} [ctx.inWeakZone=false]
   * @returns {{
   *   completedLevel: object | null,
   *   unlockedNextIndex: number | null,
   *   progress: number,
   *   progressLabel: string,
   *   targetPoint: { x: number, y: number, radius: number, label: string } | null
   * }}
   */
  update(dt, { ship, environment, solarWind, movedDistanceKm, inWeakZone = false }) {
    this.time += dt;
    const level = this.getCurrentLevel();
    const comp = level.completion;

    if (!this.levelCompleted) {
      this.levelDistanceKm += Math.max(0, movedDistanceKm);
      if (solarWind.regionName && solarWind.regionName !== "Interstellar Drift") {
        this.visitedWindZones.add(solarWind.regionName);
      }
      if (inWeakZone || solarWind.strength <= 0.65) {
        this.visitedWeakZone = true;
      }
    }

    const target = this._resolveTarget(level, environment);
    if (this.levelCompleted) {
      return {
        completedLevel: null,
        unlockedNextIndex: null,
        progress: 1,
        progressLabel: `${level.name} Complete`,
        targetPoint: target,
      };
    }

    let isMet = false;
    let progress = 0;
    let progressLabel = level.subtitle;

    if (comp.type === "planet" && target) {
      const dist = Math.hypot(ship.x - target.x, ship.y - target.y);
      progress = clamp(1 - (dist - target.radius) / 700, 0, 1);
      progressLabel = `Reach ${target.label} (${Math.round(Math.max(0, (dist - target.radius) * 3.8))} km)`;
      if (dist <= target.radius) {
        isMet = true;
      }
    } else if (target) {
      const dist = Math.hypot(ship.x - target.x, ship.y - target.y);
      const distNeeded = comp.minDistanceKm ?? 0;
      const distMet = this.levelDistanceKm >= distNeeded;
      const zoneMet =
        comp.type === "wind_waypoint"
          ? this.visitedWindZones.size >= (comp.minWindZones ?? 1)
          : comp.type === "weak_waypoint"
            ? this.visitedWeakZone
            : true;

      const waypointProgress = clamp(1 - (dist - target.radius) / 900, 0, 1);
      const travelProgress =
        distNeeded > 0 ? clamp(this.levelDistanceKm / distNeeded, 0, 1) : 1;
      progress = distNeeded > 0 ? (waypointProgress + travelProgress) * 0.5 : waypointProgress;

      if (distNeeded > 0 && !distMet) {
        progressLabel = `${Math.round(this.levelDistanceKm)} / ${distNeeded} km · ${target.label}`;
      } else {
        progressLabel = `Reach ${target.label} (${Math.round(Math.max(0, (dist - target.radius) * 3.8))} km)`;
      }

      if (dist <= target.radius && distMet && zoneMet) {
        isMet = true;
        progress = 1;
      }
    }

    let unlockedNextIndex = null;
    if (isMet) {
      this.levelCompleted = true;
      this.completedLevelIds.add(level.id);
      this._grantRewards(level, ship);

      if (
        this.currentLevelIndex + 1 < LEVEL_DEFINITIONS.length &&
        this.unlockedLevelIndex < this.currentLevelIndex + 1
      ) {
        this.unlockedLevelIndex = this.currentLevelIndex + 1;
        unlockedNextIndex = this.unlockedLevelIndex;
      }

      return {
        completedLevel: level,
        unlockedNextIndex,
        progress: 1,
        progressLabel: `${level.name} Complete`,
        targetPoint: target,
      };
    }

    return {
      completedLevel: null,
      unlockedNextIndex: null,
      progress,
      progressLabel,
      targetPoint: target,
    };
  }

  /**
   * Return summaries for all 8 levels with lock/completion state.
   * @returns {Array<object>}
   */
  getLevelSummaries() {
    return LEVEL_DEFINITIONS.map((lvl) => ({
      ...lvl,
      unlocked: this.isUnlocked(lvl.index),
      completed: this.completedLevelIds.has(lvl.id),
      active: lvl.index === this.currentLevelIndex,
    }));
  }

  /**
   * Render the active level's target beacon in world space.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   * @param {import("../world/SpaceEnvironment.js").SpaceEnvironment} environment
   */
  render(ctx, camera, viewport, environment) {
    if (this.levelCompleted) {
      return;
    }
    const level = this.getCurrentLevel();
    const target = this._resolveTarget(level, environment);
    if (!target) {
      return;
    }

    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    const tx = halfW + (target.x - camera.x);
    const ty = halfH + (target.y - camera.y);
    const r = target.radius;

    if (
      tx < -r - 20 ||
      tx > viewport.width + r + 20 ||
      ty < -r - 20 ||
      ty > viewport.height + r + 20
    ) {
      return;
    }

    ctx.save();
    ctx.strokeStyle = "rgba(255, 212, 121, 0.72)";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * Serialize persistent campaign unlock state and active level progress.
   * @returns {object}
   */
  toCampaignSnapshot() {
    return {
      unlockedLevelIndex: this.unlockedLevelIndex,
      completedLevelIds: [...this.completedLevelIds],
      currentLevelIndex: this.currentLevelIndex,
    };
  }

  /**
   * Restore persistent campaign unlock state.
   * @param {object} snapshot
   */
  loadCampaignSnapshot(snapshot) {
    if (!snapshot) {
      return;
    }
    this.unlockedLevelIndex = clamp(
      Number(snapshot.unlockedLevelIndex ?? 0),
      0,
      LEVEL_DEFINITIONS.length - 1
    );
    this.completedLevelIds = new Set(snapshot.completedLevelIds ?? []);
    this.currentLevelIndex = clamp(
      Number(snapshot.currentLevelIndex ?? 0),
      0,
      this.unlockedLevelIndex
    );
  }

  _resolveTarget(level, environment) {
    const comp = level.completion;
    if (comp.type === "planet") {
      for (const sys of environment.solarSystems) {
        for (const p of sys.planets) {
          if (p.name === comp.targetPlanetName) {
            return {
              x: p.x,
              y: p.y,
              radius: p.radius + 95,
              label: p.name,
            };
          }
        }
      }
      return null;
    }
    return comp.targetPoint ?? null;
  }

  _grantRewards(level, ship) {
    const r = level.rewards;
    ship.sail.addCredits(r.credits ?? 0);
    if (r.repairKitsBonus) {
      ship.damage.addRepairKits(r.repairKitsBonus);
    }
    if (ship.progression) {
      ship.progression.addResources(r.resources ?? {}, r.xp ?? 60);
    }
  }
}
