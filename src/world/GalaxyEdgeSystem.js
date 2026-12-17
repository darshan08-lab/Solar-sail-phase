import { clamp, lerp } from "../utils/math.js";
import { normalizeAngle } from "../entities/Spaceship.js";

export const GALAXY_EDGE_STAGES = [
  {
    index: 0,
    name: "Stage I · Black Space Drift",
    hint: "Preserve momentum across weak void winds toward Gate Alpha",
  },
  {
    index: 1,
    name: "Stage II · Energy Formation Lattice",
    hint: "Catch surging formation currents between harmonic energy pylons",
  },
  {
    index: 2,
    name: "Stage III · Anomaly Trench",
    hint: "Counter gravitational anomalies & thread Gate Gamma",
  },
  {
    index: 3,
    name: "Stage IV · Galactic Rim Breach",
    hint: "Ride the final rim jetstream across the Outer Galaxy Boundary",
  },
];

/**
 * Simulates Phase 31 – Level 8: "The Edge of the Galaxy":
 * - Breathtaking outer-galaxy expanse with distant rim stars, cosmic dust streams,
 *   weak-wind black space zones, and mysterious pulsing energy formations
 * - Multi-stage final challenge escalating across 4 sequential regions & Advanced Energy Gates
 * - Powerful outer jetstreams contrasted against abyssal weak-wind voids
 * - Gravitational anomalies bending trajectory and straining hull/sail
 * - Final Galactic Rim Boundary portal with an animated special ending sequence
 */
export class GalaxyEdgeSystem {
  constructor() {
    this.active = false;
    this.time = 0;
    this.sectorName = "Outer Galactic Rim";
    this.currentStageIndex = 0;
    this.boundary = {
      x: 1580,
      y: -680,
      radius: 92,
      label: "Galactic Rim Boundary",
    };
    this.energyGates = [];
    this.nextGateIndex = 0;
    this.blackSpaceZones = [];
    this.energyFormations = [];
    this.gravityAnomalies = [];
    this.cosmicDust = [];
    this.distantRimStars = [];
    this.endingSequence = {
      active: false,
      timer: 0,
      progress: 0,
      burstRadius: 0,
    };
    this.lastTelemetry = this._emptyTelemetry();
  }

  _emptyTelemetry() {
    return {
      active: false,
      stageIndex: 0,
      stageName: GALAXY_EDGE_STAGES[0].name,
      gatesCleared: 0,
      gatesTotal: 0,
      inBlackSpace: false,
      activeBlackSpaceName: null,
      inEnergyFormation: false,
      activeFormationName: null,
      inAnomaly: false,
      activeAnomalyName: null,
      anomalyPullPct: 0,
      windModeLabel: "Rim Current",
      windStrength: 0,
      endingActive: false,
      endingProgress: 0,
      warningLevel: "nominal",
      warningMessage: null,
      warningKind: null,
    };
  }

  /**
   * Configure The Edge of the Galaxy encounter, or reset cleanly when inactive.
   * @param {object | null} config
   */
  configure(config = null) {
    this.time = 0;
    this.currentStageIndex = 0;
    this.nextGateIndex = 0;
    this.endingSequence = {
      active: false,
      timer: 0,
      progress: 0,
      burstRadius: 0,
    };

    if (!config) {
      this.active = false;
      this.energyGates = [];
      this.blackSpaceZones = [];
      this.energyFormations = [];
      this.gravityAnomalies = [];
      this.cosmicDust = [];
      this.distantRimStars = [];
      this.lastTelemetry = this._emptyTelemetry();
      return;
    }

    this.active = true;
    this.sectorName = config.sectorName ?? "Outer Galactic Rim";
    this.boundary = {
      x: config.boundaryX ?? 1580,
      y: config.boundaryY ?? -680,
      radius: config.boundaryRadius ?? 92,
      label: config.boundaryLabel ?? "Galactic Rim Boundary",
    };

    // 4 sequential Advanced Energy Gates defining the multi-stage final challenge.
    this.energyGates = [
      {
        id: "rim-gate-1",
        name: "Abyssal Threshold Gate",
        x: -20,
        y: -20,
        radius: 84,
        outerAngle: 0.15,
        innerAngle: 1.4,
        spinSpeed: 0.65,
        cleared: false,
      },
      {
        id: "rim-gate-2",
        name: "Formation Nexus Gate",
        x: 390,
        y: -210,
        radius: 82,
        outerAngle: 1.1,
        innerAngle: 2.3,
        spinSpeed: -0.78,
        cleared: false,
      },
      {
        id: "rim-gate-3",
        name: "Singularity Trench Gate",
        x: 820,
        y: -365,
        radius: 80,
        outerAngle: 2.2,
        innerAngle: 0.5,
        spinSpeed: 0.9,
        cleared: false,
      },
      {
        id: "rim-gate-4",
        name: "Rim Horizon Gate",
        x: 1230,
        y: -535,
        radius: 78,
        outerAngle: 0.6,
        innerAngle: 1.9,
        spinSpeed: -1.04,
        cleared: false,
      },
    ];

    // Black Space Zones: ultra-dark interstellar voids with weak solar wind where momentum & sail fold matter.
    this.blackSpaceZones = [
      { name: "Null Void Abyss", x: -165, y: 25, radius: 138, windFactor: 0.42 },
      { name: "Obsidian Drift Pocket", x: 565, y: -115, radius: 145, windFactor: 0.38 },
      { name: "Outer Shadow Gap", x: 1055, y: -610, radius: 142, windFactor: 0.45 },
    ];

    // Mysterious Energy Formations: luminous harmonic crystal/plasma pylons boosting wind currents nearby
    // while pulsing hazardous overload cores if approached too closely.
    this.energyFormations = [
      {
        name: "Aether Spire Alpha",
        x: 210,
        y: -275,
        auraRadius: 175,
        coreRadius: 34,
        hazardRadius: 72,
        rotation: 0.4,
        spinSpeed: 0.72,
        boostStrength: 2.05,
        hullDps: 5.5,
      },
      {
        name: "Harmonic Lattice Beta",
        x: 615,
        y: -440,
        auraRadius: 185,
        coreRadius: 36,
        hazardRadius: 74,
        rotation: 1.9,
        spinSpeed: -0.84,
        boostStrength: 2.15,
        hullDps: 6.2,
      },
      {
        name: "Rim Monolith Gamma",
        x: 1365,
        y: -410,
        auraRadius: 190,
        coreRadius: 38,
        hazardRadius: 78,
        rotation: 2.8,
        spinSpeed: 0.96,
        boostStrength: 2.25,
        hullDps: 6.8,
      },
    ];

    // Gravitational Anomalies creating warping pull wells & danger zones along shortcuts.
    this.gravityAnomalies = [
      {
        name: "Rift Singularity I",
        x: 245,
        y: -45,
        coreRadius: 32,
        pullRadius: 235,
        dangerRadius: 88,
        strength: 860000,
        pulsePhase: 0.2,
      },
      {
        name: "Horizon Well II",
        x: 780,
        y: -185,
        coreRadius: 36,
        pullRadius: 255,
        dangerRadius: 96,
        strength: 980000,
        pulsePhase: 1.5,
      },
      {
        name: "Boundary Anomaly III",
        x: 1185,
        y: -365,
        coreRadius: 38,
        pullRadius: 270,
        dangerRadius: 102,
        strength: 1120000,
        pulsePhase: 2.6,
      },
    ];

    // Drifting cosmic dust motes & luminous outer-galaxy rim stars.
    this.cosmicDust = Array.from({ length: 48 }, (_, i) => ({
      nx: ((i * 61 + 19) % 100) / 100,
      ny: ((i * 43 + 7) % 100) / 100,
      speed: 0.55 + (i % 5) * 0.22,
      size: 1.4 + (i % 3) * 0.9,
      color: i % 3 === 0 ? "#a5f3fc" : i % 3 === 1 ? "#e879f9" : "#fde68a",
      alpha: 0.22 + (i % 4) * 0.08,
    }));

    this.distantRimStars = Array.from({ length: 34 }, (_, i) => ({
      x: -480 + ((i * 197) % 2400),
      y: -980 + ((i * 149) % 1300),
      radius: 1.5 + (i % 4) * 0.7,
      twinkleSpeed: 1.1 + (i % 5) * 0.45,
      color: i % 4 === 0 ? "#f0abfc" : i % 4 === 1 ? "#7dd3fc" : "#fef08a",
    }));

    this.lastTelemetry = {
      ...this._emptyTelemetry(),
      active: true,
      gatesTotal: this.energyGates.length,
    };
  }

  /**
   * Compute dynamic solar wind across weak Black Space Zones and powerful Energy Formation currents.
   *
   * @param {{ angle: number, strength: number, regionName: string }} baseWind
   * @param {number} shipX
   * @param {number} shipY
   * @returns {object}
   */
  applyGalaxyEdgeWind(baseWind, shipX, shipY) {
    if (!this.active) {
      return baseWind;
    }

    const activeTarget = this.energyGates[this.nextGateIndex] ?? this.boundary;
    const targetAngle = Math.atan2(
      activeTarget.y - shipY,
      activeTarget.x - shipX
    );
    const wave = Math.sin(this.time * 0.95 + shipX * 0.0028) * 0.24;

    // Check weak-wind Black Space Zone first.
    for (const bs of this.blackSpaceZones) {
      const dist = Math.hypot(shipX - bs.x, shipY - bs.y);
      if (dist <= bs.radius) {
        const edgeFade = clamp(dist / bs.radius, 0, 1);
        const strength = lerp(bs.windFactor, 0.72, edgeFade * 0.45);
        return {
          ...baseWind,
          angle: targetAngle + wave * 1.4,
          strength,
          regionName: `${bs.name} (Weak Void)`,
          weakZoneActive: true,
          windModeLabel: "Weak Black Space",
        };
      }
    }

    // Check mysterious Energy Formations boosting currents cleanly forward.
    for (const form of this.energyFormations) {
      const dist = Math.hypot(shipX - form.x, shipY - form.y);
      if (dist <= form.auraRadius) {
        const boostFactor = clamp(1 - dist / form.auraRadius, 0, 1);
        const streamStrength = lerp(1.55, form.boostStrength, boostFactor);
        return {
          ...baseWind,
          angle: targetAngle + wave * 0.55,
          strength: streamStrength,
          regionName: `${form.name} Current`,
          weakZoneActive: false,
          windModeLabel: "Formation Jetstream",
        };
      }
    }

    // Standard outer-rim pulsating jetstream escalating across stages.
    const stageBonus = this.currentStageIndex * 0.14;
    const baseRimStrength = lerp(
      1.35 + stageBonus,
      1.88 + stageBonus,
      0.5 + 0.5 * Math.cos(this.time * 0.85)
    );

    return {
      ...baseWind,
      angle: targetAngle + wave,
      strength: baseRimStrength,
      regionName: GALAXY_EDGE_STAGES[this.currentStageIndex]?.name ?? this.sectorName,
      weakZoneActive: false,
      windModeLabel: baseRimStrength >= 1.75 ? "Super-Rim Surge" : "Outer Rim Current",
    };
  }

  /**
   * Manually or automatically start the ending sequence animation when boundary is reached.
   */
  triggerEndingSequence() {
    this.endingSequence.active = true;
  }

  /**
   * Advance multi-stage gates, energy formations, black space zones, gravitational anomalies,
   * and the Galactic Boundary ending sequence.
   *
   * @param {number} dt
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {boolean} [levelCompleted=false]
   * @returns {{
   *   active: boolean,
   *   collided: boolean,
   *   gateCleared: object | null,
   *   stageChanged: boolean,
   *   inWeakZone: boolean,
   *   telemetry: object
   * }}
   */
  update(dt, ship, levelCompleted = false) {
    if (!this.active) {
      return {
        active: false,
        collided: false,
        gateCleared: null,
        stageChanged: false,
        inWeakZone: false,
        telemetry: this.lastTelemetry,
      };
    }

    this.time += dt;
    if (levelCompleted && !this.endingSequence.active) {
      this.triggerEndingSequence();
    }
    if (this.endingSequence.active) {
      this.endingSequence.timer += dt;
      this.endingSequence.progress = clamp(this.endingSequence.timer / 3.2, 0, 1);
      this.endingSequence.burstRadius = 40 + this.endingSequence.timer * 360;
    }

    // 1. Rotate Advanced Energy Gates & resolve sequential checkpoint clears.
    let gateCleared = null;
    const prevStage = this.currentStageIndex;
    for (let i = 0; i < this.energyGates.length; i += 1) {
      const gate = this.energyGates[i];
      gate.outerAngle = normalizeAngle(gate.outerAngle + gate.spinSpeed * dt);
      gate.innerAngle = normalizeAngle(
        gate.innerAngle - gate.spinSpeed * 1.35 * dt
      );
      if (i === this.nextGateIndex && !gate.cleared) {
        const dist = Math.hypot(ship.x - gate.x, ship.y - gate.y);
        if (dist <= gate.radius + ship.collisionRadius) {
          gate.cleared = true;
          this.nextGateIndex += 1;
          gateCleared = gate;
          ship.sail.addCredits(60);
          ship.progression?.addResources(
            { navigationComponents: 5, researchData: 5 },
            45
          );
        }
      }
    }

    this.currentStageIndex = clamp(
      this.nextGateIndex,
      0,
      GALAXY_EDGE_STAGES.length - 1
    );
    const stageChanged = this.currentStageIndex !== prevStage;

    // 2. Detect Black Space Zones.
    let inBlackSpace = false;
    let activeBlackSpaceName = null;
    for (const bs of this.blackSpaceZones) {
      if (Math.hypot(ship.x - bs.x, ship.y - bs.y) <= bs.radius) {
        inBlackSpace = true;
        activeBlackSpaceName = bs.name;
        break;
      }
    }

    // 3. Rotate Energy Formations, recharge energy in outer aura, & enforce core collision/hazard.
    let collided = false;
    let inEnergyFormation = false;
    let activeFormationName = null;
    for (const form of this.energyFormations) {
      form.rotation = normalizeAngle(form.rotation + form.spinSpeed * dt);
      const dx = ship.x - form.x;
      const dy = ship.y - form.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= form.auraRadius) {
        inEnergyFormation = true;
        activeFormationName = form.name;
        if (dist > form.hazardRadius) {
          ship.energy = clamp(ship.energy + 10 * dt, 0, 100);
        }
      }

      if (dist < form.hazardRadius && dist >= form.coreRadius) {
        ship.applyHullDamage(form.hullDps * dt);
        ship.sail.applyDamage((form.hullDps * 0.8) * dt);
      }

      const minCore = form.coreRadius + ship.collisionRadius;
      if (dist < minCore) {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const ny = dist > 0.0001 ? dy / dist : 0;
        const overlap = minCore - dist;
        if (
          ship.resolveCollision(
            { x: form.x, y: form.y, vx: 0, vy: 0 },
            nx,
            ny,
            overlap
          )
        ) {
          collided = true;
        }
      }
    }

    // 4. Enforce Gravitational Anomalies (orbital pull + distortion danger + core collision).
    let inAnomaly = false;
    let activeAnomalyName = null;
    let maxAnomalyPullPct = 0;

    for (const anom of this.gravityAnomalies) {
      const dx = anom.x - ship.x;
      const dy = anom.y - ship.y;
      const dist = Math.hypot(dx, dy);

      if (dist < anom.pullRadius && dist > 1) {
        const nx = dx / dist;
        const ny = dy / dist;
        const falloff = clamp(1 - dist / anom.pullRadius, 0, 1);
        const accel = clamp(
          (anom.strength / Math.max(dist * dist, 1500)) * (0.45 + falloff * 0.75),
          0,
          175
        );
        ship.vx += nx * accel * dt;
        ship.vy += ny * accel * dt;

        const pullPct = Math.round(clamp((accel / 150) * 100, 0, 100));
        if (pullPct > maxAnomalyPullPct) {
          maxAnomalyPullPct = pullPct;
        }

        if (dist <= anom.dangerRadius) {
          inAnomaly = true;
          activeAnomalyName = anom.name;
          ship.energy = Math.max(0, ship.energy - 16 * dt);
          ship.applyHullDamage(5.2 * dt);
          ship.sail.applyDamage(4.5 * dt);
        }
      }

      const minCore = anom.coreRadius + ship.collisionRadius;
      if (dist < minCore) {
        const nx = dist > 0.0001 ? -dx / dist : 1;
        const ny = dist > 0.0001 ? -dy / dist : 0;
        const overlap = minCore - dist;
        if (
          ship.resolveCollision(
            { x: anom.x, y: anom.y, vx: 0, vy: 0 },
            nx,
            ny,
            overlap
          )
        ) {
          collided = true;
        }
      }
    }

    // 5. Advance cosmic dust animation.
    for (const d of this.cosmicDust) {
      d.nx = (d.nx + 0.14 * d.speed * dt) % 1;
      d.ny = (d.ny - 0.06 * d.speed * dt + 1) % 1;
    }

    // 6. Compute wind telemetry & warning alerts.
    const windSample = this.applyGalaxyEdgeWind(
      { angle: 0, strength: 1.4, regionName: this.sectorName },
      ship.x,
      ship.y
    );

    let warningLevel = "nominal";
    let warningMessage = null;
    let warningKind = null;

    if (this.endingSequence.active) {
      warningLevel = "victory";
      warningMessage = "GALACTIC BOUNDARY CROSSED — INTERGALACTIC ASCENSION ACTIVE";
      warningKind = "edge_victory";
    } else if (inAnomaly) {
      warningLevel = "danger";
      warningMessage = `GRAVITATIONAL ANOMALY: ${(activeAnomalyName || "WELL").toUpperCase()} (${maxAnomalyPullPct}% PULL)`;
      warningKind = "edge_danger";
    } else if (gateCleared) {
      warningLevel = "nominal";
      warningMessage = `${GALAXY_EDGE_STAGES[this.currentStageIndex].name.toUpperCase()} — +60 CR`;
      warningKind = "edge_gate";
    } else if (inBlackSpace) {
      warningLevel = "caution";
      warningMessage = `BLACK SPACE ZONE: ${(activeBlackSpaceName || "VOID").toUpperCase()} — WEAK SOLAR WIND`;
      warningKind = "edge_void";
    } else if (inEnergyFormation) {
      warningLevel = "boost";
      warningMessage = `ENERGY FORMATION CURRENT: ${(activeFormationName || "PYLON").toUpperCase()}`;
      warningKind = "edge_formation";
    } else if (this.nextGateIndex >= this.energyGates.length) {
      warningLevel = "nominal";
      warningMessage = "ALL GATES CLEARED — REACH THE GALACTIC RIM BOUNDARY";
      warningKind = "edge_gate";
    }

    const stage = GALAXY_EDGE_STAGES[this.currentStageIndex] ?? GALAXY_EDGE_STAGES[0];
    this.lastTelemetry = {
      active: true,
      stageIndex: this.currentStageIndex,
      stageName: stage.name,
      gatesCleared: this.nextGateIndex,
      gatesTotal: this.energyGates.length,
      inBlackSpace,
      activeBlackSpaceName,
      inEnergyFormation,
      activeFormationName,
      inAnomaly,
      activeAnomalyName,
      anomalyPullPct: maxAnomalyPullPct,
      windModeLabel: windSample.windModeLabel,
      windStrength: windSample.strength,
      endingActive: this.endingSequence.active,
      endingProgress: Number(this.endingSequence.progress.toFixed(2)),
      warningLevel,
      warningMessage,
      warningKind,
    };

    return {
      active: true,
      collided,
      gateCleared,
      stageChanged,
      inWeakZone: inBlackSpace,
      telemetry: this.lastTelemetry,
    };
  }

  /**
   * Render distant rim stars, cosmic dust, Black Space Zones, Energy Formations,
   * Gravitational Anomalies, Advanced Energy Gates, Galactic Boundary Portal,
   * and the special Ending Transcendence Sequence.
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

    // 1. Distant luminous rim stars & cosmic dust.
    for (const star of this.distantRimStars) {
      const sx = halfW + (star.x - camera.x * 0.6);
      const sy = halfH + (star.y - camera.y * 0.6);
      if (sx < -20 || sx > viewport.width + 20 || sy < -20 || sy > viewport.height + 20) {
        continue;
      }
      const alpha = 0.45 + 0.4 * Math.sin(t * star.twinkleSpeed + star.x * 0.01);
      ctx.fillStyle = star.color;
      ctx.globalAlpha = clamp(alpha, 0.2, 0.95);
      ctx.beginPath();
      ctx.arc(sx, sy, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const d of this.cosmicDust) {
      const dx = d.nx * viewport.width;
      const dy = d.ny * viewport.height;
      ctx.fillStyle = d.color;
      ctx.globalAlpha = d.alpha;
      ctx.beginPath();
      ctx.arc(dx, dy, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Black Space Zones (dark interstellar voids with muted outer ring).
    for (const bs of this.blackSpaceZones) {
      const bx = halfW + (bs.x - camera.x);
      const by = halfH + (bs.y - camera.y);
      if (
        bx < -bs.radius - 20 ||
        bx > viewport.width + bs.radius + 20 ||
        by < -bs.radius - 20 ||
        by > viewport.height + bs.radius + 20
      ) {
        continue;
      }
      const vGrad = ctx.createRadialGradient(bx, by, 10, bx, by, bs.radius);
      vGrad.addColorStop(0, "rgba(2, 4, 14, 0.92)");
      vGrad.addColorStop(0.72, "rgba(15, 23, 42, 0.62)");
      vGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = vGrad;
      ctx.beginPath();
      ctx.arc(bx, by, bs.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(100, 116, 139, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(bx, by, bs.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Gravitational Anomalies (warped lensing rings + dark core).
    for (const anom of this.gravityAnomalies) {
      const ax = halfW + (anom.x - camera.x);
      const ay = halfH + (anom.y - camera.y);
      if (
        ax < -anom.pullRadius - 20 ||
        ax > viewport.width + anom.pullRadius + 20 ||
        ay < -anom.pullRadius - 20 ||
        ay > viewport.height + anom.pullRadius + 20
      ) {
        continue;
      }
      const aGrad = ctx.createRadialGradient(ax, ay, anom.coreRadius * 0.5, ax, ay, anom.dangerRadius);
      aGrad.addColorStop(0, "rgba(244, 63, 94, 0.5)");
      aGrad.addColorStop(0.6, "rgba(139, 92, 246, 0.25)");
      aGrad.addColorStop(1, "rgba(139, 92, 246, 0)");
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.arc(ax, ay, anom.dangerRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(251, 113, 133, 0.65)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(ax, ay, anom.dangerRadius, t * 0.9, t * 0.9 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#090717";
      ctx.beginPath();
      ctx.arc(ax, ay, anom.coreRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // 4. Mysterious Energy Formations (harmonic geometric cores & jetstream aura).
    for (const form of this.energyFormations) {
      const fx = halfW + (form.x - camera.x);
      const fy = halfH + (form.y - camera.y);
      if (
        fx < -form.auraRadius - 20 ||
        fx > viewport.width + form.auraRadius + 20 ||
        fy < -form.auraRadius - 20 ||
        fy > viewport.height + form.auraRadius + 20
      ) {
        continue;
      }

      const auraGrad = ctx.createRadialGradient(fx, fy, form.coreRadius, fx, fy, form.auraRadius);
      auraGrad.addColorStop(0, "rgba(34, 211, 238, 0.36)");
      auraGrad.addColorStop(0.55, "rgba(192, 132, 252, 0.16)");
      auraGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, form.auraRadius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating harmonic hexagon/crystal silhouette.
      ctx.strokeStyle = "rgba(103, 232, 249, 0.9)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let v = 0; v <= 6; v += 1) {
        const ang = form.rotation + (v * Math.PI) / 3;
        const px = fx + Math.cos(ang) * form.coreRadius;
        const py = fy + Math.sin(ang) * form.coreRadius;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(14, 116, 144, 0.72)";
      ctx.fill();
      ctx.stroke();
    }

    // 5. Sequential Advanced Energy Gates.
    for (let i = 0; i < this.energyGates.length; i += 1) {
      const gate = this.energyGates[i];
      const gx = halfW + (gate.x - camera.x);
      const gy = halfH + (gate.y - camera.y);
      if (
        gx < -gate.radius - 30 ||
        gx > viewport.width + gate.radius + 30 ||
        gy < -gate.radius - 30 ||
        gy > viewport.height + gate.radius + 30
      ) {
        continue;
      }

      const isActive = i === this.nextGateIndex;
      const color = gate.cleared
        ? "rgba(52, 211, 153, 0.6)"
        : isActive
          ? "rgba(56, 189, 248, 0.95)"
          : "rgba(148, 163, 184, 0.42)";

      ctx.strokeStyle = color;
      ctx.lineWidth = isActive ? 3.8 : 2.2;
      ctx.beginPath();
      ctx.arc(gx, gy, gate.radius, gate.outerAngle, gate.outerAngle + Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx, gy, gate.radius, gate.outerAngle + Math.PI, gate.outerAngle + Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = gate.cleared
        ? "rgba(167, 243, 208, 0.55)"
        : "rgba(232, 121, 249, 0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, gate.radius * 0.72, gate.innerAngle, gate.innerAngle + Math.PI * 1.25);
      ctx.stroke();
    }

    // 6. Final Galactic Rim Boundary Portal & Special Ending Transcendence Sequence.
    const bx = halfW + (this.boundary.x - camera.x);
    const by = halfH + (this.boundary.y - camera.y);
    if (
      bx > -260 &&
      bx < viewport.width + 260 &&
      by > -260 &&
      by < viewport.height + 260
    ) {
      const bGrad = ctx.createRadialGradient(bx, by, 10, bx, by, this.boundary.radius * 1.65);
      bGrad.addColorStop(0, "rgba(255, 255, 255, 0.9)");
      bGrad.addColorStop(0.35, "rgba(103, 232, 249, 0.58)");
      bGrad.addColorStop(0.7, "rgba(192, 132, 252, 0.28)");
      bGrad.addColorStop(1, "rgba(192, 132, 252, 0)");
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(bx, by, this.boundary.radius * 1.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3.2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(bx, by, this.boundary.radius, t * 0.65, t * 0.65 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (this.endingSequence.active && !reducedMotion) {
      const sx = halfW + (ship.x - camera.x);
      const sy = halfH + (ship.y - camera.y);
      const pulse = clamp(1 - this.endingSequence.progress * 0.45, 0.2, 1);
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(20, this.endingSequence.burstRadius * 0.45), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(103, 232, 249, ${(pulse * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(36, this.endingSequence.burstRadius * 0.72), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
