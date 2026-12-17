import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("CometChaseSystem activates on Level 10, accelerates sail in comet wake, and shifts wind direction", () => {
  const scene = new GameplayScene();
  scene.init({ events: new EventBus() });
  scene.startLevel(9);

  assert.equal(scene.cometChase.active, true);
  assert.equal(scene.blackHole.active, false);
  assert.ok(scene.cometChase.iceFragments.length >= 12);
  assert.ok(scene.cometChase.rogueComets.length >= 3);

  // Measure wind boost inside comet slipstream vs far outside it
  const insideWind = scene.cometChase.applyWindCurrent(
    { angle: 0, strength: 1.0, regionName: "Base" },
    scene.cometChase.leadComet.x - 40,
    scene.cometChase.leadComet.y
  );
  const outsideWind = scene.cometChase.applyWindCurrent(
    { angle: 0, strength: 1.0, regionName: "Base" },
    scene.cometChase.leadComet.x - 950,
    scene.cometChase.leadComet.y
  );

  assert.equal(insideWind.inSlipstream, true);
  assert.equal(outsideWind.inSlipstream, false);
  assert.ok(
    insideWind.strength > outsideWind.strength + 0.4,
    "Comet wake slipstream must significantly boost solar wind strength"
  );

  // Verify ship gains speed inside comet wake and wind shifts abruptly during shift window
  scene.ship.x = scene.cometChase.leadComet.x - 30;
  scene.ship.y = scene.cometChase.leadComet.y;
  scene.ship.vx = 0;
  scene.ship.vy = 0;
  scene.ship.setSailAngle(0);
  scene.ship.visualSailAngle = 0;
  for (let i = 0; i < 12; i += 1) {
    scene.update(0.05, null);
  }
  assert.ok(scene.ship.getSpeed() > 6, "Solar sail must accelerate in comet wind");

  // Jump clock into shift window (progress ~0.28 of 85s) and verify crosswind direction change
  scene.cometChase.time = scene.cometChase.timeLimit * 0.28;
  const shiftWind = scene.cometChase.applyWindCurrent(
    { angle: 0, strength: 1.0, regionName: "Base" },
    scene.ship.x,
    scene.ship.y
  );
  assert.equal(shiftWind.windShiftActive, true);
  assert.ok(
    Math.abs(shiftWind.angle - scene.cometChase.leadComet.angle) > 0.5,
    "Sudden course shift must rotate wind current direction"
  );
});

test("Moving ice fragments & rogue comets move and collide cleanly, and chase timer expiration triggers game over", () => {
  const events = new EventBus();
  const collisions = [];
  const gameOvers = [];
  const hudUpdates = [];
  events.on("ship:collision", (p) => collisions.push(p));
  events.on("game:over", (p) => gameOvers.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(9);

  // Ensure moving obstacles advance position over time
  const frag = scene.cometChase.iceFragments[0];
  const xBefore = frag.x;
  const yBefore = frag.y;
  scene.update(0.4, null);
  assert.ok(
    Math.hypot(frag.x - xBefore, frag.y - yBefore) > 0.5,
    "Ice fragments must actively move over time"
  );

  // Collide with moving ice fragment
  scene.ship.x = frag.x + frag.radius * 0.4;
  scene.ship.y = frag.y;
  scene.ship.vx = -24;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.05, null);
  assert.ok(collisions.length >= 1, "Ice fragment impact must emit ship:collision");

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.cometChaseActive, true);
  assert.ok(latestHud.cometTimeRemaining < 85);

  // Render colourful aurora backdrop, comet tail, icy particles, and ice shards
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "closePath"));

  // Expire chase timer before reaching final checkpoint -> triggers game:over
  scene.cometChase.timeRemaining = 0.02;
  scene.update(0.05, null);
  assert.equal(scene.cometChase.cometEscaped, true);
  assert.equal(scene.isGameOver, true);
  assert.equal(gameOvers.length, 1);
  assert.match(gameOvers[0].reason, /Comet Escaped/i);
});

test("Completing The Comet Chase before timer expiry emits completion and renders completion screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(9);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "comet_chase");

  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 30;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Comet Chase");
  assert.equal(completed[0].isCometClear, true);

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
    /COMET CAUGHT — The Comet Chase/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Checkpoint Reached Before Escape/i
  );

  // Non-comet levels keep CometChaseSystem disabled
  scene.startLevel(0);
  assert.equal(scene.cometChase.active, false);
});
