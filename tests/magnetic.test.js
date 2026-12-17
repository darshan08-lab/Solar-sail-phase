import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("MagneticStormSystem applies unstable magnetic field torque, EMP heading shifts, and storm wind reversals", () => {
  const scene = new GameplayScene();
  scene.init({ events: new EventBus() });
  scene.startLevel(10);

  assert.equal(scene.magneticStorm.active, true);
  assert.equal(scene.blackHole.active, false);
  assert.equal(scene.cometChase.active, false);
  assert.ok(scene.magneticStorm.magneticFields.length >= 4);
  assert.ok(scene.magneticStorm.energyZones.length >= 3);
  assert.ok(scene.magneticStorm.debrisObstacles.length >= 10);

  // Place ship inside first dipole magnetic field and verify heading & velocity deflection
  const field = scene.magneticStorm.magneticFields[0];
  scene.ship.x = field.x + 25;
  scene.ship.y = field.y;
  const initialRotation = scene.ship.rotation;
  scene.ship.vx = 0;
  scene.ship.vy = 0;

  const stepRes = scene.magneticStorm.update(0.25, scene.ship);
  assert.equal(stepRes.telemetry.inMagneticField, true);
  assert.equal(stepRes.telemetry.warningLevel, "caution");
  assert.match(stepRes.telemetry.warningMessage, /UNSTABLE MAGNETIC FIELD/i);
  assert.notEqual(scene.ship.rotation, initialRotation);
  assert.ok(Math.hypot(scene.ship.vx, scene.ship.vy) > 0);

  // Verify EMP pulse window flips storm wind and triggers EMP shift alert
  scene.magneticStorm.time = 5.4;
  const windDrift = scene.magneticStorm.applyStormWind(
    { angle: 0, strength: 1.0, regionName: "Base" },
    0,
    0
  );
  assert.equal(windDrift.stormCondition, "EM POLARITY REVERSAL");
  const empStep = scene.magneticStorm.update(0.1, scene.ship);
  assert.equal(empStep.telemetry.headingShiftActive, true);
  assert.equal(empStep.telemetry.warningLevel, "emp_surge");
});

test("Magnetic energy zones, charged space debris collisions, rendering, and sail adjustment work cleanly", () => {
  const events = new EventBus();
  const collisions = [];
  const hudUpdates = [];
  events.on("ship:collision", (p) => collisions.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(10);

  // 1. Inside Magnetic Energy Zone -> energy drain, hull/sail burn, hazard state
  const zone = scene.magneticStorm.energyZones[1];
  scene.ship.x = zone.x + 15;
  scene.ship.y = zone.y;
  const startEnergy = scene.ship.energy;
  const startHull = scene.ship.hull;
  scene.update(0.4, null);
  assert.equal(scene.magneticStorm.lastTelemetry.inEnergyZone, true);
  assert.equal(scene.ship.isInHazard, true);
  assert.ok(scene.ship.energy < startEnergy);
  assert.ok(scene.ship.hull < startHull);

  // 2. Charged space debris collision triggers ship:collision
  const debris = scene.magneticStorm.debrisObstacles[0];
  scene.ship.x = debris.x + debris.radius * 0.3;
  scene.ship.y = debris.y;
  scene.ship.vx = -22;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.05, null);
  assert.ok(collisions.length >= 1, "Debris impact must emit ship:collision");

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.magneticStormActive, true);
  assert.ok(typeof latestHud.magneticFieldIntensityPct === "number");

  // 3. Magnetic visual rendering emits field rings, lightning bolts, and debris polygons
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "lineTo"));
});

test("Completing The Magnetic Storm emits completion payload and renders completion screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(10);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "magnetic_storm");

  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 40;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Magnetic Storm");
  assert.equal(completed[0].isMagneticClear, true);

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
    /STORM CLEARED — The Magnetic Storm/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Electromagnetic Zone Cleared/i
  );

  // Non-magnetic levels keep MagneticStormSystem disabled
  scene.startLevel(0);
  assert.equal(scene.magneticStorm.active, false);
});
