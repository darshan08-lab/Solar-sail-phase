import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("PlanetarySlingshotSystem escalates planetary gravity, boosts tangential slingshots, and clears orbital checkpoints", () => {
  const events = new EventBus();
  const checkpointEvents = [];
  const collisionEvents = [];
  const hudUpdates = [];
  events.on("mission:checkpoint_passed", (p) => checkpointEvents.push(p));
  events.on("ship:collision", (p) => collisionEvents.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(20);

  assert.equal(scene.planetarySlingshot.active, true);
  assert.equal(scene.planetarySlingshot.planets.length, 3);
  assert.equal(scene.planetarySlingshot.moons.length, 5);
  assert.equal(scene.planetarySlingshot.orbitalCheckpoints.length, 3);

  // Verify increasing gravitational field difficulty across planets 1 -> 2 -> 3
  const [p1, p2, p3] = scene.planetarySlingshot.planets;
  assert.ok(p1.maxGravityAccel < p2.maxGravityAccel);
  assert.ok(p2.maxGravityAccel < p3.maxGravityAccel);

  // Place ship moving tangentially past Vega Minor -> activates slingshot boost & gravity pull
  scene.ship.x = p1.x;
  scene.ship.y = p1.y - 160;
  scene.ship.vx = 32;
  scene.ship.vy = 0;
  scene.ship.sail.setDeployed(false);
  const speedBefore = scene.ship.getSpeed();
  const stepRes = scene.planetarySlingshot.update(0.25, scene.ship);

  assert.equal(stepRes.telemetry.activePlanetName, "Vega Minor");
  assert.equal(stepRes.telemetry.slingshotBoostActive, true);
  assert.ok(stepRes.telemetry.gravityPullPct > 0);
  assert.ok(scene.ship.getSpeed() > speedBefore, "Tangential pass must gain slingshot speed");

  // Clear first sequential Orbital Checkpoint
  const cp0 = scene.planetarySlingshot.orbitalCheckpoints[0];
  scene.ship.x = cp0.x;
  scene.ship.y = cp0.y;
  scene.update(0.05, null);
  assert.equal(cp0.cleared, true);
  assert.equal(scene.planetarySlingshot.nextCheckpointIndex, 1);
  assert.ok(checkpointEvents.length >= 1);

  // Collide with orbiting moon -> emits ship:collision
  const moon = scene.planetarySlingshot.moons[0];
  scene.ship.x = moon.x + moon.radius * 0.35;
  scene.ship.y = moon.y;
  scene.ship.vx = -20;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.05, null);
  assert.ok(collisionEvents.length >= 1);

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.slingshotActive, true);
  assert.equal(latestHud.slingshotArcsCleared, 1);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "lineTo"));
});

test("Planetary Slingshot requires clearing all 3 orbital checkpoints and renders completion screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(20);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "planetary_slingshot");

  // Reach Deep Relay Omega with distance met but only 2/3 orbital arcs -> blocked
  scene.planetarySlingshot.orbitalCheckpoints[0].cleared = true;
  scene.planetarySlingshot.orbitalCheckpoints[1].cleared = true;
  scene.planetarySlingshot.nextCheckpointIndex = 2;
  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 50;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);
  assert.equal(completed.length, 0);

  // Clear 3rd orbital checkpoint and enter Deep Relay Omega
  scene.planetarySlingshot.orbitalCheckpoints[2].cleared = true;
  scene.planetarySlingshot.nextCheckpointIndex = 3;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Planetary Slingshot");
  assert.equal(completed[0].isSlingshotClear, true);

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
    /SLINGSHOT ROUTE MASTERED — The Planetary Slingshot/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /All 3 Orbital Slingshot Arcs Cleared/i
  );

  // Other levels keep PlanetarySlingshotSystem disabled cleanly
  scene.startLevel(0);
  assert.equal(scene.planetarySlingshot.active, false);
});
