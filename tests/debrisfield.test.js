import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("DebrisFieldSystem configures moving wreckage, optional energy cells, collision sparks, and resource pickups", () => {
  const events = new EventBus();
  const resourceEvents = [];
  const collisionEvents = [];
  const hudUpdates = [];
  events.on("resource:collected", (p) => resourceEvents.push(p));
  events.on("ship:collision", (p) => collisionEvents.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(13);

  assert.equal(scene.debrisField.active, true);
  assert.ok(scene.debrisField.graveyardHulks.length >= 4);
  assert.ok(scene.debrisField.wreckageObstacles.length >= 16);
  assert.equal(scene.debrisField.energyCells.length, 6);

  // Verify moving wreckage drifts over time
  const wreck = scene.debrisField.wreckageObstacles[0];
  const wxBefore = wreck.x;
  const wyBefore = wreck.y;
  scene.update(0.35, null);
  assert.ok(
    Math.hypot(wreck.x - wxBefore, wreck.y - wyBefore) > 0.5,
    "Graveyard wreckage must move continuously"
  );

  // Collect optional Energy Cell along the route -> restores energy, credits, and spawns sparks
  const cell = scene.debrisField.energyCells[0];
  scene.ship.energy = 40;
  const creditsBefore = scene.ship.sail.credits;
  scene.ship.x = cell.x;
  scene.ship.y = cell.y;
  scene.update(0.05, null);

  assert.equal(cell.collected, true);
  assert.equal(scene.debrisField.cellsCollected, 1);
  assert.ok(scene.ship.energy > 55);
  assert.ok(scene.ship.sail.credits >= creditsBefore + 30);
  assert.ok(resourceEvents.length >= 1);

  // Collide with moving wreckage -> spawns sparks, damages ship, and emits ship:collision
  const hullBeforeHit = scene.ship.hull;
  scene.ship.x = wreck.x + wreck.radius * 0.35;
  scene.ship.y = wreck.y;
  scene.ship.vx = -22;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.06, null);

  assert.ok(collisionEvents.length >= 1);
  assert.ok(scene.ship.hull < hullBeforeHit);
  assert.ok(scene.debrisField.collisionSparks.length > 0);

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.debrisFieldActive, true);
  assert.equal(latestHud.debrisCellsCollected, 1);

  // Render derelict hulks, satellites, energy cells, and impact sparks cleanly
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "closePath"));
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});

test("Solar wind enables crisp direction changes in Kessler Graveyard", () => {
  const runAngle = (deg) => {
    const scene = new GameplayScene();
    scene.init({ events: new EventBus() });
    scene.startLevel(13);
    scene.ship.x = 120;
    scene.ship.y = -40;
    scene.ship.vx = 0;
    scene.ship.vy = 0;
    scene.ship.rotation = 0;
    scene.ship.setSailAngle(deg);
    scene.ship.visualSailAngle = deg;
    for (let i = 0; i < 20; i += 1) {
      scene.update(0.05, null);
    }
    return { x: scene.ship.x, y: scene.ship.y };
  };

  const left = runAngle(-35);
  const right = runAngle(35);
  assert.ok(
    Math.hypot(left.x - right.x, left.y - right.y) > 25,
    "Solar sail must turn rapidly across graveyard wind gusts"
  );
});

test("Completing The Space Debris Field emits completion event and renders completion screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(13);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "space_debris_field");

  // Collect 2 optional cells before finishing
  scene.debrisField.energyCells[0].collected = true;
  scene.debrisField.energyCells[1].collected = true;
  scene.debrisField.cellsCollected = 2;

  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 40;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Space Debris Field");
  assert.equal(completed[0].isDebrisFieldClear, true);
  assert.equal(completed[0].debrisCellsCollected, 2);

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
    /GRAVEYARD CLEARED — The Space Debris Field/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /2\/6 Energy Cells/i
  );

  // Other levels disable DebrisFieldSystem cleanly
  scene.startLevel(0);
  assert.equal(scene.debrisField.active, false);
});
