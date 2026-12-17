import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("CrystalNebulaSystem produces reflected solar winds, rotating crystal collisions, and collectible rewards", () => {
  const events = new EventBus();
  const resourceEvents = [];
  const collisionEvents = [];
  const hudUpdates = [];
  events.on("resource:collected", (p) => resourceEvents.push(p));
  events.on("ship:collision", (p) => collisionEvents.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(19);

  assert.equal(scene.crystalNebula.active, true);
  assert.equal(scene.crystalNebula.rareCrystals.length, 5);
  assert.ok(scene.crystalNebula.crystalFormations.length >= 5);
  assert.ok(scene.crystalNebula.rotatingCrystals.length >= 6);

  // Verify reflected solar wind shifts direction & strengthens near a giant crystal monolith
  const form = scene.crystalNebula.crystalFormations[1];
  const reflected = scene.crystalNebula.applyCrystalWind(
    { angle: 0, strength: 1, regionName: "Base" },
    form.x + 80,
    form.y
  );
  assert.equal(reflected.inReflectedStream, true);
  assert.equal(reflected.angle, form.reflectAngle);
  assert.ok(reflected.strength > 1.35);

  // Collect Rare Energy Crystal -> restores energy, credits, spawns shimmer bursts, emits resource:collected
  const gem = scene.crystalNebula.rareCrystals[0];
  scene.ship.energy = 45;
  const creditsBefore = scene.ship.sail.credits;
  scene.ship.x = gem.x;
  scene.ship.y = gem.y;
  scene.update(0.05, null);

  assert.equal(gem.collected, true);
  assert.equal(scene.crystalNebula.crystalsCollected, 1);
  assert.ok(scene.ship.energy > 55);
  assert.ok(scene.ship.sail.credits >= creditsBefore + 35);
  assert.ok(scene.crystalNebula.shimmerBursts.length > 0);
  assert.ok(resourceEvents.length >= 1);

  // Verify rotating crystal obstacle spins and triggers ship:collision
  const shard = scene.crystalNebula.rotatingCrystals[0];
  const rotBefore = shard.rotation;
  scene.ship.x = shard.x + shard.radius * 0.3;
  scene.ship.y = shard.y;
  scene.ship.vx = -22;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.06, null);
  assert.notEqual(shard.rotation, rotBefore);
  assert.ok(collisionEvents.length >= 1);

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.crystalNebulaActive, true);
  assert.equal(latestHud.crystalCrystalsCollected, 1);

  // Render colourful nebula, prism reflections, rare gems, and rotating blades cleanly
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "closePath"));
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});

test("Crystal Nebula requires collecting all 5 rare energy crystals before sanctuary completion and renders modal", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(19);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "crystal_nebula");

  // Reaching sanctuary with distance met, but only 4/5 crystals -> does not complete
  for (let i = 0; i < 4; i += 1) {
    scene.crystalNebula.rareCrystals[i].collected = true;
  }
  scene.crystalNebula.crystalsCollected = 4;
  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 40;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);
  assert.equal(completed.length, 0);

  // Collect 5th rare crystal and arrive at Crystal Prism Sanctuary -> completes cleanly
  scene.crystalNebula.rareCrystals[4].collected = true;
  scene.crystalNebula.crystalsCollected = 5;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Crystal Nebula");
  assert.equal(completed[0].isCrystalNebulaClear, true);
  assert.equal(completed[0].crystalCrystalsCollected, 5);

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
    /CRYSTAL NEBULA MASTERED — The Crystal Nebula/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /5\/5 Rare Energy Crystals/i
  );

  // Other levels disable CrystalNebulaSystem cleanly
  scene.startLevel(0);
  assert.equal(scene.crystalNebula.active, false);
});
