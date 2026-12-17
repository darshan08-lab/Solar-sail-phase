import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("GalaxyEdgeSystem contrasts weak Black Space voids with Energy Formations, gravity anomalies, and multi-stage gates", () => {
  const events = new EventBus();
  const hudUpdates = [];
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(22);

  assert.equal(scene.galaxyEdge.active, true);
  assert.equal(scene.galaxyEdge.energyGates.length, 4);
  assert.equal(scene.galaxyEdge.blackSpaceZones.length, 3);
  assert.equal(scene.galaxyEdge.energyFormations.length, 3);
  assert.equal(scene.galaxyEdge.gravityAnomalies.length, 3);

  // 1. Inside weak-wind Black Space Zone -> weak wind current & inWeakZone true
  const bs = scene.galaxyEdge.blackSpaceZones[0];
  scene.ship.x = bs.x;
  scene.ship.y = bs.y;
  const weakWind = scene.galaxyEdge.applyGalaxyEdgeWind(
    { angle: 0, strength: 1.5, regionName: "Test" },
    bs.x,
    bs.y
  );
  assert.ok(weakWind.strength < 0.72);
  scene.update(0.15, null);
  assert.equal(scene.galaxyEdge.lastTelemetry.inBlackSpace, true);
  assert.equal(scene.levels.visitedWeakZone, true);

  // 2. Inside mysterious Energy Formation outer aura -> powerful jetstream current
  const form = scene.galaxyEdge.energyFormations[0];
  scene.ship.x = form.x + form.hazardRadius + 24;
  scene.ship.y = form.y;
  const boostWind = scene.galaxyEdge.applyGalaxyEdgeWind(
    { angle: 0, strength: 1.0, regionName: "Test" },
    scene.ship.x,
    scene.ship.y
  );
  assert.ok(boostWind.strength > 1.5);
  scene.update(0.15, null);
  assert.equal(scene.galaxyEdge.lastTelemetry.inEnergyFormation, true);

  // 3. Inside Gravitational Anomaly danger radius -> trajectory pulled & danger telemetry emitted
  const anom = scene.galaxyEdge.gravityAnomalies[0];
  scene.ship.x = anom.x - (anom.dangerRadius - 12);
  scene.ship.y = anom.y;
  scene.ship.vx = 0;
  scene.ship.vy = 0;
  const hullBefore = scene.ship.hull;
  scene.update(0.2, null);
  assert.ok(scene.ship.vx > 0, "Gravity anomaly must accelerate craft inward");
  assert.equal(scene.galaxyEdge.lastTelemetry.inAnomaly, true);
  assert.ok(scene.ship.hull < hullBefore);

  // 4. Advance sequential Advanced Energy Gates -> advances stages 0 -> 4
  assert.equal(scene.galaxyEdge.currentStageIndex, 0);
  for (let i = 0; i < 4; i += 1) {
    const gate = scene.galaxyEdge.energyGates[i];
    scene.ship.x = gate.x;
    scene.ship.y = gate.y;
    scene.update(0.05, null);
  }
  assert.equal(scene.galaxyEdge.nextGateIndex, 4);
  assert.equal(scene.galaxyEdge.currentStageIndex, 3);

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.edgeActive, true);
  assert.equal(latestHud.edgeGatesCleared, 4);

  // 5. Render outer-galaxy environment cleanly
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});

test("Completing The Edge of the Galaxy requires all 4 gates, triggers ending sequence, and shows final victory screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(22);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "edge_of_galaxy");

  // Reaching boundary before clearing 4 gates does not finish level
  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 50;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);
  assert.equal(completed.length, 0);

  // Clear all 4 gates sequentially, then breach the Galactic Rim Boundary
  for (const gate of scene.galaxyEdge.energyGates) {
    scene.ship.x = gate.x;
    scene.ship.y = gate.y;
    scene.update(0.05, null);
  }
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.1, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Edge of the Galaxy");
  assert.equal(completed[0].isGalaxyEdgeClear, true);
  assert.equal(scene.galaxyEdge.endingSequence.active, true);

  // Ending sequence expands cleanly over subsequent frames
  const r0 = scene.galaxyEdge.endingSequence.burstRadius;
  scene.update(0.4, null);
  assert.ok(scene.galaxyEdge.endingSequence.burstRadius > r0);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));

  const mockEls = new Map();
  const makeEl = () => ({
    hidden: true,
    disabled: false,
    textContent: "",
    dataset: {},
    setAttribute() {},
    addEventListener() {},
    removeEventListener() {},
  });
  for (const id of [
    "levels-modal",
    "btn-close-levels",
    "levels-list",
    "level-complete-modal",
    "level-complete-title",
    "level-complete-rewards",
    "level-complete-unlock",
    "btn-next-level",
    "btn-replay-level",
    "btn-level-continue",
    "game-over-modal",
    "gameover-title",
    "gameover-reason",
    "gameover-stats",
    "btn-gameover-retry",
    "btn-gameover-menu",
  ]) {
    mockEls.set(id, makeEl());
  }

  const levelUi = new LevelSelectUI({
    doc: { getElementById: (id) => mockEls.get(id) ?? null },
    gameplayScene: scene,
    callbacks: {},
  });
  levelUi.init();
  levelUi.openCompleteModal(completed[0]);

  assert.equal(mockEls.get("level-complete-modal").hidden, false);
  assert.match(
    mockEls.get("level-complete-title").textContent,
    /FINAL GALACTIC VICTORY — The Edge of the Galaxy/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Galactic Rim Boundary Breached/i
  );
  assert.equal(mockEls.get("btn-next-level").hidden, true);

  // Other levels disable GalaxyEdgeSystem cleanly
  scene.startLevel(0);
  assert.equal(scene.galaxyEdge.active, false);
});
