import test from "node:test";
import assert from "node:assert/strict";

import { LEVEL_DEFINITIONS } from "../src/levels/LevelSystem.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { StorageManager } from "../src/engine/StorageManager.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("Phase 22 NebulaMazeSystem gates, ionized walls, spore collisions, and completion modal work cleanly", () => {
  const events = new EventBus();
  const completed = [];
  const hudUpdates = [];
  events.on("level:completed", (p) => completed.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(14);

  assert.equal(scene.nebulaMaze.active, true);
  assert.equal(scene.nebulaMaze.checkpoints.length, 3);
  assert.ok(scene.nebulaMaze.hazardClouds.length >= 6);
  assert.ok(scene.nebulaMaze.sporeRocks.length >= 8);

  // Reaching exit before clearing all 3 Plasma Gates must NOT complete
  const lvl = scene.levels.getCurrentLevel();
  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 50;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);
  assert.equal(completed.length, 0);

  // Clear all 3 sequential Plasma Gates
  for (const cp of scene.nebulaMaze.checkpoints) {
    scene.ship.x = cp.x;
    scene.ship.y = cp.y;
    scene.update(0.05, null);
  }
  assert.equal(scene.nebulaMaze.nextCheckpointIndex, 3);

  // Test ionized cloud damage + hazard state
  const cloud = scene.nebulaMaze.hazardClouds[0];
  const hullBefore = scene.ship.hull;
  scene.ship.x = cloud.x + 15;
  scene.ship.y = cloud.y;
  scene.update(0.4, null);
  assert.equal(scene.nebulaMaze.lastTelemetry.inIonCloud, true);
  assert.ok(scene.ship.hull < hullBefore);

  // Render labyrinth visuals cleanly
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));

  // Reach Labyrinth Exit Relay after clearing all 3 gates -> completes
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);
  assert.equal(completed.length, 1);
  assert.equal(completed[0].isNebulaClear, true);
});

test("Phase 23 DeepSpaceFinaleSystem void shadows, pulsar surges, rifts, relays, and completion work cleanly", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (p) => completed.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(15);

  assert.equal(scene.deepSpaceFinale.active, true);
  assert.equal(scene.deepSpaceFinale.relayCheckpoints.length, 2);
  assert.ok(scene.deepSpaceFinale.voidShadows.length >= 2);
  assert.ok(scene.deepSpaceFinale.riftHazards.length >= 3);
  assert.ok(scene.deepSpaceFinale.hyperMeteors.length >= 10);

  // Void Shadow lowers wind strength; Pulsar Surge boosts it
  const shadow = scene.deepSpaceFinale.voidShadows[0];
  const weakWind = scene.deepSpaceFinale.applyFrontierWind(
    { angle: 0, strength: 1, regionName: "Base" },
    shadow.x,
    shadow.y
  );
  assert.equal(weakWind.inVoidShadow, true);
  assert.ok(weakWind.strength < 0.6);

  scene.deepSpaceFinale.time = 6.2;
  const surgeWind = scene.deepSpaceFinale.applyFrontierWind(
    { angle: 0, strength: 1, regionName: "Base" },
    0,
    0
  );
  assert.equal(surgeWind.pulsarActive, true);
  assert.ok(surgeWind.strength > 1.7);

  // Rift hazard damages hull & pulls ship
  const rift = scene.deepSpaceFinale.riftHazards[0];
  const hullBefore = scene.ship.hull;
  scene.ship.x = rift.x + 15;
  scene.ship.y = rift.y;
  scene.update(0.35, null);
  assert.equal(scene.deepSpaceFinale.lastTelemetry.inRiftHazard, true);
  assert.ok(scene.ship.hull < hullBefore);

  // Clear both Frontier Relays and reach Sanctuary Citadel Gate
  const lvl = scene.levels.getCurrentLevel();
  for (const relay of scene.deepSpaceFinale.relayCheckpoints) {
    scene.ship.x = relay.x;
    scene.ship.y = relay.y;
    scene.update(0.05, null);
  }
  assert.equal(scene.deepSpaceFinale.nextRelayIndex, 2);

  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 60;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Deep Space Finale");
  assert.equal(completed[0].isFinaleClear, true);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});

test("All 8 new expansion levels (Phases 16-23) support sail controls, physics, progression, and persistence", () => {
  const storeMap = new Map();
  const storage = new StorageManager({
    getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => storeMap.set(k, String(v)),
    removeItem: (k) => storeMap.delete(k),
  });

  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (p) => completed.push(p));

  const scene = new GameplayScene();
  scene.init({ events });

  for (let idx = 8; idx <= 15; idx += 1) {
    const def = LEVEL_DEFINITIONS[idx];
    scene.startLevel(idx);
    assert.equal(scene.levels.currentLevelIndex, idx);

    // Test touch & sail angle physics response in every new level
    scene.ship.vx = 0;
    scene.ship.vy = 0;
    scene.ship.setSailAngle(25);
    scene.ship.visualSailAngle = 25;
    scene.setTouchSteer(1);
    scene.update(0.15, null);
    scene.setTouchSteer(0);
    assert.ok(
      scene.ship.getSpeed() > 0.5,
      `${def.name} must respond to solar wind & sail physics`
    );

    // Clear level-specific prerequisites when present
    if (idx === 12) {
      scene.twinStar.visitedDomains.add("solis_azure");
      scene.twinStar.visitedDomains.add("ignis_crimson");
    } else if (idx === 14) {
      scene.nebulaMaze.nextCheckpointIndex = 3;
    } else if (idx === 15) {
      scene.deepSpaceFinale.nextRelayIndex = 2;
    }

    const creditsBefore = scene.ship.sail.credits;
    scene.levels.levelDistanceKm = (def.completion.minDistanceKm ?? 0) + 50;
    scene.ship.x = def.completion.targetPoint.x;
    scene.ship.y = def.completion.targetPoint.y;
    scene.update(0.05, null);

    assert.equal(scene.levels.completedLevelIds.has(def.id), true);
    assert.ok(
      scene.ship.sail.credits > creditsBefore,
      `${def.name} must award progression credits`
    );
  }

  assert.equal(completed.length, 8);

  // Persist campaign state across all 8 completed expansion levels
  storage.saveCampaign(scene.levels.toCampaignSnapshot());
  const restoredCampaign = storage.loadCampaign();
  assert.equal(restoredCampaign.completedLevelIds.length, 8);

  // Verify LevelSelectUI completion screen renders Finale badge cleanly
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
  levelUi.openCompleteModal(completed[7]);
  assert.match(
    mockEls.get("level-complete-title").textContent,
    /DEEP SPACE CONQUERED — The Deep Space Finale/i
  );
  assert.equal(mockEls.get("btn-next-level").hidden, true);
});
