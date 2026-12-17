import { clamp, lerp, wrap } from "../utils/math.js";
import { Spaceship, normalizeAngle } from "../entities/Spaceship.js";
import { Starfield } from "../world/Starfield.js";
import { SpaceEnvironment } from "../world/SpaceEnvironment.js";
import { AsteroidField } from "../world/AsteroidField.js";
import { NavigationBeacons } from "../world/NavigationBeacons.js";
import { SpaceHazards } from "../world/SpaceHazards.js";
import { SpaceConditions } from "../world/SpaceConditions.js";
import { RepairStations } from "../world/RepairStations.js";
import { SolarWindNavigator } from "../navigation/SolarWindNavigator.js";
import { MissionSystem } from "../missions/MissionSystem.js";
import { LevelSystem } from "../levels/LevelSystem.js";
import { BlackHoleSystem } from "../world/BlackHoleSystem.js";
import { CometChaseSystem } from "../world/CometChaseSystem.js";
import { MagneticStormSystem } from "../world/MagneticStormSystem.js";
import { RingPlanetSystem } from "../world/RingPlanetSystem.js";
import { TwinStarSystem } from "../world/TwinStarSystem.js";
import { DebrisFieldSystem } from "../world/DebrisFieldSystem.js";
import { NebulaMazeSystem } from "../world/NebulaMazeSystem.js";
import { DeepSpaceFinaleSystem } from "../world/DeepSpaceFinaleSystem.js";
import { SolarEclipseSystem } from "../world/SolarEclipseSystem.js";
import { GalacticGatewaySystem } from "../world/GalacticGatewaySystem.js";
import { QuantumTunnelSystem } from "../world/QuantumTunnelSystem.js";
import { CrystalNebulaSystem } from "../world/CrystalNebulaSystem.js";
import { PlanetarySlingshotSystem } from "../world/PlanetarySlingshotSystem.js";
import { PulsarEscapeSystem } from "../world/PulsarEscapeSystem.js";
import { GalaxyEdgeSystem } from "../world/GalaxyEdgeSystem.js";

export const OBJECTIVES = [
  { title: "Catch the Solar Wind", targetKm: 1000 },
  { title: "Ride the Photon Gust", targetKm: 3500 },
  { title: "Cross the Inner Belt", targetKm: 8000 },
  { title: "Deep Space Cruise", targetKm: 15000 },
];

/**
 * Interactive Phase 5 gameplay scene combining explorable 2D space environment,
 * solar wind regions, smooth parallax camera, and sail-angle physics.
 */
export class GameplayScene {
  constructor() {
    this.starfield = new Starfield();
    this.environment = new SpaceEnvironment();
    this.ship = new Spaceship();
    this.asteroids = new AsteroidField();
    this.hazards = new SpaceHazards();
    this.conditions = new SpaceConditions();
    this.repairStations = new RepairStations();
    this.beacons = new NavigationBeacons();
    this.navigator = new SolarWindNavigator();
    this.missions = new MissionSystem();
    this.levels = new LevelSystem();
    this.blackHole = new BlackHoleSystem();
    this.cometChase = new CometChaseSystem();
    this.magneticStorm = new MagneticStormSystem();
    this.ringPlanet = new RingPlanetSystem();
    this.twinStar = new TwinStarSystem();
    this.debrisField = new DebrisFieldSystem();
    this.nebulaMaze = new NebulaMazeSystem();
    this.deepSpaceFinale = new DeepSpaceFinaleSystem();
    this.solarEclipse = new SolarEclipseSystem();
    this.galacticGateway = new GalacticGatewaySystem();
    this.quantumTunnel = new QuantumTunnelSystem();
    this.crystalNebula = new CrystalNebulaSystem();
    this.planetarySlingshot = new PlanetarySlingshotSystem();
    this.pulsarEscape = new PulsarEscapeSystem();
    this.galaxyEdge = new GalaxyEdgeSystem();

    this.context = null;
    this.time = 0;
    this.viewport = { width: 1280, height: 720 };

    this.camera = { x: 0, y: 0, shake: 0 };
    this.solarWind = {
      strength: 1.08,
      angle: 2.65,
      targetAngle: 2.65,
      directionX: Math.cos(2.65),
      directionY: Math.sin(2.65),
      regionName: "Solis Tailstream",
      systemName: "Solis Prime",
    };

    this.distanceTravelled = 0;
    this.objectiveIndex = 0;
    this.collisionCount = 0;
    this.debrisSalvaged = 0;
    this.passagesCleared = 0;
    this.nearBoundary = false;
    this._recoveryBannerTimer = 0;
    this._missionToastTimer = 0;
    this._missionToastText = "";
    this._missionProgress = 0;
    this._missionProgressLabel = "";
    this._conditionAlert = null;
    this._conditionKind = "nominal";
    this._dockedRepairStation = null;
    this._levelProgress = 0;
    this._levelProgressLabel = "";
    this.isGameOver = false;

    this._hudEmitTimer = 0;
    this._touchTurn = 0;
    this._touchBoost = false;
    this._touchBrake = false;
    this._reducedMotion = false;
    this._manualWindOverride = false;

    this._windParticles = this._createWindParticles(56);
  }

  get sailAngle() {
    return this.ship.sailAngle;
  }

  set sailAngle(val) {
    this.ship.setSailAngle(val);
  }

  get energy() {
    return this.ship.energy;
  }

  set energy(val) {
    this.ship.energy = clamp(val, 0, 100);
  }

  get shipSpeed() {
    return this.ship.getSpeed();
  }

  get solarWindStrength() {
    return this.solarWind.strength;
  }

  /**
   * Initialize scene with shared engine services.
   * @param {object} context
   */
  init(context) {
    this.context = context;
  }

  /**
   * Enter gameplay scene, optionally restoring a saved run snapshot.
   * @param {object} [data]
   */
  enter(data) {
    if (data?.snapshot) {
      this.loadSnapshot(data.snapshot);
    } else if (typeof data?.levelIndex === "number") {
      this.startLevel(data.levelIndex);
    } else if (data?.reset) {
      this.startLevel(this.levels.currentLevelIndex);
    } else {
      this._emitHudState();
    }
  }

  /**
   * Apply updated graphics/motion preferences.
   * @param {object} settings
   */
  applySettings(settings = {}) {
    this.environment.applySettings(settings);
    if (typeof settings.reducedMotion === "boolean") {
      this._reducedMotion = settings.reducedMotion;
    }
  }

  /**
   * Explicitly set solar wind angle (radians) and strength (useful for testing).
   * @param {number} angleRad
   * @param {number} [strength]
   */
  setSolarWind(angleRad, strength) {
    this._manualWindOverride = true;
    this.solarWind.angle = normalizeAngle(angleRad);
    this.solarWind.targetAngle = this.solarWind.angle;
    this.solarWind.directionX = Math.cos(this.solarWind.angle);
    this.solarWind.directionY = Math.sin(this.solarWind.angle);
    if (typeof strength === "number") {
      this.solarWind.strength = Math.max(0, strength);
    }
  }

  /**
   * Reset spacecraft, environment, asteroids, beacons, and mission progress.
   * @param {number} [levelIndex]
   */
  resetRun(levelIndex) {
    return this.startLevel(levelIndex ?? this.levels.currentLevelIndex);
  }

  /**
   * Initialize and launch a specific playable level (0..7) with its physics & hazards.
   * @param {number} levelIndex
   * @returns {object} Started level definition.
   */
  startLevel(levelIndex = 0) {
    this._manualWindOverride = false;
    const level = this.levels.startLevel(levelIndex);

    this.ship.reset();
    this.ship.x = level.startPos.x;
    this.ship.y = level.startPos.y;
    this.ship.vx = level.startPos.vx;
    this.ship.vy = level.startPos.vy;
    this.ship.rotation = level.startPos.rotation;
    this.ship.setSailAngle(level.startPos.sailAngle);
    this.ship.visualSailAngle = level.startPos.sailAngle;

    this.environment.reset();

    const windSample = this.environment.sampleSolarWind(this.ship.x, this.ship.y);
    const initialWind = level.baseWind ?? windSample;
    this.solarWind.angle = initialWind.angle;
    this.solarWind.targetAngle = initialWind.angle;
    this.solarWind.strength = initialWind.strength;
    this.solarWind.directionX = Math.cos(initialWind.angle);
    this.solarWind.directionY = Math.sin(initialWind.angle);
    this.solarWind.regionName = windSample.regionName;
    this.solarWind.systemName = windSample.systemName;

    this.asteroids.count = level.asteroidCount ?? 16;
    this.asteroids.reset(this.ship.x, this.ship.y);
    this.hazards.reset();
    this.conditions.reset();
    this.conditions.setWeatherMode(level.weatherMode ?? "standard");
    this.blackHole.configure(level.blackHole ?? null);
    this.cometChase.configure(level.cometChase ?? null);
    this.magneticStorm.configure(level.magneticStorm ?? null);
    this.ringPlanet.configure(level.ringPlanet ?? null);
    this.twinStar.configure(level.twinStar ?? null);
    this.debrisField.configure(level.debrisField ?? null);
    this.nebulaMaze.configure(level.nebulaMaze ?? null);
    this.deepSpaceFinale.configure(level.deepSpaceFinale ?? null);
    this.solarEclipse.configure(level.solarEclipse ?? null);
    this.galacticGateway.configure(level.galacticGateway ?? null);
    this.quantumTunnel.configure(level.quantumTunnel ?? null);
    this.crystalNebula.configure(level.crystalNebula ?? null);
    this.planetarySlingshot.configure(level.planetarySlingshot ?? null);
    this.pulsarEscape.configure(level.pulsarEscape ?? null);
    this.galaxyEdge.configure(level.galaxyEdge ?? null);
    this.repairStations.reset();
    this._dockedRepairStation = null;
    this.beacons.reset(
      this.ship.x,
      this.ship.y,
      this.solarWind.angle,
      this.environment.boundaryRadius * 0.85
    );
    this.navigator.reset(this.ship.x, this.ship.y);
    this.missions.reset(this.ship.x, this.ship.y, this.solarWind.angle);
    this.camera = { x: this.ship.x, y: this.ship.y, shake: 0 };
    this.distanceTravelled = 0;
    this.objectiveIndex = 0;
    this.collisionCount = 0;
    this.debrisSalvaged = 0;
    this.passagesCleared = 0;
    this.nearBoundary = false;
    this._recoveryBannerTimer = 0;
    this._missionToastTimer = 0;
    this._missionToastText = "";
    this._missionProgress = 0;
    this._missionProgressLabel = "";
    this._levelProgress = 0;
    this._levelProgressLabel = level.subtitle;
    this.isGameOver = false;
    this._conditionAlert = null;
    this._conditionKind = "nominal";
    this._touchTurn = 0;
    this._touchBoost = false;
    this._touchBrake = false;
    this._emitHudState();
    return level;
  }

  /**
   * Restore spacecraft and mission progress from a persisted snapshot.
   * @param {object} snapshot
   */
  loadSnapshot(snapshot) {
    this._manualWindOverride = false;
    this.ship.x = Number(snapshot.x ?? 0);
    this.ship.y = Number(snapshot.y ?? 0);
    this.ship.vx = Number(snapshot.vx ?? 12);
    this.ship.vy = Number(snapshot.vy ?? 4);
    this.ship.rotation = Number(snapshot.rotation ?? -0.35);
    this.ship.setSailAngle(Number(snapshot.sailAngle ?? 12));
    this.ship.visualSailAngle = this.ship.sailAngle;
    this.ship.energy = clamp(Number(snapshot.energy ?? 85), 0, 100);
    this.ship.hull = clamp(Number(snapshot.hull ?? this.ship.maxHull), 1, this.ship.maxHull);

    const windSample = this.environment.sampleSolarWind(this.ship.x, this.ship.y);
    this.solarWind.angle = Number(snapshot.solarWindAngle ?? windSample.angle);
    this.solarWind.targetAngle = this.solarWind.angle;
    this.solarWind.strength = clamp(
      Number(snapshot.solarWindStrength ?? windSample.strength),
      0.5,
      2.0
    );
    this.solarWind.directionX = Math.cos(this.solarWind.angle);
    this.solarWind.directionY = Math.sin(this.solarWind.angle);
    this.solarWind.regionName = windSample.regionName;
    this.solarWind.systemName = windSample.systemName;

    this.distanceTravelled = Math.max(0, Number(snapshot.distanceTravelled ?? 0));
    this.objectiveIndex = clamp(
      Math.floor(Number(snapshot.objectiveIndex ?? 0)),
      0,
      OBJECTIVES.length - 1
    );
    this.collisionCount = Math.max(0, Number(snapshot.collisionCount ?? 0));
    this.debrisSalvaged = Math.max(0, Number(snapshot.debrisSalvaged ?? 0));
    this.passagesCleared = Math.max(0, Number(snapshot.passagesCleared ?? 0));

    this.camera = { x: this.ship.x, y: this.ship.y, shake: 0 };
    this.asteroids.reset(this.ship.x, this.ship.y);
    this.hazards.reset();
    this.conditions.reset();
    if (snapshot.damage) {
      this.ship.damage.loadSnapshot(snapshot.damage);
    }
    if (snapshot.repairStations) {
      this.repairStations.loadSnapshot(snapshot.repairStations);
    } else {
      this.repairStations.reset();
    }
    if (snapshot.progression) {
      this.ship.progression.loadSnapshot(snapshot.progression);
      this.ship.maxHull =
        this.ship.baseMaxHull +
        this.ship.progression.getShipModifiers().maxHullBonus;
      this.ship.hull = clamp(
        Number(snapshot.hull ?? this.ship.maxHull),
        1,
        this.ship.maxHull
      );
    }
    this._dockedRepairStation = null;
    this.beacons.reset(
      this.ship.x,
      this.ship.y,
      this.solarWind.angle,
      this.environment.boundaryRadius * 0.85
    );
    this.beacons.beaconsCollected = Math.max(0, Number(snapshot.beaconsCollected ?? 0));
    if (snapshot.sail) {
      this.ship.sail.loadSnapshot(snapshot.sail);
      this.ship.sailDeployment = this.ship.sail.isDeployed ? 1 : 0;
    }
    this.navigator.restore(
      Number(snapshot.destinationIndex ?? 0),
      Number(snapshot.destinationsReached ?? 0),
      this.ship.x,
      this.ship.y
    );
    if (snapshot.missions) {
      this.missions.loadSnapshot(
        snapshot.missions,
        this.ship.x,
        this.ship.y,
        this.solarWind.angle
      );
    } else {
      this.missions.reset(this.ship.x, this.ship.y, this.solarWind.angle);
    }
    if (typeof snapshot.levelIndex === "number") {
      this.levels.startLevel(snapshot.levelIndex);
    }
    this.blackHole.configure(this.levels.getCurrentLevel().blackHole ?? null);
    this.cometChase.configure(this.levels.getCurrentLevel().cometChase ?? null);
    this.magneticStorm.configure(
      this.levels.getCurrentLevel().magneticStorm ?? null
    );
    this.ringPlanet.configure(
      this.levels.getCurrentLevel().ringPlanet ?? null
    );
    this.twinStar.configure(
      this.levels.getCurrentLevel().twinStar ?? null
    );
    this.debrisField.configure(
      this.levels.getCurrentLevel().debrisField ?? null
    );
    this.nebulaMaze.configure(
      this.levels.getCurrentLevel().nebulaMaze ?? null
    );
    this.deepSpaceFinale.configure(
      this.levels.getCurrentLevel().deepSpaceFinale ?? null
    );
    this.solarEclipse.configure(
      this.levels.getCurrentLevel().solarEclipse ?? null
    );
    this.galacticGateway.configure(
      this.levels.getCurrentLevel().galacticGateway ?? null
    );
    this.quantumTunnel.configure(
      this.levels.getCurrentLevel().quantumTunnel ?? null
    );
    this.crystalNebula.configure(
      this.levels.getCurrentLevel().crystalNebula ?? null
    );
    this.planetarySlingshot.configure(
      this.levels.getCurrentLevel().planetarySlingshot ?? null
    );
    this.pulsarEscape.configure(
      this.levels.getCurrentLevel().pulsarEscape ?? null
    );
    this._emitHudState();
  }

  /**
   * Capture serializable flight state for Continue persistence.
   * @returns {object}
   */
  getSaveSnapshot() {
    return {
      x: Number(this.ship.x.toFixed(1)),
      y: Number(this.ship.y.toFixed(1)),
      vx: Number(this.ship.vx.toFixed(2)),
      vy: Number(this.ship.vy.toFixed(2)),
      rotation: Number(this.ship.rotation.toFixed(4)),
      sailAngle: Number(this.ship.sailAngle.toFixed(2)),
      shipSpeed: Number(this.ship.getSpeed().toFixed(2)),
      solarWindAngle: Number(this.solarWind.angle.toFixed(4)),
      solarWindStrength: Number(this.solarWind.strength.toFixed(3)),
      energy: Number(this.ship.energy.toFixed(2)),
      hull: Number(this.ship.hull.toFixed(1)),
      distanceTravelled: Number(this.distanceTravelled.toFixed(1)),
      objectiveIndex: this.objectiveIndex,
      collisionCount: this.collisionCount,
      debrisSalvaged: this.debrisSalvaged,
      passagesCleared: this.passagesCleared,
      beaconsCollected: this.beacons.beaconsCollected,
      destinationIndex: this.navigator.destinationIndex,
      destinationsReached: this.navigator.destinationsReached,
      sail: this.ship.sail.toSnapshot(),
      damage: this.ship.damage.toSnapshot(),
      repairStations: this.repairStations.toSnapshot(),
      progression: this.ship.progression.toSnapshot(),
      missions: this.missions.toSnapshot(),
      levelIndex: this.levels.currentLevelIndex,
    };
  }

  /**
   * Consume 1 collected Repair Resource Kit to repair ship health & sail durability.
   * @returns {{ success: boolean, hullRestored: number, sailRestored: number }}
   */
  useRepairKit() {
    const res = this.ship.useRepairKit();
    if (res.success) {
      this._emitHudState();
      this.context?.events?.emit("sail:repaired", res);
    }
    return res;
  }

  /**
   * Toggle between deployed and folded sail states.
   * @returns {boolean} New deployed state.
   */
  toggleSailDeployment() {
    const deployed = this.ship.setSailDeployed();
    this._emitHudState();
    this.context?.events?.emit("sail:updated", this.ship.sail.toSnapshot());
    return deployed;
  }

  /**
   * Perform a quick energy-powered field repair of the sail.
   * @returns {{ repaired: number, energySpent: number }}
   */
  repairSailField() {
    const res = this.ship.repairSailWithEnergy();
    if (res.repaired > 0) {
      this._emitHudState();
      this.context?.events?.emit("sail:repaired", res);
    }
    return res;
  }

  /**
   * Set virtual ship turn direction (-1 left, 0 neutral, +1 right) for touch buttons.
   * @param {number} direction
   */
  setTouchSteer(direction) {
    this._touchTurn = clamp(direction, -1, 1);
  }

  /**
   * Set virtual boost button state for touch controls.
   * @param {boolean} active
   */
  setTouchBoost(active) {
    this._touchBoost = Boolean(active);
  }

  /**
   * Set virtual retro-brake button state for touch controls.
   * @param {boolean} active
   */
  setTouchBrake(active) {
    this._touchBrake = Boolean(active);
  }

  /**
   * Adjust sail angle directly by delta degrees.
   * @param {number} deltaDegrees
   */
  adjustSailAngle(deltaDegrees) {
    this.ship.adjustSailAngle(deltaDegrees);
    this._emitHudState();
  }

  /**
   * Forward viewport resize events to starfield parallax layer.
   * @param {object} viewport
   */
  resize(viewport) {
    this.viewport = viewport;
    this.starfield.resize(viewport);
  }

  /**
   * Advance environment, wind regions, sail physics, collisions, camera, and beacons.
   * @param {number} dt
   * @param {object} frameContext
   */
  update(dt, frameContext) {
    this.time += dt;
    const input = frameContext?.input ?? null;

    this.environment.update(dt);
    this.hazards.update(dt);
    this.conditions.update(dt);
    this.starfield.update(dt, input);
    this._recoveryBannerTimer = Math.max(0, this._recoveryBannerTimer - dt);
    this._missionToastTimer = Math.max(0, this._missionToastTimer - dt);

    let weakZoneActive = false;
    if (!this._manualWindOverride) {
      const currentLevel = this.levels.getCurrentLevel();
      const baseSample = this.environment.sampleSolarWind(this.ship.x, this.ship.y);
      const nearStart =
        Math.hypot(
          this.ship.x - currentLevel.startPos.x,
          this.ship.y - currentLevel.startPos.y
        ) < 360;
      const windInput = this.cometChase.active
        ? this.cometChase.applyWindCurrent(baseSample, this.ship.x, this.ship.y)
        : this.magneticStorm.active
          ? this.magneticStorm.applyStormWind(baseSample, this.ship.x, this.ship.y)
          : this.ringPlanet.active
            ? this.ringPlanet.applyRingWind(baseSample, this.ship.x, this.ship.y)
            : this.twinStar.active
              ? this.twinStar.computeCombinedWind(baseSample, this.ship.x, this.ship.y)
              : this.debrisField.active
                ? this.debrisField.applyGraveyardWind(baseSample, this.ship.x, this.ship.y)
                : this.nebulaMaze.active
                  ? this.nebulaMaze.applyNebulaWind(baseSample, this.ship.x, this.ship.y)
                  : this.deepSpaceFinale.active
                    ? this.deepSpaceFinale.applyFrontierWind(baseSample, this.ship.x, this.ship.y)
                    : this.solarEclipse.active
                      ? this.solarEclipse.applyEclipseWind(baseSample)
                      : this.galacticGateway.active
                        ? this.galacticGateway.applyGatewayWind(baseSample, this.ship.x, this.ship.y)
                        : this.quantumTunnel.active
                          ? this.quantumTunnel.applyTunnelWind(baseSample, this.ship.x, this.ship.y)
                          : this.crystalNebula.active
                            ? this.crystalNebula.applyCrystalWind(baseSample, this.ship.x, this.ship.y)
                            : this.planetarySlingshot.active
                              ? this.planetarySlingshot.applySlingshotWind(baseSample, this.ship.x, this.ship.y)
                              : this.pulsarEscape.active
                                ? this.pulsarEscape.applyPulsarWind(baseSample, this.ship.x, this.ship.y)
                                : this.galaxyEdge.active
                                  ? this.galaxyEdge.applyGalaxyEdgeWind(baseSample, this.ship.x, this.ship.y)
                                  : currentLevel.blackHole
            ? {
                ...baseSample,
                strength: Math.max(1.22, baseSample.strength),
              }
            : currentLevel.baseWind && nearStart
              ? {
                  ...baseSample,
                  angle: currentLevel.baseWind.angle,
                  strength: currentLevel.baseWind.strength,
                }
              : baseSample;
      const conditioned = this.conditions.applyWindConditions(
        windInput,
        this.ship.x,
        this.ship.y
      );
      weakZoneActive =
        Boolean(conditioned.weakZoneName) || Boolean(windInput.weakZoneActive);
      this.solarWind.regionName = conditioned.regionName;
      this.solarWind.systemName = baseSample.systemName;
      this.solarWind.targetAngle = conditioned.angle;
      this._conditionAlert = conditioned.conditionAlert;
      this._conditionKind = conditioned.conditionKind;

      const strengthRate =
        this.conditions.weatherPhase === "solar_burst" ||
        this.cometChase.active ||
        this.magneticStorm.active ||
        this.debrisField.active ||
        this.solarEclipse.active ||
        this.galacticGateway.active ||
        this.quantumTunnel.active ||
        this.crystalNebula.active ||
        this.planetarySlingshot.active ||
        this.pulsarEscape.active ||
        this.galaxyEdge.active
          ? 5.0
          : 2.2;
      const angleRate =
        this.conditions.weatherPhase === "wind_shear" ||
        windInput.windShiftActive ||
        this.magneticStorm.active ||
        this.debrisField.active ||
        this.solarEclipse.active ||
        this.galacticGateway.active ||
        this.quantumTunnel.active ||
        this.crystalNebula.active ||
        this.planetarySlingshot.active ||
        this.pulsarEscape.active ||
        this.galaxyEdge.active
          ? 5.5
          : 1.6;

      this.solarWind.strength = lerp(
        this.solarWind.strength,
        conditioned.strength,
        Math.min(1, dt * strengthRate)
      );
      const angleDiff = normalizeAngle(
        this.solarWind.targetAngle - this.solarWind.angle
      );
      this.solarWind.angle = normalizeAngle(
        this.solarWind.angle + angleDiff * Math.min(1, dt * angleRate)
      );
      this.solarWind.directionX = Math.cos(this.solarWind.angle);
      this.solarWind.directionY = Math.sin(this.solarWind.angle);
    }

    const controls = this._processInputs(input);
    const prevX = this.ship.x;
    const prevY = this.ship.y;

    this.ship.update(controls, dt, this.solarWind, this._reducedMotion);

    // Space environment interactions (planets, stars, dangerous planetary regions, debris).
    const envInteraction = this.environment.checkInteractions(this.ship, dt);
    if (envInteraction.salvagedDebris > 0) {
      this.debrisSalvaged += envInteraction.salvagedDebris;
      this.ship.sail.addCredits(envInteraction.salvagedDebris * 25);
      this.ship.progression.addResources(
        {
          metalFragments: envInteraction.salvagedMetal || 4,
          repairMaterials: 1,
        },
        18
      );
      this.ship.progression.stats.debrisSalvaged += envInteraction.salvagedDebris;
      this.context?.events?.emit("debris:salvaged", {
        debrisSalvaged: this.debrisSalvaged,
      });
    }
    if (envInteraction.collidedBody || envInteraction.debrisBumped) {
      this.collisionCount += 1;
      this.camera.shake = this._reducedMotion ? 0 : 7;
      this.context?.events?.emit("ship:collision", {
        collisionCount: this.collisionCount,
        obstacle: envInteraction.collidedBody,
      });
    }

    // Space hazards, radiation zones, dense asteroid fields, and restricted paths.
    const hazardEffect = this.hazards.applyHazardEffects(this.ship, dt);
    const passageResult = this.hazards.checkPassageCollisions(this.ship);
    const challengeRes = this.conditions.checkChallengeInteractions(this.ship, dt);
    const bhResult = this.blackHole.update(dt, this.ship);
    const cometResult = this.cometChase.update(
      dt,
      this.ship,
      this.levels.levelCompleted
    );
    const magResult = this.magneticStorm.update(dt, this.ship);
    const ringResult = this.ringPlanet.update(dt, this.ship);
    const twinResult = this.twinStar.update(dt, this.ship);
    const debrisResult = this.debrisField.update(dt, this.ship);
    const nebulaResult = this.nebulaMaze.update(dt, this.ship);
    const finaleResult = this.deepSpaceFinale.update(dt, this.ship);
    const eclipseResult = this.solarEclipse.update(
      dt,
      this.ship,
      this.levels.levelCompleted
    );
    const gatewayResult = this.galacticGateway.update(dt, this.ship);
    const quantumResult = this.quantumTunnel.update(
      dt,
      this.ship,
      this.levels.levelCompleted
    );
    const crystalResult = this.crystalNebula.update(dt, this.ship);
    const slingshotResult = this.planetarySlingshot.update(dt, this.ship);
    const pulsarResult = this.pulsarEscape.update(
      dt,
      this.ship,
      this.levels.levelCompleted
    );
    const edgeResult = this.galaxyEdge.update(
      dt,
      this.ship,
      this.levels.levelCompleted
    );

    if (debrisResult.collectedCells > 0 || crystalResult.collectedCrystals > 0) {
      this.context?.events?.emit("resource:collected", {
        repairKits: this.ship.damage.repairKits,
        cellsCollected: debrisResult.telemetry.cellsCollected,
        crystalsCollected: crystalResult.telemetry.crystalsCollected,
      });
    }
    if (
      nebulaResult.checkpointCleared ||
      finaleResult.relayCleared ||
      gatewayResult.gateCleared ||
      quantumResult.checkpointActivated ||
      slingshotResult.checkpointCleared ||
      edgeResult.gateCleared
    ) {
      this.context?.events?.emit("mission:checkpoint_passed", {
        gate:
          nebulaResult.checkpointCleared ??
          finaleResult.relayCleared ??
          gatewayResult.gateCleared ??
          quantumResult.checkpointActivated ??
          slingshotResult.checkpointCleared ??
          edgeResult.gateCleared,
      });
    }

    if (
      passageResult.collided ||
      challengeRes.collided ||
      bhResult.collided ||
      cometResult.collided ||
      magResult.collided ||
      ringResult.collided ||
      twinResult.collided ||
      debrisResult.collided ||
      nebulaResult.collided ||
      finaleResult.collided ||
      eclipseResult.collided ||
      gatewayResult.collided ||
      quantumResult.collided ||
      crystalResult.collided ||
      slingshotResult.collided ||
      pulsarResult.collided ||
      edgeResult.collided
    ) {
      this.collisionCount += 1;
      this.camera.shake = this._reducedMotion
        ? 0
        : bhResult.hitEventHorizon
          ? 12
          : 7;
      this.context?.events?.emit("ship:collision", {
        collisionCount: this.collisionCount,
        obstacle: null,
      });
    }
    if (passageResult.passageCleared) {
      this.passagesCleared += 1;
      this.ship.sail.addCredits(30);
      this.ship.progression.addResources({ navigationComponents: 2 }, 25);
      this.ship.progression.stats.passagesCleared += 1;
      this.context?.events?.emit("passage:cleared", {
        passage: passageResult.passageCleared,
        passagesCleared: this.passagesCleared,
      });
    }
    if (challengeRes.restrictedCleared) {
      this.passagesCleared += 1;
      this.ship.sail.addCredits(45);
      this.ship.progression.addResources({ navigationComponents: 3 }, 35);
      this.ship.progression.stats.passagesCleared += 1;
      this.context?.events?.emit("passage:cleared", {
        passage: challengeRes.restrictedCleared,
        passagesCleared: this.passagesCleared,
      });
    }

    this.ship.isInHazard = Boolean(
      envInteraction.planetaryHazard ||
        hazardEffect.inHazard ||
        challengeRes.inRadiation ||
        bhResult.telemetry.inDangerZone ||
        bhResult.telemetry.inPocketName ||
        magResult.telemetry.inEnergyZone ||
        ringResult.telemetry.inDangerRing ||
        twinResult.telemetry.inEnergyZone ||
        nebulaResult.telemetry.inIonCloud ||
        finaleResult.telemetry.inRiftHazard ||
        gatewayResult.telemetry.inUnstableField ||
        pulsarResult.telemetry.inBeam ||
        edgeResult.telemetry.inAnomaly
    );
    this.ship.activeHazardName =
      (bhResult.telemetry.inDangerZone
        ? "Event Horizon Proximity"
        : bhResult.telemetry.inPocketName) ??
      (magResult.telemetry.inEnergyZone ? magResult.telemetry.activeZoneName : null) ??
      (ringResult.telemetry.inDangerRing ? "Planetary Ring Wall" : null) ??
      (twinResult.telemetry.inEnergyZone
        ? `${twinResult.telemetry.activeStarHazard} Corona`
        : null) ??
      (nebulaResult.telemetry.inIonCloud
        ? nebulaResult.telemetry.activeCloudName
        : null) ??
      (finaleResult.telemetry.inRiftHazard
        ? finaleResult.telemetry.activeHazardName
        : null) ??
      (gatewayResult.telemetry.inUnstableField
        ? gatewayResult.telemetry.activeFieldName
        : null) ??
      (pulsarResult.telemetry.inBeam ? "Pulsar Energy Beam" : null) ??
      (edgeResult.telemetry.inAnomaly ? edgeResult.telemetry.activeAnomalyName : null) ??
      challengeRes.radiationName ??
      envInteraction.planetaryHazard?.name ??
      hazardEffect.hazardName ??
      null;

    if (bhResult.telemetry.warningMessage) {
      this._conditionAlert = bhResult.telemetry.warningMessage;
      this._conditionKind =
        bhResult.telemetry.warningLevel === "critical" ||
        bhResult.telemetry.warningLevel === "danger"
          ? "gravity_danger"
          : "gravity_caution";
    } else if (cometResult.telemetry.warningMessage) {
      this._conditionAlert = cometResult.telemetry.warningMessage;
      this._conditionKind = cometResult.telemetry.warningKind || "warning";
    } else if (magResult.telemetry.warningMessage) {
      this._conditionAlert = magResult.telemetry.warningMessage;
      this._conditionKind = magResult.telemetry.warningKind || "mag_caution";
    } else if (ringResult.telemetry.warningMessage) {
      this._conditionAlert = ringResult.telemetry.warningMessage;
      this._conditionKind = ringResult.telemetry.warningKind || "ring_caution";
    } else if (twinResult.telemetry.warningMessage) {
      this._conditionAlert = twinResult.telemetry.warningMessage;
      this._conditionKind = twinResult.telemetry.warningKind || "star_shear";
    } else if (debrisResult.telemetry.warningMessage) {
      this._conditionAlert = debrisResult.telemetry.warningMessage;
      this._conditionKind = debrisResult.telemetry.warningKind || "mag_caution";
    } else if (nebulaResult.telemetry.warningMessage) {
      this._conditionAlert = nebulaResult.telemetry.warningMessage;
      this._conditionKind = nebulaResult.telemetry.warningKind || "nebula_gate";
    } else if (finaleResult.telemetry.warningMessage) {
      this._conditionAlert = finaleResult.telemetry.warningMessage;
      this._conditionKind = finaleResult.telemetry.warningKind || "finale_surge";
    } else if (eclipseResult.telemetry.warningMessage) {
      this._conditionAlert = eclipseResult.telemetry.warningMessage;
      this._conditionKind = eclipseResult.telemetry.warningKind || "eclipse_dark";
    } else if (gatewayResult.telemetry.warningMessage) {
      this._conditionAlert = gatewayResult.telemetry.warningMessage;
      this._conditionKind = gatewayResult.telemetry.warningKind || "gateway_gate";
    } else if (quantumResult.telemetry.warningMessage) {
      this._conditionAlert = quantumResult.telemetry.warningMessage;
      this._conditionKind = quantumResult.telemetry.warningKind || "quantum_caution";
    } else if (crystalResult.telemetry.warningMessage) {
      this._conditionAlert = crystalResult.telemetry.warningMessage;
      this._conditionKind = crystalResult.telemetry.warningKind || "crystal_reflect";
    } else if (slingshotResult.telemetry.warningMessage) {
      this._conditionAlert = slingshotResult.telemetry.warningMessage;
      this._conditionKind = slingshotResult.telemetry.warningKind || "sling_caution";
    } else if (pulsarResult.telemetry.warningMessage) {
      this._conditionAlert = pulsarResult.telemetry.warningMessage;
      this._conditionKind = pulsarResult.telemetry.warningKind || "pulsar_caution";
    } else if (edgeResult.telemetry.warningMessage) {
      this._conditionAlert = edgeResult.telemetry.warningMessage;
      this._conditionKind = edgeResult.telemetry.warningKind || "edge_gate";
    }

    // Exploration boundary enforcement.
    const boundaryState = this.environment.enforceBoundary(this.ship, dt);
    this.nearBoundary = boundaryState.nearBoundary;

    // Asteroid drift & collision detection.
    this.asteroids.update(dt, this.ship.x, this.ship.y);
    const impacts = this.asteroids.checkCollisions(this.ship);
    let hadAsteroidCollision = false;
    for (const impact of impacts) {
      if (impact.triggeredImpact) {
        hadAsteroidCollision = true;
        this.collisionCount += 1;
        this.camera.shake = this._reducedMotion ? 0 : 7;
        this.context?.events?.emit("ship:collision", {
          collisionCount: this.collisionCount,
          obstacle: impact.obstacle,
        });
      }
    }

    // Repair Stations docking & Repair Resource Crate pickups.
    const repairUpdate = this.repairStations.update(dt, this.ship);
    this._dockedRepairStation = repairUpdate.dockedStation
      ? repairUpdate.dockedStation.name
      : null;
    if (repairUpdate.collectedCrates > 0) {
      this.ship.progression.addResources(
        { repairMaterials: repairUpdate.collectedCrates * 3 },
        20
      );
      this.context?.events?.emit("resource:collected", {
        repairKits: this.ship.damage.repairKits,
      });
    }

    // Spacecraft Emergency Recovery vs Game Over when hull integrity reaches 0.
    if (this.ship.hull <= 0 && !this.isGameOver) {
      if (this.ship.recoveryCount < this.ship.maxRecoveries) {
        this.ship.triggerEmergencyRecovery(0, 0);
        this.asteroids.reset(this.ship.x, this.ship.y);
        this.camera.shake = this._reducedMotion ? 0 : 10;
        this._recoveryBannerTimer = 3.2;
        this.context?.events?.emit("ship:recovered", {
          recoveryCount: this.ship.recoveryCount,
        });
      } else {
        this.isGameOver = true;
        this.context?.events?.emit("game:over", {
          reason: "Hull Integrity Lost — Emergency Recovery Reserves Exhausted",
          levelName: this.levels.getCurrentLevel().name,
          distanceTravelled: Math.round(this.distanceTravelled),
          rankName: this.ship.progression.getRankProgress().rankName,
        });
      }
    }

    if (cometResult.timerExpired && !this.isGameOver) {
      this.isGameOver = true;
      this.context?.events?.emit("game:over", {
        reason: "Comet Escaped — Chase Timer Expired Before Reaching Final Checkpoint",
        levelName: this.levels.getCurrentLevel().name,
        distanceTravelled: Math.round(this.distanceTravelled),
        rankName: this.ship.progression.getRankProgress().rankName,
      });
    }

    if (eclipseResult.eclipseExpired && !this.isGameOver) {
      this.isGameOver = true;
      this.context?.events?.emit("game:over", {
        reason: "Next Eclipse Stage Lockout — Destination Not Reached in Time",
        levelName: this.levels.getCurrentLevel().name,
        distanceTravelled: Math.round(this.distanceTravelled),
        rankName: this.ship.progression.getRankProgress().rankName,
      });
    }

    if (quantumResult.tunnelCollapsed && !this.isGameOver) {
      this.isGameOver = true;
      this.context?.events?.emit("game:over", {
        reason: "Tunnel Collapsed — Failed to Reach Quantum Exit in Time",
        levelName: this.levels.getCurrentLevel().name,
        distanceTravelled: Math.round(this.distanceTravelled),
        rankName: this.ship.progression.getRankProgress().rankName,
      });
    }

    if (pulsarResult.dangerOverloaded && !this.isGameOver) {
      this.isGameOver = true;
      this.context?.events?.emit("game:over", {
        reason: "Pulsar Energy Danger Overloaded — Exit Not Reached in Time",
        levelName: this.levels.getCurrentLevel().name,
        distanceTravelled: Math.round(this.distanceTravelled),
        rankName: this.ship.progression.getRankProgress().rankName,
      });
    }

    // Navigation beacon capture & Target Destination progression.
    const beaconResult = this.beacons.update(dt, this.ship, this.solarWind.angle);
    if (beaconResult.collected) {
      this.ship.sail.addCredits(15);
      this.ship.progression.addResources({ navigationComponents: 2 }, 20);
      this.ship.progression.stats.beaconsReached += 1;
      this.context?.events?.emit("beacon:collected", {
        beaconsCollected: this.beacons.beaconsCollected,
      });
    }

    const navResult = this.navigator.update(dt, this.ship);
    if (navResult.reached) {
      this.ship.sail.addCredits(65);
      this.ship.progression.addResources(
        { navigationComponents: 4, researchData: 2 },
        50
      );
      this.context?.events?.emit("destination:reached", {
        destination: navResult.destination,
        destinationsReached: this.navigator.destinationsReached,
      });
    }

    const guidance = this.navigator.computeGuidance(this.ship, this.solarWind);
    this.ship.recommendedSailAngleDeg = guidance.recommendedSailAngleDeg;

    // Distance travelled derived from world movement magnitude.
    const movedDist = Math.hypot(this.ship.x - prevX, this.ship.y - prevY);
    const movedKm = movedDist * 3.8;
    this.distanceTravelled += movedKm;

    // Advance Mission & Objective System.
    const missionRes = this.missions.update(dt, {
      ship: this.ship,
      environment: this.environment,
      solarWind: this.solarWind,
      movedDistanceKm: hadAsteroidCollision ? 0 : movedKm,
    });
    if (hadAsteroidCollision) {
      this.missions.onAsteroidCollision();
    }
    this._missionProgress = missionRes.progress;
    this._missionProgressLabel = missionRes.progressLabel;

    if (missionRes.dataCollected) {
      this.ship.progression.addResources({ researchData: 3 }, 25);
      this.ship.progression.stats.probesScanned += 1;
      this.context?.events?.emit("mission:data_collected", {
        count: this.missions.dataCollectedCount,
      });
    }
    if (missionRes.checkpointPassed) {
      this.ship.progression.addResources({ navigationComponents: 2 }, 20);
      this.context?.events?.emit("mission:checkpoint_passed", {
        count: this.missions.checkpointsPassed,
      });
    }
    if (missionRes.completedMission) {
      this._missionToastTimer = 3.8;
      this._missionToastText = `${missionRes.completedMission.title} (${missionRes.completedMission.rewardSummary})`;
      this.context?.events?.emit("mission:completed", {
        mission: missionRes.completedMission,
        completedCount: this.missions.completedIds.size,
      });
    }

    // Advance Level Progression & Completion Conditions.
    const levelRes = this.levels.update(dt, {
      ship: this.ship,
      environment: this.environment,
      solarWind: this.solarWind,
      movedDistanceKm: hadAsteroidCollision ? 0 : movedKm,
      inWeakZone: weakZoneActive || finaleResult.telemetry.inVoidShadow || edgeResult.inWeakZone,
      twinStarDomainsCount: this.twinStar.visitedDomains.size,
      nebulaCheckpointsCleared: this.nebulaMaze.nextCheckpointIndex,
      finaleRelaysCleared: this.deepSpaceFinale.nextRelayIndex,
      gatewayGatesCleared: this.galacticGateway.nextGateIndex,
      quantumCheckpointsCleared: this.quantumTunnel.nextCheckpointIndex,
      crystalCrystalsCollected: this.crystalNebula.crystalsCollected,
      slingshotCheckpointsCleared: this.planetarySlingshot.nextCheckpointIndex,
      edgeGatesCleared: this.galaxyEdge.nextGateIndex,
    });
    this._levelProgress = levelRes.progress;
    this._levelProgressLabel = levelRes.progressLabel;

    if (levelRes.completedLevel) {
      const isFinalVictory =
        levelRes.completedLevel.index === 7;
      const isBlackHoleClear =
        levelRes.completedLevel.id === "black_hole_approach";
      const isCometClear =
        levelRes.completedLevel.id === "comet_chase";
      const isMagneticClear =
        levelRes.completedLevel.id === "magnetic_storm";
      const isRingPlanetClear =
        levelRes.completedLevel.id === "ring_planet_run";
      const isTwinStarClear =
        levelRes.completedLevel.id === "twin_star_challenge";
      const isDebrisFieldClear =
        levelRes.completedLevel.id === "space_debris_field";
      const isNebulaClear =
        levelRes.completedLevel.id === "nebula_labyrinth";
      const isFinaleClear =
        levelRes.completedLevel.id === "deep_space_finale";
      const isEclipseClear =
        levelRes.completedLevel.id === "solar_eclipse";
      const isGalacticGatewayClear =
        levelRes.completedLevel.id === "galactic_gateway";
      const isQuantumClear =
        levelRes.completedLevel.id === "quantum_tunnel";
      const isCrystalNebulaClear =
        levelRes.completedLevel.id === "crystal_nebula";
      const isSlingshotClear =
        levelRes.completedLevel.id === "planetary_slingshot";
      const isPulsarClear =
        levelRes.completedLevel.id === "pulsar_escape";
      const isGalaxyEdgeClear =
        levelRes.completedLevel.id === "edge_of_galaxy";
      if (isGalaxyEdgeClear) {
        this.galaxyEdge.triggerEndingSequence();
      }
      this.context?.events?.emit("level:completed", {
        level: levelRes.completedLevel,
        unlockedNextIndex: levelRes.unlockedNextIndex,
        isVictory: isFinalVictory,
        isBlackHoleClear,
        isCometClear,
        isMagneticClear,
        isRingPlanetClear,
        isTwinStarClear,
        isDebrisFieldClear,
        isNebulaClear,
        isFinaleClear,
        isEclipseClear,
        isGalacticGatewayClear,
        isQuantumClear,
        isCrystalNebulaClear,
        isSlingshotClear,
        isPulsarClear,
        isGalaxyEdgeClear,
        debrisCellsCollected: this.debrisField.cellsCollected,
        debrisCellsTotal: this.debrisField.energyCells.length,
        crystalCrystalsCollected: this.crystalNebula.crystalsCollected,
        crystalCrystalsTotal: this.crystalNebula.rareCrystals.length,
        distanceTravelled: Math.round(this.distanceTravelled),
        rankName: this.ship.progression.getRankProgress().rankName,
      });
    }

    // Smooth camera follow with velocity look-ahead.
    const lookAheadX = this.ship.vx * 0.35;
    const lookAheadY = this.ship.vy * 0.35;
    const camSmoothing = Math.min(1, dt * 6);
    this.camera.x = lerp(this.camera.x, this.ship.x + lookAheadX, camSmoothing);
    this.camera.y = lerp(this.camera.y, this.ship.y + lookAheadY, camSmoothing);
    this.camera.shake = Math.max(0, this.camera.shake - dt * 18);

    // Advance distance objective milestones.
    const currentObj = OBJECTIVES[this.objectiveIndex];
    if (
      currentObj &&
      this.distanceTravelled >= currentObj.targetKm &&
      this.objectiveIndex < OBJECTIVES.length - 1
    ) {
      this.objectiveIndex += 1;
      this.ship.sail.addCredits(50);
      this.context?.events?.emit("objective:completed", {
        completedIndex: this.objectiveIndex - 1,
        nextObjective: OBJECTIVES[this.objectiveIndex],
      });
    }

    // Stream solar wind photon particles along active solar wind vector.
    const windSpeed =
      0.16 + this.solarWind.strength * 0.14 + (this.ship.isBoosting ? 0.08 : 0);
    for (const p of this._windParticles) {
      p.nx = wrap(
        p.nx + this.solarWind.directionX * windSpeed * p.speed * dt,
        1
      );
      p.ny = wrap(
        p.ny + this.solarWind.directionY * windSpeed * p.speed * dt,
        1
      );
    }

    this._hudEmitTimer += dt;
    if (this._hudEmitTimer >= 0.05) {
      this._hudEmitTimer = 0;
      this._emitHudState();
    }
  }

  /**
   * Render parallax galaxies/nebulae/stars, solar systems, debris, beacons, asteroids, and ship.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, viewport) {
    this.viewport = viewport;

    const shakeX =
      this.camera.shake > 0 ? (Math.random() - 0.5) * this.camera.shake : 0;
    const shakeY =
      this.camera.shake > 0 ? (Math.random() - 0.5) * this.camera.shake : 0;
    const renderCam = {
      x: this.camera.x + shakeX,
      y: this.camera.y + shakeY,
    };

    this.environment.renderBackdropLayers(ctx, renderCam, viewport);
    this.starfield.render(ctx, viewport, renderCam);
    this.environment.renderWorldLayers(ctx, renderCam, viewport);
    this.hazards.render(ctx, renderCam, viewport);
    this.repairStations.render(ctx, renderCam, viewport, this._reducedMotion);
    this.conditions.render(ctx, renderCam, viewport);
    this.blackHole.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.cometChase.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.magneticStorm.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.ringPlanet.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.twinStar.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.debrisField.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.nebulaMaze.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.deepSpaceFinale.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.solarEclipse.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.galacticGateway.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.quantumTunnel.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.crystalNebula.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.planetarySlingshot.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.pulsarEscape.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.galaxyEdge.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this._renderSolarWind(ctx, viewport);
    this.navigator.render(ctx, renderCam, viewport, this.ship, this._reducedMotion);
    this.levels.render(ctx, renderCam, viewport, this.environment);
    this.missions.render(
      ctx,
      renderCam,
      viewport,
      this.ship,
      this.environment,
      this.solarWind,
      this._reducedMotion
    );
    this.beacons.render(ctx, renderCam, viewport, this._reducedMotion);
    this.asteroids.render(ctx, renderCam, viewport);
    this.ship.render(ctx, renderCam, viewport, this.solarWind, this._reducedMotion);
  }

  /**
   * Clean up temporary touch controls when leaving the scene.
   */
  exit() {
    this._touchTurn = 0;
    this._touchBoost = false;
    this._touchBrake = false;
    this.ship.isDraggingSail = false;
  }

  _processInputs(input) {
    let turn = this._touchTurn;
    let sailDelta = 0;
    let boost = this._touchBoost;
    let brake = this._touchBrake;

    if (input) {
      if (input.isKeyDown("KeyA") || input.isKeyDown("ArrowLeft")) {
        turn -= 1;
      }
      if (input.isKeyDown("KeyD") || input.isKeyDown("ArrowRight")) {
        turn += 1;
      }
      if (
        input.isKeyDown("KeyW") ||
        input.isKeyDown("ArrowUp") ||
        input.isKeyDown("Space")
      ) {
        boost = true;
      }
      if (input.isKeyDown("KeyS") || input.isKeyDown("ArrowDown")) {
        brake = true;
      }
      if (input.isKeyDown("KeyQ")) {
        sailDelta -= 1;
      }
      if (input.isKeyDown("KeyE")) {
        sailDelta += 1;
      }

      if (input.wheelDelta) {
        this.ship.adjustSailAngle(clamp(input.wheelDelta * 0.04, -12, 12));
      }

      const pointer = input.pointer;
      if (pointer) {
        this.ship.isDraggingSail = Boolean(pointer.isDown);

        if (pointer.isDown && (pointer.dragDeltaX || pointer.dragDeltaY)) {
          const dragDegrees = pointer.dragDeltaX * 0.45 - pointer.dragDeltaY * 0.15;
          this.ship.adjustSailAngle(dragDegrees);
        } else if (
          pointer.pointerType === "mouse" &&
          pointer.movedThisFrame &&
          pointer.active &&
          !pointer.isDown
        ) {
          const shipScreenX =
            this.viewport.width * 0.5 + (this.ship.x - this.camera.x);
          const shipScreenY =
            this.viewport.height * 0.5 + (this.ship.y - this.camera.y);
          const aimAngle = Math.atan2(
            pointer.y - shipScreenY,
            pointer.x - shipScreenX
          );
          this.ship.aimSailTowardAngle(aimAngle);
        }
      }
    } else {
      this.ship.isDraggingSail = false;
    }

    return {
      turn: clamp(turn, -1, 1),
      sailDelta: clamp(sailDelta, -1, 1),
      boost,
      brake,
    };
  }

  _emitHudState() {
    const obj = OBJECTIVES[this.objectiveIndex] ?? OBJECTIVES[OBJECTIVES.length - 1];
    const prevTarget =
      this.objectiveIndex > 0 ? OBJECTIVES[this.objectiveIndex - 1].targetKm : 0;
    const span = Math.max(1, obj.targetKm - prevTarget);
    const progress = clamp((this.distanceTravelled - prevTarget) / span, 0, 1);

    const guidance = this.navigator.computeGuidance(this.ship, this.solarWind);
    const activeMission = this.missions.getCurrentMission();

    this.context?.events?.emit("hud:update", {
      shipSpeed: this.ship.getSpeed(),
      sailAngle: this.ship.sailAngle,
      shipHeadingDeg: Math.round((this.ship.rotation * 180) / Math.PI),
      solarWindStrength: this.solarWind.strength,
      solarWindAngleDeg: Math.round((this.solarWind.angle * 180) / Math.PI),
      solarWindPct: Math.round((this.solarWind.strength / 1.85) * 100),
      sailEfficiencyPct: Math.round(this.ship.sailEfficiency * 100),
      energy: this.ship.energy,
      distanceTravelled: this.distanceTravelled,
      objectiveTitle: obj.title,
      objectiveTargetKm: obj.targetKm,
      objectiveProgress: progress,
      isBoosting: this.ship.isBoosting,
      collisionCount: this.collisionCount,
      beaconsCollected: this.beacons.beaconsCollected,
      regionName: this.solarWind.regionName,
      systemName: this.solarWind.systemName,
      nearBoundary: this.nearBoundary,
      debrisSalvaged: this.debrisSalvaged,
      destinationName: guidance.destinationName,
      destinationZone: guidance.destinationZone,
      destinationDistanceKm: guidance.distanceKm,
      tackingMode: guidance.tackingMode,
      recommendedSailAngleDeg: guidance.recommendedSailAngleDeg,
      destinationsReached: this.navigator.destinationsReached,
      sailDeployed: this.ship.sail.isDeployed,
      sailDurability: Math.round(this.ship.sail.durability),
      sailMaxDurability: this.ship.sail.getMaxDurability(),
      sailIntegrityPct: Math.round(this.ship.sail.getIntegrityRatio() * 100),
      sailMaterialName: this.ship.sail.getMaterial().name,
      sailCredits: this.ship.sail.credits,
      hullPct: Math.round((this.ship.hull / this.ship.maxHull) * 100),
      activeHazard: this.ship.activeHazardName,
      recoveryNotice: this._recoveryBannerTimer > 0,
      passagesCleared: this.passagesCleared,
      missionTitle: this.missions.allCompleted
        ? "All Missions Complete"
        : activeMission.title,
      missionDescription: activeMission.description,
      missionNumber: Math.min(this.missions.missionIndex + 1, 6),
      missionTotal: 6,
      missionProgress: this._missionProgress,
      missionProgressLabel:
        this._missionProgressLabel || activeMission.description,
      missionToast: this._missionToastTimer > 0 ? this._missionToastText : null,
      missionsCompletedCount: this.missions.completedIds.size,
      conditionAlert: this._conditionAlert,
      conditionKind: this._conditionKind,
      repairKits: this.ship.damage.repairKits,
      dockedRepairStation: this._dockedRepairStation,
      systemFailures: this.ship.activeFailures.map((f) => f.label),
      sensorsOffline: this.ship.sensorsOffline,
      pilotRank: this.ship.progression.getRankProgress().rankName,
      pilotXp: this.ship.progression.xp,
      inventory: { ...this.ship.progression.inventory },
      levelIndex: this.levels.currentLevelIndex,
      levelName: this.levels.getCurrentLevel().name,
      levelDifficulty: this.levels.getCurrentLevel().difficulty,
      levelProgress: this._levelProgress,
      levelProgressLabel: this._levelProgressLabel,
      blackHoleActive: this.blackHole.active,
      gravityPullPct: this.blackHole.lastTelemetry.gravityPullPct,
      gravityWarningLevel: this.blackHole.lastTelemetry.warningLevel,
      blackHoleDistanceKm: this.blackHole.lastTelemetry.distanceKm,
      cometChaseActive: this.cometChase.active,
      cometTimeRemaining: this.cometChase.lastTelemetry.timeRemaining,
      cometDistanceKm: this.cometChase.lastTelemetry.cometDistanceKm,
      inCometSlipstream: this.cometChase.lastTelemetry.inSlipstream,
      magneticStormActive: this.magneticStorm.active,
      magneticFieldIntensityPct: this.magneticStorm.lastTelemetry.fieldIntensityPct,
      magneticCondition: this.magneticStorm.lastTelemetry.magneticCondition,
      headingShiftActive: this.magneticStorm.lastTelemetry.headingShiftActive,
      ringPlanetActive: this.ringPlanet.active,
      ringRouteLabel: this.ringPlanet.lastTelemetry.selectedRoute,
      ringsCleared: this.ringPlanet.lastTelemetry.ringsCleared,
      planetDistanceKm: this.ringPlanet.lastTelemetry.planetDistanceKm,
      twinStarActive: this.twinStar.active,
      twinDominantStar: this.twinStar.lastTelemetry.dominantStar,
      twinDomainsVisited: this.twinStar.visitedDomains.size,
      twinStarAStrength: this.twinStar.lastTelemetry.starAStrength,
      twinStarBStrength: this.twinStar.lastTelemetry.starBStrength,
      debrisFieldActive: this.debrisField.active,
      debrisCellsCollected: this.debrisField.cellsCollected,
      debrisCellsTotal: this.debrisField.energyCells.length,
      nebulaActive: this.nebulaMaze.active,
      nebulaCheckpointsCleared: this.nebulaMaze.nextCheckpointIndex,
      nebulaCheckpointsTotal: this.nebulaMaze.checkpoints.length,
      finaleActive: this.deepSpaceFinale.active,
      finaleRelaysCleared: this.deepSpaceFinale.nextRelayIndex,
      finaleRelaysTotal: this.deepSpaceFinale.relayCheckpoints.length,
      eclipseActive: this.solarEclipse.active,
      eclipsePhase: this.solarEclipse.lastTelemetry.phaseLabel,
      eclipseSunlightPct: this.solarEclipse.lastTelemetry.sunlightPct,
      eclipseTimeRemaining: this.solarEclipse.lastTelemetry.timeRemaining,
      gatewayActive: this.galacticGateway.active,
      gatewayGatesCleared: this.galacticGateway.nextGateIndex,
      gatewayGatesTotal: this.galacticGateway.energyGates.length,
      quantumActive: this.quantumTunnel.active,
      quantumCheckpointsCleared: this.quantumTunnel.nextCheckpointIndex,
      quantumCheckpointsTotal: this.quantumTunnel.energyCheckpoints.length,
      quantumTimeRemaining: this.quantumTunnel.lastTelemetry.timeRemaining,
      crystalNebulaActive: this.crystalNebula.active,
      crystalCrystalsCollected: this.crystalNebula.crystalsCollected,
      crystalCrystalsTotal: this.crystalNebula.rareCrystals.length,
      crystalStreamLabel: this.crystalNebula.lastTelemetry.reflectionLabel,
      slingshotActive: this.planetarySlingshot.active,
      slingshotArcsCleared: this.planetarySlingshot.nextCheckpointIndex,
      slingshotArcsTotal: this.planetarySlingshot.orbitalCheckpoints.length,
      slingshotPlanet: this.planetarySlingshot.lastTelemetry.activePlanetName,
      pulsarActive: this.pulsarEscape.active,
      pulsarDangerPct: this.pulsarEscape.lastTelemetry.dangerLevelPct,
      pulsarTimeRemaining: this.pulsarEscape.lastTelemetry.timeRemaining,
      pulsarInSafeZone: this.pulsarEscape.lastTelemetry.inSafeZone,
      edgeActive: this.galaxyEdge.active,
      edgeStageName: this.galaxyEdge.lastTelemetry.stageName,
      edgeGatesCleared: this.galaxyEdge.nextGateIndex,
      edgeGatesTotal: this.galaxyEdge.energyGates.length,
      edgeWindMode: this.galaxyEdge.lastTelemetry.windModeLabel,
      edgeAnomalyPullPct: this.galaxyEdge.lastTelemetry.anomalyPullPct,
      edgeInBlackSpace: this.galaxyEdge.lastTelemetry.inBlackSpace,
      edgeEndingActive: this.galaxyEdge.endingSequence.active,
    });
  }

  _renderSolarWind(ctx, viewport) {
    const { width, height } = viewport;
    const dx = this.solarWind.directionX;
    const dy = this.solarWind.directionY;

    ctx.save();
    for (const p of this._windParticles) {
      const x = p.nx * width;
      const y = p.ny * height;
      const len = p.length * (0.7 + this.solarWind.strength * 0.45);
      ctx.globalAlpha = p.alpha * (this.ship.isBoosting ? 1.3 : 1);
      ctx.strokeStyle = "#ffd98e";
      ctx.lineWidth = p.width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dx * len, y - dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  _createWindParticles(count) {
    const particles = [];
    for (let i = 0; i < count; i += 1) {
      particles.push({
        nx: ((i * 73) % 100) / 100,
        ny: ((i * 37) % 100) / 100,
        speed: 0.7 + (i % 5) * 0.18,
        length: 16 + (i % 4) * 5,
        width: 0.9 + (i % 3) * 0.3,
        alpha: 0.1 + (i % 4) * 0.045,
      });
    }
    return particles;
  }
}
