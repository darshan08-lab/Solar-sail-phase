import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("SolarEclipseSystem cycles dynamic sunlight, eclipse phases, and solar wind strength", () => {
  const scene = new GameplayScene();
  scene.init({ events: new EventBus() });
  scene.startLevel(16);

  assert.equal(scene.solarEclipse.active, true);
  assert.ok(scene.solarEclipse.darkObstacles.length >= 10);

  // Daylight phase (t = 2s): full sunlight and strong wind
  scene.solarEclipse.time = 2;
  const day = scene.solarEclipse.getPhaseState();
  const dayWind = scene.solarEclipse.applyEclipseWind({ angle: 0, strength: 1, regionName: "Base" });
  assert.equal(day.phase, "daylight");
  assert.equal(day.sunlightFactor, 1);
  assert.ok(dayWind.strength > 1.2);

  // Penumbra dimming (t = 9s)
  scene.solarEclipse.time = 9;
  const pen = scene.solarEclipse.getPhaseState();
  assert.equal(pen.phase, "penumbra");
  assert.ok(pen.sunlightFactor < 1 && pen.sunlightFactor > 0.1);

  // Totality dark phase (t = 14s): minimal sunlight, weak wind, coasts on momentum
  scene.solarEclipse.time = 14;
  const tot = scene.solarEclipse.getPhaseState();
  const totWind = scene.solarEclipse.applyEclipseWind({ angle: 0, strength: 1, regionName: "Base" });
  assert.equal(tot.phase, "totality");
  assert.ok(tot.sunlightFactor <= 0.1);
  assert.ok(totWind.strength < 0.35, "Solar wind must weaken sharply during totality");

  // Sunlight returning (t = 22s): wind rebounds with shifted angle so re-trimming sail accelerates craft
  scene.solarEclipse.time = 22;
  const ret = scene.solarEclipse.getPhaseState();
  const retWind = scene.solarEclipse.applyEclipseWind({ angle: 0, strength: 1, regionName: "Base" });
  assert.equal(ret.phase, "returning");
  assert.ok(ret.sunlightFactor > 0.5);
  assert.ok(retWind.strength > 1.0);
});

test("Eclipse dark-phase obstacles, dynamic lighting render, HUD telemetry, and lockout work cleanly", () => {
  const events = new EventBus();
  const collisions = [];
  const hudUpdates = [];
  const gameOvers = [];
  events.on("ship:collision", (p) => collisions.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));
  events.on("game:over", (p) => gameOvers.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(16);

  // Enter Totality phase -> energy drains lightly & ship preserves momentum across shadow
  scene.solarEclipse.time = 14;
  scene.ship.vx = 28;
  scene.ship.vy = -12;
  const speedBefore = scene.ship.getSpeed();
  scene.update(0.1, null);
  assert.ok(scene.ship.getSpeed() > speedBefore * 0.9, "Ship must coast smoothly on momentum during eclipse");

  // Collide with shadowed dark-phase obstacle
  const obs = scene.solarEclipse.darkObstacles[0];
  scene.ship.x = obs.x + obs.radius * 0.35;
  scene.ship.y = obs.y;
  scene.ship.vx = -20;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.06, null);
  assert.ok(collisions.length >= 1, "Shadowed obstacle impact must emit ship:collision");

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.eclipseActive, true);
  assert.equal(latestHud.eclipsePhase, "Total Eclipse (Dark)");

  // Render totality darkness overlay + star corona + occulting planet + sensor beam cone
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "fillRect"), "Totality must draw ambient darkness overlay");
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));

  // Eclipse lockout deadline expiration triggers game:over
  scene.solarEclipse.timeRemaining = 0.02;
  scene.update(0.05, null);
  assert.equal(scene.solarEclipse.eclipseExpired, true);
  assert.equal(scene.isGameOver, true);
  assert.equal(gameOvers.length, 1);
  assert.match(gameOvers[0].reason, /Eclipse/i);
});

test("Completing The Solar Eclipse before lockout emits completion event and renders completion screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(16);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "solar_eclipse");

  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 40;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Solar Eclipse");
  assert.equal(completed[0].isEclipseClear, true);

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
    /ECLIPSE CONQUERED — The Solar Eclipse/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Eclipse Cycle Survived/i
  );

  // Other levels disable SolarEclipseSystem cleanly
  scene.startLevel(0);
  assert.equal(scene.solarEclipse.active, false);
});
