import test from "node:test";
import assert from "node:assert/strict";

import { MISSION_DEFINITIONS, MissionSystem } from "../src/missions/MissionSystem.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("Mission 1: Reach distant planet Aurelia completes and grants credits & energy", () => {
  const events = new EventBus();
  const completed = [];
  events.on("mission:completed", (e) => completed.push(e));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  assert.equal(scene.missions.getCurrentMission().id, "reach_planet");
  const aurelia = scene.environment.solarSystems[0].planets[1];
  const creditsBefore = scene.ship.sail.credits;
  scene.ship.energy = 40;

  scene.ship.x = aurelia.x + aurelia.radius + 45;
  scene.ship.y = aurelia.y;
  scene.update(0.05, { input: null });

  assert.equal(completed.length, 1);
  assert.equal(completed[0].mission.id, "reach_planet");
  assert.equal(scene.ship.sail.credits, creditsBefore + 80);
  assert.ok(scene.ship.energy > 40);
  assert.equal(scene.missions.getCurrentMission().id, "wind_zones");
  assert.ok(scene._missionToastTimer > 0);
});

test("Mission 2: Navigate through 2 distinct solar wind zones with sail deployed", () => {
  const events = new EventBus();
  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });
  scene.missions.setMission(1, 0, 0, scene.solarWind.angle);

  // Visit Azure Jetstream.
  scene.ship.x = -1100;
  scene.ship.y = 560;
  scene.update(0.1, { input: null });
  assert.equal(scene.missions.visitedWindZones.size, 1);
  assert.equal(scene.missions.getCurrentMission().id, "wind_zones");

  // Visit Helios Gale -> completes Mission 2.
  const creditsBefore = scene.ship.sail.credits;
  scene.ship.x = 1120;
  scene.ship.y = -1250;
  scene.update(0.1, { input: null });

  assert.ok(scene.missions.completedIds.has("wind_zones"));
  assert.equal(scene.ship.sail.credits, creditsBefore + 90);
  assert.equal(scene.missions.getCurrentMission().id, "research_data");
});

test("Mission 3: Collect 3 space research data probes", () => {
  const events = new EventBus();
  const dataEvents = [];
  events.on("mission:data_collected", (e) => dataEvents.push(e));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });
  scene.missions.setMission(2, 0, 0, scene.solarWind.angle);

  const creditsBefore = scene.ship.sail.credits;
  for (let i = 0; i < 3; i += 1) {
    const probe = scene.missions.researchNodes[i];
    scene.ship.x = probe.x;
    scene.ship.y = probe.y;
    scene.update(0.05, { input: null });
  }

  assert.equal(dataEvents.length, 3);
  assert.ok(scene.missions.completedIds.has("research_data"));
  assert.equal(scene.ship.sail.credits, creditsBefore + 100);
  assert.equal(scene.missions.getCurrentMission().id, "avoid_asteroids");
});

test("Mission 4: Avoid asteroid fields resets on asteroid hit and completes after 900 km clean transit", () => {
  const events = new EventBus();
  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });
  scene.missions.setMission(3, 0, 0, scene.solarWind.angle);

  // Accumulate some clean distance, then collide with an asteroid -> resets clean run.
  scene.missions.cleanDistanceKm = 450;
  const ast = scene.asteroids.asteroids[0];
  ast.x = scene.ship.x + 10;
  ast.y = scene.ship.y;
  ast.radius = 24;
  scene.ship.vx = 70;
  scene.update(0.05, { input: null });

  assert.equal(scene.missions.cleanDistanceKm, 0);
  assert.equal(scene.missions.lastAsteroidResetNotice, true);

  // Sail cleanly downwind without hits until >= 900 km.
  scene.asteroids.reset(5000, 5000); // Move asteroids far away for clean stretch
  scene.setSolarWind(0, 1.4);
  scene.ship.invulnerableTimer = 0;
  scene.ship.rotation = 0;
  scene.ship.setSailAngle(0);
  scene.ship.visualSailAngle = 0;
  scene.ship.vx = 140;
  scene.ship.vy = 0;
  const creditsBefore = scene.ship.sail.credits;
  for (let i = 0; i < 30; i += 1) {
    scene.update(0.1, { input: null });
  }

  assert.ok(scene.missions.completedIds.has("avoid_asteroids"));
  assert.ok(scene.ship.sail.credits >= creditsBefore + 110);
  assert.equal(scene.missions.getCurrentMission().id, "checkpoints");
});

test("Mission 5 & Mission 6: Pass through 3 navigation checkpoints and dock at Helios Haven space station", () => {
  const events = new EventBus();
  const checkpointEvents = [];
  events.on("mission:checkpoint_passed", (e) => checkpointEvents.push(e));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });
  scene.missions.setMission(4, 0, 0, scene.solarWind.angle);

  // Pass sequentially through all 3 checkpoints.
  for (let i = 0; i < 3; i += 1) {
    const gate = scene.missions.checkpoints[i];
    scene.ship.x = gate.x;
    scene.ship.y = gate.y;
    scene.update(0.05, { input: null });
  }

  assert.equal(checkpointEvents.length, 3);
  assert.ok(scene.missions.completedIds.has("checkpoints"));
  assert.equal(scene.missions.getCurrentMission().id, "space_station");

  // Mission 6: Dock at Helios Haven space station with damaged hull & sail -> full repair + 160 Cr.
  scene.ship.hull = 55;
  scene.ship.sail.durability = 40;
  const creditsBefore = scene.ship.sail.credits;
  const station = scene.missions.spaceStations.find((s) => s.id === "helios_haven");
  assert.ok(station);

  scene.ship.x = station.x;
  scene.ship.y = station.y;
  scene.update(0.05, { input: null });

  assert.ok(scene.missions.completedIds.has("space_station"));
  assert.equal(scene.missions.allCompleted, true);
  assert.equal(scene.ship.sail.credits, creditsBefore + 160);
  assert.equal(scene.ship.hull, scene.ship.maxHull);
  assert.equal(scene.ship.sail.durability, scene.ship.sail.getMaxDurability());

  // Render mission indicators, stations, probes, and checkpoints cleanly.
  const ctx = createMockContext();
  scene.missions.setMission(2, 0, 0, scene.solarWind.angle);
  scene.render(ctx, { width: 1280, height: 720 });
  scene.missions.setMission(4, 0, 0, scene.solarWind.angle);
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});

test("MissionSystem serializes and restores mission snapshots cleanly", () => {
  const sys = new MissionSystem();
  assert.equal(MISSION_DEFINITIONS.length, 6);
  sys.missionIndex = 2;
  sys.completedIds.add("reach_planet");
  sys.completedIds.add("wind_zones");
  sys.researchNodes[0].collected = true;
  sys.dataCollectedCount = 1;

  const snap = sys.toSnapshot();
  const restored = new MissionSystem();
  restored.loadSnapshot(snap);

  assert.equal(restored.missionIndex, 2);
  assert.equal(restored.completedIds.has("reach_planet"), true);
  assert.equal(restored.researchNodes[0].collected, true);
  assert.equal(restored.getMissionSummaries().filter((m) => m.status === "completed").length, 2);
});
