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
  {
    index: 8,
    id: "black_hole_approach",
    name: "The Black Hole Approach",
    subtitle: "Navigate around the massive black hole's gravity well",
    difficulty: 9,
    alwaysUnlocked: true,
    stageTag: "Phase 16 · Level 1",
    description:
      "Angle your solar sail across gravitational shear currents around Gargantua Singularity, evade orbiting accretion shards and danger zones, and reach the Horizon Escape Buoy.",
    startPos: { x: -360, y: 120, vx: 14, vy: -12, rotation: -0.6, sailAngle: 18 },
    asteroidCount: 20,
    baseWind: { angle: -0.45, strength: 1.32 },
    weatherMode: "standard",
    blackHole: {
      name: "Gargantua Singularity",
      x: 240,
      y: -180,
      eventHorizonRadius: 72,
      dangerZoneRadius: 220,
      gravityWellRadius: 780,
    },
    completion: {
      type: "waypoint",
      targetPoint: { x: 860, y: -420, radius: 74, label: "Horizon Escape Buoy" },
      minDistanceKm: 950,
    },
    rewards: {
      credits: 350,
      xp: 400,
      repairKitsBonus: 1,
      resources: {
        metalFragments: 12,
        researchData: 14,
        repairMaterials: 8,
        navigationComponents: 10,
      },
      summary: "+350 Cr · +14 Research · +10 Nav · +1 Kit · +400 XP",
    },
  },
  {
    index: 9,
    id: "comet_chase",
    name: "The Comet Chase",
    subtitle: "Follow the comet's wake currents before it vanishes",
    difficulty: 10,
    alwaysUnlocked: true,
    stageTag: "Phase 17 · Level 2",
    description:
      "Ride the comet's solar wind slipstream across a colourful icy nebula, dodge moving ice fragments and sudden course shifts, and reach Comet Rendezvous Gate before the countdown ends.",
    startPos: { x: -320, y: 110, vx: 18, vy: -8, rotation: -0.45, sailAngle: 8 },
    asteroidCount: 12,
    baseWind: { angle: -0.46, strength: 1.45 },
    weatherMode: "standard",
    cometChase: {
      timeLimit: 85,
      slipstreamRadius: 450,
    },
    completion: {
      type: "waypoint",
      targetPoint: { x: 1140, y: -480, radius: 82, label: "Comet Rendezvous Gate" },
      minDistanceKm: 1100,
    },
    rewards: {
      credits: 380,
      xp: 450,
      repairKitsBonus: 1,
      resources: {
        metalFragments: 10,
        researchData: 16,
        repairMaterials: 8,
        navigationComponents: 14,
      },
      summary: "+380 Cr · +16 Research · +14 Nav · +1 Kit · +450 XP",
    },
  },
  {
    index: 10,
    id: "magnetic_storm",
    name: "The Magnetic Storm",
    subtitle: "Steer through magnetic anomalies and changing wind fronts",
    difficulty: 11,
    alwaysUnlocked: true,
    stageTag: "Phase 18 · Level 3",
    description:
      "Navigate unstable dipole fields and sudden heading shifts across Lorentz Expanse, dodge high-voltage magnetic energy zones and charged debris, and dock safely at Faraday Harbor.",
    startPos: { x: -340, y: 160, vx: 15, vy: -8, rotation: -0.42, sailAngle: 12 },
    asteroidCount: 14,
    baseWind: { angle: -0.35, strength: 1.28 },
    weatherMode: "standard",
    magneticStorm: {
      sectorName: "Lorentz Expanse",
    },
    completion: {
      type: "waypoint",
      targetPoint: { x: 1040, y: -420, radius: 78, label: "Faraday Safe Harbor" },
      minDistanceKm: 1050,
    },
    rewards: {
      credits: 420,
      xp: 500,
      repairKitsBonus: 1,
      resources: {
        metalFragments: 14,
        researchData: 16,
        repairMaterials: 10,
        navigationComponents: 14,
      },
      summary: "+420 Cr · +16 Research · +14 Metal · +1 Kit · +500 XP",
    },
  },
  {
    index: 11,
    id: "ring_planet_run",
    name: "The Ring Planet Run",
    subtitle: "Thread narrow planetary ring gaps and rotating debris",
    difficulty: 12,
    alwaysUnlocked: true,
    stageTag: "Phase 19 · Level 4",
    description:
      "Choose an inner gap corridor or wider outer bypass around giant ringed Kronos Major, dodge rotating debris and ring boulders, and escape safely to the exit checkpoint.",
    startPos: { x: -380, y: 120, vx: 15, vy: -9, rotation: -0.45, sailAngle: 10 },
    asteroidCount: 12,
    baseWind: { angle: -0.38, strength: 1.32 },
    weatherMode: "standard",
    ringPlanet: {
      planetName: "Kronos Major",
      x: 260,
      y: -160,
      radius: 112,
    },
    completion: {
      type: "waypoint",
      targetPoint: { x: 980, y: -420, radius: 78, label: "Ring Exit Checkpoint" },
      minDistanceKm: 980,
    },
    rewards: {
      credits: 460,
      xp: 550,
      repairKitsBonus: 1,
      resources: {
        metalFragments: 16,
        researchData: 18,
        repairMaterials: 10,
        navigationComponents: 16,
      },
      summary: "+460 Cr · +18 Research · +16 Nav · +1 Kit · +550 XP",
    },
  },
  {
    index: 12,
    id: "twin_star_challenge",
    name: "The Twin Star Challenge",
    subtitle: "Balance opposing solar winds between two nearby stars",
    difficulty: 13,
    alwaysUnlocked: true,
    stageTag: "Phase 20 · Level 5",
    description:
      "Sail between competing binary stars Solis Azure and Ignis Crimson, balance opposing solar wind vectors, evade intense coronal energy zones, and dock at Binary Beacon Gate.",
    startPos: { x: -340, y: 120, vx: 14, vy: -8, rotation: -0.45, sailAngle: 12 },
    asteroidCount: 14,
    baseWind: { angle: -0.4, strength: 1.35 },
    weatherMode: "standard",
    twinStar: {
      starAX: -140,
      starAY: -320,
      starBX: 560,
      starBY: 220,
    },
    completion: {
      type: "twin_star_waypoint",
      targetPoint: { x: 1020, y: -460, radius: 76, label: "Binary Beacon Gate" },
      minDistanceKm: 1200,
      minStarDomains: 2,
    },
    rewards: {
      credits: 520,
      xp: 650,
      repairKitsBonus: 2,
      resources: {
        metalFragments: 18,
        researchData: 22,
        repairMaterials: 14,
        navigationComponents: 20,
      },
      summary: "+520 Cr · +22 Research · +20 Nav · +2 Kits · +650 XP",
    },
  },
  {
    index: 13,
    id: "space_debris_field",
    name: "The Space Debris Field",
    subtitle: "Weave through moving wreckage & salvage optional energy cells",
    difficulty: 14,
    alwaysUnlocked: true,
    stageTag: "Phase 21 · Level 6",
    description:
      "Pilot across an abandoned orbital graveyard packed with moving satellites and hull wreckage, ride rapid solar wind gusts to dodge impacts, salvage optional energy cells, and reach the exit beacon.",
    startPos: { x: -380, y: 140, vx: 15, vy: -9, rotation: -0.42, sailAngle: 10 },
    asteroidCount: 8,
    baseWind: { angle: -0.42, strength: 1.62 },
    weatherMode: "standard",
    debrisField: {
      sectorName: "Kessler Graveyard",
    },
    completion: {
      type: "waypoint",
      targetPoint: { x: 1060, y: -440, radius: 80, label: "Graveyard Exit Beacon" },
      minDistanceKm: 1050,
    },
    rewards: {
      credits: 560,
      xp: 700,
      repairKitsBonus: 2,
      resources: {
        metalFragments: 24,
        researchData: 20,
        repairMaterials: 16,
        navigationComponents: 18,
      },
      summary: "+560 Cr · +24 Metal · +20 Research · +2 Kits · +700 XP",
    },
  },
  {
    index: 14,
    id: "nebula_labyrinth",
    name: "The Nebula Labyrinth",
    subtitle: "Thread chromatic plasma gates and avoid ionized walls",
    difficulty: 15,
    alwaysUnlocked: true,
    stageTag: "Phase 22 · Level 7",
    description:
      "Navigate winding ionized nebula channels through 3 sequential Plasma Gates, steer clear of static gas walls and spore-rocks, and exit at the Labyrinth Relay.",
    startPos: { x: -340, y: 110, vx: 15, vy: -8, rotation: -0.45, sailAngle: 10 },
    asteroidCount: 10,
    baseWind: { angle: -0.35, strength: 1.38 },
    weatherMode: "standard",
    nebulaMaze: {
      sectorName: "Chroma Labyrinth",
    },
    completion: {
      type: "nebula_waypoint",
      targetPoint: { x: 1060, y: -400, radius: 78, label: "Labyrinth Exit Relay" },
      minDistanceKm: 1100,
      minCheckpoints: 3,
    },
    rewards: {
      credits: 620,
      xp: 800,
      repairKitsBonus: 2,
      resources: {
        metalFragments: 22,
        researchData: 26,
        repairMaterials: 18,
        navigationComponents: 24,
      },
      summary: "+620 Cr · +26 Research · +24 Nav · +2 Kits · +800 XP",
    },
  },
  {
    index: 15,
    id: "deep_space_finale",
    name: "The Deep Space Finale",
    subtitle: "Master pulsar surges, void shadows & rifts to Sanctuary",
    difficulty: 16,
    alwaysUnlocked: true,
    stageTag: "Phase 23 · Level 8",
    description:
      "Conquer all deep-space trials across pulsar wavefronts, void shadow troughs, subspace rifts, and hyper-meteor streams through 2 Frontier Relays to Sanctuary Citadel.",
    startPos: { x: -360, y: 120, vx: 16, vy: -10, rotation: -0.42, sailAngle: 10 },
    asteroidCount: 14,
    baseWind: { angle: -0.38, strength: 1.4 },
    weatherMode: "standard",
    deepSpaceFinale: {
      sectorName: "Sanctuary Frontier",
    },
    completion: {
      type: "finale_waypoint",
      targetPoint: { x: 1320, y: -560, radius: 84, label: "Sanctuary Citadel Gate" },
      minDistanceKm: 1600,
      minRelays: 2,
    },
    rewards: {
      credits: 800,
      xp: 1000,
      repairKitsBonus: 3,
      resources: {
        metalFragments: 30,
        researchData: 35,
        repairMaterials: 25,
        navigationComponents: 30,
      },
      summary: "+800 Cr · Grand Resource Cache · +3 Kits · +1,000 XP",
    },
  },
  {
    index: 16,
    id: "solar_eclipse",
    name: "The Solar Eclipse",
    subtitle: "Coast through totality & re-trim sail as sunlight returns",
    difficulty: 17,
    alwaysUnlocked: true,
    stageTag: "Phase 22 · Level 7",
    description:
      "Navigate past moving planet Umbra as it eclipses star Helios Corona, conserve momentum when solar wind drops during totality, dodge dark obstacles, and reach Solstice Safe Relay before eclipse lockout.",
    startPos: { x: -360, y: 120, vx: 16, vy: -8, rotation: -0.42, sailAngle: 8 },
    asteroidCount: 10,
    baseWind: { angle: -0.36, strength: 1.45 },
    weatherMode: "standard",
    solarEclipse: {
      sectorName: "Umbra Horizon",
      cycleDuration: 24,
      timeLimit: 72,
    },
    completion: {
      type: "waypoint",
      targetPoint: { x: 1040, y: -420, radius: 78, label: "Solstice Safe Relay" },
      minDistanceKm: 1020,
    },
    rewards: {
      credits: 660,
      xp: 850,
      repairKitsBonus: 2,
      resources: {
        metalFragments: 24,
        researchData: 28,
        repairMaterials: 20,
        navigationComponents: 26,
      },
      summary: "+660 Cr · +28 Research · +26 Nav · +2 Kits · +850 XP",
    },
  },
  {
    index: 17,
    id: "galactic_gateway",
    name: "The Galactic Gateway",
    subtitle: "Clear rotating energy gates on high-speed streams to the portal",
    difficulty: 18,
    alwaysUnlocked: true,
    stageTag: "Phase 23 · Level 8",
    description:
      "Thread 4 sequential rotating Energy Gates across high-velocity cosmic jetstreams, evade kinetic spinners and unstable energy fields over 1,850 km, and enter The Final Galactic Gateway.",
    startPos: { x: -380, y: 140, vx: 18, vy: -10, rotation: -0.42, sailAngle: 10 },
    asteroidCount: 16,
    baseWind: { angle: -0.4, strength: 1.75 },
    weatherMode: "standard",
    galacticGateway: {
      sectorName: "Galactic Conduit",
      portalX: 1460,
      portalY: -640,
      portalRadius: 86,
    },
    completion: {
      type: "gateway_waypoint",
      targetPoint: { x: 1460, y: -640, radius: 86, label: "Final Galactic Gateway" },
      minDistanceKm: 1850,
      minGates: 4,
    },
    rewards: {
      credits: 1000,
      xp: 1200,
      repairKitsBonus: 3,
      resources: {
        metalFragments: 35,
        researchData: 40,
        repairMaterials: 30,
        navigationComponents: 35,
      },
      summary: "+1,000 Cr · Ultimate Cosmic Cache · +3 Kits · +1,200 XP",
    },
  },
  {
    index: 18,
    id: "quantum_tunnel",
    name: "The Quantum Tunnel",
    subtitle: "Activate 3 energy checkpoints before tunnel collapse",
    difficulty: 19,
    alwaysUnlocked: true,
    stageTag: "Phase 24 · Level 1",
    description:
      "Thread narrow glowing quantum walls and phasing barriers through unstable gravity bends, activate 3 Energy Checkpoints, and reach the Quantum Exit Aperture before tunnel collapse.",
    startPos: { x: -340, y: 120, vx: 16, vy: -8, rotation: -0.45, sailAngle: 10 },
    asteroidCount: 6,
    baseWind: { angle: -0.45, strength: 1.4 },
    weatherMode: "standard",
    quantumTunnel: {
      sectorName: "Subspace Conduit",
      timeLimit: 78,
      corridorHalfWidth: 150,
    },
    completion: {
      type: "quantum_waypoint",
      targetPoint: { x: 1080, y: -440, radius: 78, label: "Quantum Exit Aperture" },
      minDistanceKm: 1150,
      minCheckpoints: 3,
    },
    rewards: {
      credits: 720,
      xp: 900,
      repairKitsBonus: 2,
      resources: {
        metalFragments: 26,
        researchData: 32,
        repairMaterials: 22,
        navigationComponents: 30,
      },
      summary: "+720 Cr · +32 Research · +30 Nav · +2 Kits · +900 XP",
    },
  },
  {
    index: 19,
    id: "crystal_nebula",
    name: "The Crystal Nebula",
    subtitle: "Steer via reflected crystal winds & collect 5 rare crystals",
    difficulty: 20,
    alwaysUnlocked: true,
    stageTag: "Phase 25 · Level 2",
    description:
      "Weave between giant luminous crystal monoliths, ride reflected solar wind streams to change direction cleanly, dodge rotating crystal shards, gather 5 rare Energy Crystals, and reach Prism Sanctuary.",
    startPos: { x: -340, y: 120, vx: 15, vy: -8, rotation: -0.45, sailAngle: 10 },
    asteroidCount: 8,
    baseWind: { angle: -0.38, strength: 1.35 },
    weatherMode: "standard",
    crystalNebula: {
      sectorName: "Prism Nebula",
    },
    completion: {
      type: "crystal_waypoint",
      targetPoint: { x: 1100, y: -450, radius: 78, label: "Crystal Prism Sanctuary" },
      minDistanceKm: 1100,
      minCrystals: 5,
    },
    rewards: {
      credits: 760,
      xp: 950,
      repairKitsBonus: 2,
      resources: {
        metalFragments: 24,
        researchData: 36,
        repairMaterials: 20,
        navigationComponents: 28,
      },
      summary: "+760 Cr · +36 Research · +28 Nav · +2 Kits · +950 XP",
    },
  },
  {
    index: 20,
    id: "planetary_slingshot",
    name: "The Planetary Slingshot",
    subtitle: "Chain gravity-assisted orbital arcs past moons to Omega Relay",
    difficulty: 21,
    alwaysUnlocked: true,
    stageTag: "Phase 26 · Level 3",
    description:
      "Harness escalating planetary gravity fields around Vega Minor, Helios Titan, and Hyperion Mass for slingshot speed boosts, clear 3 sequential Orbital Checkpoints, dodge moons, and dock at Deep Relay Omega.",
    startPos: { x: -340, y: 120, vx: 18, vy: -10, rotation: -0.42, sailAngle: 12 },
    asteroidCount: 10,
    baseWind: { angle: -0.35, strength: 1.32 },
    weatherMode: "standard",
    planetarySlingshot: {
      sectorName: "Kepler Slingshot Lane",
    },
    completion: {
      type: "slingshot_waypoint",
      targetPoint: { x: 1260, y: -490, radius: 80, label: "Deep Relay Omega" },
      minDistanceKm: 1350,
      minCheckpoints: 3,
    },
    rewards: {
      credits: 820,
      xp: 1050,
      repairKitsBonus: 2,
      resources: {
        metalFragments: 28,
        researchData: 38,
        repairMaterials: 24,
        navigationComponents: 32,
      },
      summary: "+820 Cr · +38 Research · +32 Nav · +2 Kits · +1,050 XP",
    },
  },
  {
    index: 21,
    id: "pulsar_escape",
    name: "The Pulsar Escape",
    subtitle: "Time safe-zone sprints between sweeping pulsar energy beams",
    difficulty: 22,
    alwaysUnlocked: true,
    stageTag: "Phase 27 · Level 4",
    description:
      "Read Vela Pulsar X-1's periodic beam sweeps, shelter inside shielded Safe Zones, re-trim your solar sail between beam strikes, and reach the Pulsar Escape Beacon before energy danger peaks.",
    startPos: { x: -340, y: 120, vx: 16, vy: -8, rotation: -0.42, sailAngle: 10 },
    asteroidCount: 10,
    baseWind: { angle: -0.42, strength: 1.42 },
    weatherMode: "standard",
    pulsarEscape: {
      sectorName: "Vela Pulsar Sector",
      pulsarX: 240,
      pulsarY: -180,
      timeLimit: 76,
    },
    completion: {
      type: "waypoint",
      targetPoint: { x: 1120, y: -460, radius: 80, label: "Pulsar Escape Beacon" },
      minDistanceKm: 1150,
    },
    rewards: {
      credits: 880,
      xp: 1100,
      repairKitsBonus: 2,
      resources: {
        metalFragments: 30,
        researchData: 42,
        repairMaterials: 26,
        navigationComponents: 34,
      },
      summary: "+880 Cr · +42 Research · +34 Nav · +2 Kits · +1,100 XP",
    },
  },
  {
    index: 22,
    id: "edge_of_galaxy",
    name: "The Edge of the Galaxy",
    subtitle: "Master 4 rim gates, black voids & anomalies to the Galaxy Boundary",
    difficulty: 23,
    alwaysUnlocked: true,
    stageTag: "Phase 31 · Level 8",
    description:
      "Cross the breathtaking Outer Galactic Rim across 4 escalating stages: conserve momentum in weak Black Space voids, harness luminous Energy Formation jetstreams, clear 4 Advanced Energy Gates, evade gravitational anomalies, and breach the Galactic Rim Boundary.",
    startPos: { x: -340, y: 120, vx: 18, vy: -8, rotation: -0.4, sailAngle: 12 },
    asteroidCount: 12,
    baseWind: { angle: -0.4, strength: 1.38 },
    weatherMode: "standard",
    galaxyEdge: {
      sectorName: "Outer Galactic Rim",
      boundaryX: 1580,
      boundaryY: -680,
      boundaryRadius: 92,
      boundaryLabel: "Galactic Rim Boundary",
    },
    completion: {
      type: "edge_waypoint",
      targetPoint: {
        x: 1580,
        y: -680,
        radius: 92,
        label: "Galactic Rim Boundary",
      },
      minDistanceKm: 1650,
      minGates: 4,
    },
    rewards: {
      credits: 1500,
      xp: 2000,
      repairKitsBonus: 4,
      resources: {
        metalFragments: 50,
        researchData: 75,
        repairMaterials: 45,
        navigationComponents: 60,
      },
      summary: "+1,500 Cr · Ultimate Rim Cache · +4 Kits · +2,000 XP",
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
    const level = LEVEL_DEFINITIONS[index];
    if (!level) {
      return false;
    }
    return (
      Boolean(level.alwaysUnlocked) ||
      (index >= 0 && index <= this.unlockedLevelIndex)
    );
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
  update(
    dt,
    {
      ship,
      environment,
      solarWind,
      movedDistanceKm,
      inWeakZone = false,
      twinStarDomainsCount = 0,
      nebulaCheckpointsCleared = 0,
      finaleRelaysCleared = 0,
      gatewayGatesCleared = 0,
      quantumCheckpointsCleared = 0,
      crystalCrystalsCollected = 0,
      slingshotCheckpointsCleared = 0,
      edgeGatesCleared = 0,
    }
  ) {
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
            : comp.type === "twin_star_waypoint"
              ? twinStarDomainsCount >= (comp.minStarDomains ?? 2)
              : comp.type === "nebula_waypoint"
                ? nebulaCheckpointsCleared >= (comp.minCheckpoints ?? 3)
                : comp.type === "finale_waypoint"
                  ? finaleRelaysCleared >= (comp.minRelays ?? 2)
                  : comp.type === "gateway_waypoint"
                    ? gatewayGatesCleared >= (comp.minGates ?? 4)
                    : comp.type === "quantum_waypoint"
                      ? quantumCheckpointsCleared >= (comp.minCheckpoints ?? 3)
                      : comp.type === "crystal_waypoint"
                        ? crystalCrystalsCollected >= (comp.minCrystals ?? 5)
                        : comp.type === "slingshot_waypoint"
                          ? slingshotCheckpointsCleared >= (comp.minCheckpoints ?? 3)
                          : comp.type === "edge_waypoint"
                            ? edgeGatesCleared >= (comp.minGates ?? 4)
                            : true;

      const waypointProgress = clamp(1 - (dist - target.radius) / 900, 0, 1);
      const travelProgress =
        distNeeded > 0 ? clamp(this.levelDistanceKm / distNeeded, 0, 1) : 1;
      progress = distNeeded > 0 ? (waypointProgress + travelProgress) * 0.5 : waypointProgress;

      if (comp.type === "twin_star_waypoint" && !zoneMet) {
        progressLabel = `Traverse Both Star Winds (${twinStarDomainsCount}/2) · ${target.label}`;
      } else if (comp.type === "nebula_waypoint" && !zoneMet) {
        progressLabel = `Clear Plasma Gates (${nebulaCheckpointsCleared}/${comp.minCheckpoints ?? 3}) · ${target.label}`;
      } else if (comp.type === "finale_waypoint" && !zoneMet) {
        progressLabel = `Clear Frontier Relays (${finaleRelaysCleared}/${comp.minRelays ?? 2}) · ${target.label}`;
      } else if (comp.type === "gateway_waypoint" && !zoneMet) {
        progressLabel = `Clear Energy Gates (${gatewayGatesCleared}/${comp.minGates ?? 4}) · ${target.label}`;
      } else if (comp.type === "quantum_waypoint" && !zoneMet) {
        progressLabel = `Activate Checkpoints (${quantumCheckpointsCleared}/${comp.minCheckpoints ?? 3}) · ${target.label}`;
      } else if (comp.type === "crystal_waypoint" && !zoneMet) {
        progressLabel = `Collect Rare Crystals (${crystalCrystalsCollected}/${comp.minCrystals ?? 5}) · ${target.label}`;
      } else if (comp.type === "slingshot_waypoint" && !zoneMet) {
        progressLabel = `Clear Orbital Arcs (${slingshotCheckpointsCleared}/${comp.minCheckpoints ?? 3}) · ${target.label}`;
      } else if (comp.type === "edge_waypoint" && !zoneMet) {
        progressLabel = `Clear Rim Gates (${edgeGatesCleared}/${comp.minGates ?? 4}) · ${target.label}`;
      } else if (distNeeded > 0 && !distMet) {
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

      const nextLvl = LEVEL_DEFINITIONS[this.currentLevelIndex + 1];
      if (
        nextLvl &&
        !nextLvl.alwaysUnlocked &&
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
    const candidateIdx = clamp(
      Number(snapshot.currentLevelIndex ?? 0),
      0,
      LEVEL_DEFINITIONS.length - 1
    );
    this.currentLevelIndex = this.isUnlocked(candidateIdx)
      ? candidateIdx
      : this.unlockedLevelIndex;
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
