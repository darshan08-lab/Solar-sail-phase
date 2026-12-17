import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("GalacticGatewaySystem rotates energy gates, powers cosmic jetstreams, and resolves obstacles & fields", () => {
  const events = new EventBus();
  const gatePassEvents = [];
  const collisionEvents = [];
  const hudUpdates = [];
  events.on("mission:checkpoint_passed", (p) => gatePassEvents.push(p));
  events.on("ship:collision", (p) => collisionEvents.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(17);

  assert.equal(scene.galacticGateway.active, true);
  assert.equal(scene.galacticGateway.energyGates.length, 4);
  assert.equal(scene.galacticGateway.rotatingObstacles.length, 8);
  assert.equal(scene.galacticGateway.unstableFields.length, 4);

  const wind = scene.galacticGateway.applyGatewayWind(
    { angle: 0, strength: 1, regionName: "Base" },
    scene.ship.x,
    scene.ship.y
  );
  assert.ok(wind.strength >= 1.5, "Galactic Gateway must produce high-speed wind currents");

  // Clear first sequential energy gate
  const firstGate = scene.galacticGateway.energyGates[0];
  const angleBefore = firstGate.ringAngle;
  scene.ship.x = firstGate.x;
  scene.ship.y = firstGate.y;
  scene.update(0.05, null);
  assert.notEqual(firstGate.ringAngle, angleBefore);
  assert.equal(firstGate.cleared, true);
  assert.equal(scene.galacticGateway.nextGateIndex, 1);
  assert.ok(gatePassEvents.length >= 1);

  // Enter unstable energy field -> drains energy & damages hull/sail
  const field = scene.galacticGateway.unstableFields[1];
  scene.ship.x = field.x;
  scene.ship.y = field.y;
  scene.ship.vx = 0;
  scene.ship.vy = 0;
  const hullBefore = scene.ship.hull;
  const energyBefore = scene.ship.energy;
  scene.update(0.35, null);
  assert.equal(scene.galacticGateway.lastTelemetry.inUnstableField, true);
  assert.ok(scene.ship.hull < hullBefore);
  assert.ok(scene.ship.energy < energyBefore);

  // Collide with rotating obstacle -> emits ship:collision
  const spinner = scene.galacticGateway.rotatingObstacles[0];
  scene.ship.x = spinner.x + spinner.radius * 0.3;
  scene.ship.y = spinner.y;
  scene.ship.vx = -20;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.05, null);
  assert.ok(collisionEvents.length >= 1);

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.gatewayActive, true);
  assert.equal(latestHud.gatewayGatesCleared, 1);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "closePath"));
});

test("Galactic Gateway requires clearing all 4 gates and renders special victory modal", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(17);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "galactic_gateway");

  // Reaching portal before clearing all 4 gates does NOT complete the level
  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 50;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);
  assert.equal(completed.length, 0);

  // Clear all 4 energy gates and re-enter Final Galactic Gateway
  for (const gate of scene.galacticGateway.energyGates) {
    gate.cleared = true;
  }
  scene.galacticGateway.nextGateIndex = 4;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Galactic Gateway");
  assert.equal(completed[0].isGalacticGatewayClear, true);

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
    /GALACTIC VICTORY — The Galactic Gateway/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Final Galactic Gateway Entered/i
  );

  // Other levels disable GalacticGatewaySystem cleanly
  scene.startLevel(0);
  assert.equal(scene.galacticGateway.active, false);
});
