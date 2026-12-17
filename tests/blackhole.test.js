import test from "node:test";
import assert from "node:assert/strict";

import { BlackHoleSystem } from "../src/world/BlackHoleSystem.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("BlackHoleSystem applies gravitational pull, tidal danger zone effects, and warning indicators", () => {
  const bh = new BlackHoleSystem();
  bh.configure({
    name: "Gargantua Singularity",
    x: 240,
    y: -180,
    eventHorizonRadius: 72,
    dangerZoneRadius: 220,
    gravityWellRadius: 780,
  });

  const scene = new GameplayScene();
  scene.init({ events: new EventBus() });
  scene.startLevel(8);

  assert.equal(scene.blackHole.active, true);
  assert.ok(scene.blackHole.orbitObstacles.length >= 8);
  assert.ok(scene.blackHole.dangerPockets.length >= 3);

  // Place ship inside gravity well (caution zone) with zero initial velocity.
  scene.ship.x = -120;
  scene.ship.y = -180;
  scene.ship.vx = 0;
  scene.ship.vy = 0;
  scene.ship.sail.setDeployed(false);

  const stepRes = scene.blackHole.update(0.25, scene.ship);
  assert.equal(stepRes.telemetry.inGravityWell, true);
  assert.ok(stepRes.telemetry.gravityAccel > 0);
  assert.ok(scene.ship.vx > 0, "Black hole pull must accelerate ship toward singularity");
  assert.equal(stepRes.telemetry.warningLevel, "caution");
  assert.match(stepRes.telemetry.warningMessage, /GRAVITY WELL/i);

  // Place ship inside inner Danger Zone and verify hull/sail damage and danger warning.
  const initialHull = scene.ship.hull;
  scene.ship.x = 110;
  scene.ship.y = -180;
  const dangerRes = scene.blackHole.update(0.5, scene.ship);
  assert.equal(dangerRes.telemetry.inDangerZone, true);
  assert.equal(dangerRes.telemetry.warningLevel, "danger");
  assert.match(dangerRes.telemetry.warningMessage, /DANGER ZONE/i);
  assert.ok(scene.ship.hull < initialHull, "Danger zone must exert tidal damage");
});

test("Solar sail angles alter trajectory around the black hole gravity well", () => {
  const runWithSailAngle = (sailAngleDeg) => {
    const scene = new GameplayScene();
    scene.init({ events: new EventBus() });
    scene.startLevel(8);
    scene.setSolarWind(0, 1.35);
    scene.ship.x = -160;
    scene.ship.y = 40;
    scene.ship.vx = 0;
    scene.ship.vy = 0;
    scene.ship.rotation = 0;
    scene.ship.setSailAngle(sailAngleDeg);
    scene.ship.visualSailAngle = sailAngleDeg;

    for (let i = 0; i < 30; i += 1) {
      scene.update(0.05, null);
    }
    return { x: scene.ship.x, y: scene.ship.y, vy: scene.ship.vy };
  };

  const angledPositive = runWithSailAngle(35);
  const angledNegative = runWithSailAngle(-35);

  assert.notEqual(
    Math.sign(angledPositive.vy),
    Math.sign(angledNegative.vy),
    "Opposite sail trim angles must steer the craft along opposite slingshot paths"
  );
  assert.ok(
    Math.abs(angledPositive.y - angledNegative.y) > 30,
    "Solar sail angle must significantly separate orbital paths near the black hole"
  );
});

test("Orbiting accretion obstacles and Event Horizon enforce collisions and HUD alerts", () => {
  const events = new EventBus();
  const collisions = [];
  const hudUpdates = [];
  events.on("ship:collision", (p) => collisions.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(8);

  // Collide with first orbiting accretion obstacle
  const obs = scene.blackHole.orbitObstacles[0];
  scene.ship.x = obs.x + obs.radius * 0.4;
  scene.ship.y = obs.y;
  scene.ship.vx = -20;
  scene.ship.vy = 0;
  scene.update(0.05, null);
  assert.ok(collisions.length >= 1, "Orbiting obstacle collision must emit ship:collision");

  // Enter Event Horizon critical core and verify ejection & crush damage
  const hullBeforeHorizon = scene.ship.hull;
  const bh = scene.blackHole.blackHole;
  scene.ship.x = bh.x + 20;
  scene.ship.y = bh.y;
  scene.ship.collisionCooldown = 0;
  scene.update(0.05, null);
  const distAfter = Math.hypot(scene.ship.x - bh.x, scene.ship.y - bh.y);
  assert.ok(
    distAfter >= bh.eventHorizonRadius + scene.ship.collisionRadius,
    "Ship must be ejected outside the event horizon core"
  );
  assert.ok(scene.ship.hull < hullBeforeHorizon, "Event horizon must inflict crush damage");

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.blackHoleActive, true);
  assert.ok(typeof latestHud.gravityPullPct === "number");

  // Verify rendering passes with lensing, accretion disk, danger zones, and ship overlays
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "ellipse"), "Must render accretion disk");
  assert.ok(ctx.calls.some((c) => c[0] === "arc"), "Must render black hole rings");

  // Ensure other levels disable the black hole cleanly
  scene.startLevel(0);
  assert.equal(scene.blackHole.active, false);
});

test("Completing The Black Hole Approach emits completion event and renders completion screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(8);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "black_hole_approach");

  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 40;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Black Hole Approach");
  assert.equal(completed[0].isBlackHoleClear, true);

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
    /BLACK HOLE ESCAPED — The Black Hole Approach/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Gravity Well Escaped/i
  );
});
