import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("RingPlanetSystem configures concentric rings, safe gaps, danger ring impacts, and escalating inner difficulty", () => {
  const scene = new GameplayScene();
  scene.init({ events: new EventBus() });
  scene.startLevel(11);

  assert.equal(scene.ringPlanet.active, true);
  assert.equal(scene.ringPlanet.ringBands.length, 3);
  assert.ok(scene.ringPlanet.ringObstacles.length >= 8);
  assert.ok(scene.ringPlanet.debrisChunks.length >= 6);

  // Inner ring has tighter gap & faster spin than outer ring (increasing difficulty)
  const [innerRing, , outerRing] = scene.ringPlanet.ringBands;
  assert.ok(innerRing.gapHalfSpan < outerRing.gapHalfSpan);
  assert.ok(Math.abs(innerRing.spinSpeed) > Math.abs(outerRing.spinSpeed));

  // Stronger orbital wind inside inner ring route vs outer bypass
  const innerWind = scene.ringPlanet.applyRingWind(
    { angle: 0, strength: 1.0, regionName: "Base" },
    scene.ringPlanet.planet.x + 190,
    scene.ringPlanet.planet.y
  );
  const outerWind = scene.ringPlanet.applyRingWind(
    { angle: 0, strength: 1.0, regionName: "Base" },
    scene.ringPlanet.planet.x + 560,
    scene.ringPlanet.planet.y
  );
  assert.ok(innerWind.strength > outerWind.strength);

  // Place ship cleanly inside outer ring's safe gap -> clears ring without damage
  const safeGapAngle = outerRing.rotationOffset + outerRing.gapAngles[0];
  scene.ship.x = scene.ringPlanet.planet.x + Math.cos(safeGapAngle) * outerRing.radius;
  scene.ship.y = scene.ringPlanet.planet.y + Math.sin(safeGapAngle) * outerRing.radius;
  const hullBeforeGap = scene.ship.hull;
  const gapRes = scene.ringPlanet.update(0.05, scene.ship);
  assert.equal(gapRes.telemetry.nearGap, true);
  assert.equal(gapRes.telemetry.inDangerRing, false);
  assert.equal(gapRes.collided, false);
  assert.equal(scene.ship.hull, hullBeforeGap);
  assert.ok(gapRes.telemetry.ringsCleared >= 1);

  // Place ship onto solid dangerous ring wall (midway between two gap openings) -> triggers damage & bounce
  const wallAngle = outerRing.rotationOffset + outerRing.gapAngles[0] + Math.PI * 0.5;
  scene.ship.x = scene.ringPlanet.planet.x + Math.cos(wallAngle) * outerRing.radius;
  scene.ship.y = scene.ringPlanet.planet.y + Math.sin(wallAngle) * outerRing.radius;
  scene.ship.invulnerableTimer = 0;
  const wallRes = scene.ringPlanet.update(0.05, scene.ship);
  assert.equal(wallRes.telemetry.inDangerRing, true);
  assert.equal(wallRes.collided, true);
  assert.ok(scene.ship.hull < hullBeforeGap);
});

test("Moving ring boulders, rotating orbital debris, routes, and rendering work cleanly", () => {
  const events = new EventBus();
  const collisions = [];
  const hudUpdates = [];
  events.on("ship:collision", (p) => collisions.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(11);

  // Verify moving orbital boulder collides cleanly
  const obs = scene.ringPlanet.ringObstacles[0];
  const obsAngleBefore = obs.orbitAngle;
  scene.ship.x = obs.x + obs.radius * 0.35;
  scene.ship.y = obs.y;
  scene.ship.vx = -18;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.1, null);
  assert.notEqual(obs.orbitAngle, obsAngleBefore);
  assert.ok(collisions.length >= 1);

  // Check distinct navigation route labels based on distance from ringed planet
  scene.ship.x = scene.ringPlanet.planet.x + 220;
  scene.ship.y = scene.ringPlanet.planet.y;
  scene.ringPlanet.update(0.02, scene.ship);
  assert.match(scene.ringPlanet.lastTelemetry.selectedRoute, /Inner Ring Route/i);

  scene.ship.x = scene.ringPlanet.planet.x + 560;
  scene.ship.y = scene.ringPlanet.planet.y;
  scene.ringPlanet.update(0.02, scene.ship);
  assert.match(scene.ringPlanet.lastTelemetry.selectedRoute, /Outer Bypass Lane/i);

  // Verify HUD telemetry fields
  scene.update(0.06, null);
  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.ringPlanetActive, true);
  assert.ok(typeof latestHud.ringsCleared === "number");

  // Verify ring bands, ice particles, orbital boulders, and debris chunks render cleanly
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "closePath"));
});

test("Completing The Ring Planet Run emits completion event and renders completion screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(11);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "ring_planet_run");

  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 40;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Ring Planet Run");
  assert.equal(completed[0].isRingPlanetClear, true);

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
    /RING RUN COMPLETE — The Ring Planet Run/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Planetary Rings Exited Safely/i
  );

  // Non-ring levels disable RingPlanetSystem cleanly
  scene.startLevel(0);
  assert.equal(scene.ringPlanet.active, false);
});
