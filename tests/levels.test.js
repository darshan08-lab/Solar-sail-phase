import test from "node:test";
import assert from "node:assert/strict";

import { LEVEL_DEFINITIONS, LevelSystem } from "../src/levels/LevelSystem.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("LevelSystem preserves all 8 campaign levels and adds Phase 16-31 expansion levels", () => {
  const sys = new LevelSystem();
  assert.equal(LEVEL_DEFINITIONS.length, 23);
  assert.equal(sys.isUnlocked(0), true);
  assert.equal(sys.isUnlocked(1), false);
  for (let idx = 8; idx <= 22; idx += 1) {
    assert.equal(sys.isUnlocked(idx), true);
  }

  const expectedNames = [
    "First Flight",
    "Solar Drift",
    "Asteroid Passage",
    "Wind Reversal",
    "Planetary Orbit",
    "Solar Storm",
    "Deep Space",
    "Final Voyage",
    "The Black Hole Approach",
    "The Comet Chase",
    "The Magnetic Storm",
    "The Ring Planet Run",
    "The Twin Star Challenge",
    "The Space Debris Field",
    "The Nebula Labyrinth",
    "The Deep Space Finale",
    "The Solar Eclipse",
    "The Galactic Gateway",
    "The Quantum Tunnel",
    "The Crystal Nebula",
    "The Planetary Slingshot",
    "The Pulsar Escape",
    "The Edge of the Galaxy",
  ];

  expectedNames.forEach((name, i) => {
    assert.equal(LEVEL_DEFINITIONS[i].name, name);
    assert.equal(LEVEL_DEFINITIONS[i].difficulty, i + 1);
  });

  // Campaign snapshot persistence.
  sys.unlockedLevelIndex = 3;
  sys.completedLevelIds.add("first_flight");
  const snap = sys.toCampaignSnapshot();
  const restored = new LevelSystem();
  restored.loadCampaignSnapshot(snap);
  assert.equal(restored.unlockedLevelIndex, 3);
  assert.equal(restored.completedLevelIds.has("first_flight"), true);
});

test("All 8 playable levels configure real solar sailing physics and complete cleanly", () => {
  const events = new EventBus();
  const completedLevels = [];
  events.on("level:completed", (payload) => completedLevels.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  // Level 1: First Flight (calm weather, sail propelled toward training buoy).
  scene.startLevel(0);
  assert.equal(scene.conditions.weatherMode, "calm");
  scene.ship.vx = 0;
  scene.ship.vy = 0;
  for (let i = 0; i < 6; i += 1) {
    scene.update(0.05, { input: null });
  }
  assert.ok(scene.ship.getSpeed() > 5, "Level 1 must propel craft via solar sailing physics");
  const l1Target = scene.levels.getCurrentLevel().completion.targetPoint;
  scene.ship.x = l1Target.x;
  scene.ship.y = l1Target.y;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.isUnlocked(1), true);

  // Level 2: Solar Drift (changing winds across wind zones).
  scene.startLevel(1);
  scene.ship.x = -460;
  scene.ship.y = 310;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.isUnlocked(2), true);

  // Level 3: Asteroid Passage (24 asteroids + minimum distance + passage beacon).
  scene.startLevel(2);
  assert.equal(scene.asteroids.asteroids.length, 24);
  scene.levels.levelDistanceKm = 460;
  scene.ship.x = -560;
  scene.ship.y = 240;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.isUnlocked(3), true);

  // Level 4: Wind Reversal (reversal weather mode + wind shifts).
  scene.startLevel(3);
  assert.equal(scene.conditions.weatherMode, "reversal");
  scene.conditions.phaseTimer = 0.01;
  scene.conditions.update(0.05);
  assert.equal(scene.conditions.weatherPhase, "shear_warning");
  scene.levels.levelDistanceKm = 360;
  scene.ship.x = 420;
  scene.ship.y = -340;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.isUnlocked(4), true);

  // Level 5: Planetary Orbit (reach Aurelia safely).
  scene.startLevel(4);
  const aurelia = scene.environment.solarSystems[0].planets[1];
  scene.ship.x = aurelia.x + aurelia.radius + 45;
  scene.ship.y = aurelia.y;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.isUnlocked(5), true);

  // Level 6: Solar Storm (storm bursts + drydock shelter).
  scene.startLevel(5);
  assert.equal(scene.conditions.weatherMode, "storm");
  scene.levels.levelDistanceKm = 620;
  scene.ship.x = -240;
  scene.ship.y = -260;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.isUnlocked(6), true);

  // Level 7: Deep Space (weak wind region traversal -> Deep Observatory).
  scene.startLevel(6);
  scene.ship.x = -640;
  scene.ship.y = -1180;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.visitedWeakZone, true);
  scene.levels.levelDistanceKm = 420;
  scene.ship.x = -760;
  scene.ship.y = -1180;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.isUnlocked(7), true);

  // Level 8: Final Voyage (1,800 km long distance + Helios Haven dock).
  scene.startLevel(7);
  assert.equal(scene.conditions.weatherMode, "unstable");
  scene.levels.levelDistanceKm = 1820;
  scene.ship.x = 980;
  scene.ship.y = -780;
  scene.update(0.05, { input: null });
  assert.equal(scene.levels.completedLevelIds.has("final_voyage"), true);
  assert.equal(completedLevels.length, 8);

  const ctx = createMockContext();
  scene.startLevel(0);
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});
