import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("PulsarEscapeSystem rotates periodic beams, shields Safe Zones, escalates danger, and enforces overload", () => {
  const events = new EventBus();
  const hudUpdates = [];
  const gameOvers = [];
  events.on("hud:update", (p) => hudUpdates.push(p));
  events.on("game:over", (p) => gameOvers.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(21);

  assert.equal(scene.pulsarEscape.active, true);
  assert.equal(scene.pulsarEscape.safeZones.length, 4);

  // Verify pulsar rotation pattern advances beamAngle & toggles beamActive/cooling windows
  scene.pulsarEscape.time = 1.0; // Inside active sweep window (0..3.8s)
  const beamAngleBefore = scene.pulsarEscape.pulsar.beamAngle;
  const beamCycle = scene.pulsarEscape.getBeamCycleState();
  assert.equal(beamCycle.beamActive, true);

  // Place ship ahead in the sweeping pulsar beam path outside any safe zone -> takes damage & danger alert
  const jetDist = 320;
  scene.ship.x =
    scene.pulsarEscape.pulsar.x + Math.cos(beamAngleBefore + 0.18) * jetDist;
  scene.ship.y =
    scene.pulsarEscape.pulsar.y + Math.sin(beamAngleBefore + 0.18) * jetDist;
  scene.ship.vx = 0;
  scene.ship.vy = 0;
  const hullBefore = scene.ship.hull;
  const energyBefore = scene.ship.energy;
  scene.update(0.3, null);

  assert.notEqual(scene.pulsarEscape.pulsar.beamAngle, beamAngleBefore);
  assert.equal(scene.pulsarEscape.lastTelemetry.inBeam, true);
  assert.ok(scene.ship.hull < hullBefore);
  assert.ok(scene.ship.energy < energyBefore);

  // Inside Safe Zone -> shielded even when beam points directly through it, and hull stabilizes
  const sz = scene.pulsarEscape.safeZones[0];
  scene.ship.x = sz.x;
  scene.ship.y = sz.y;
  scene.pulsarEscape.pulsar.beamAngle = Math.atan2(
    sz.y - scene.pulsarEscape.pulsar.y,
    sz.x - scene.pulsarEscape.pulsar.x
  );
  const hullInSafe = scene.ship.hull;
  scene.update(0.25, null);
  assert.equal(scene.pulsarEscape.lastTelemetry.inSafeZone, true);
  assert.equal(scene.pulsarEscape.lastTelemetry.inBeam, false);
  assert.ok(scene.ship.hull >= hullInSafe);

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.pulsarActive, true);
  assert.equal(latestHud.pulsarInSafeZone, true);

  // Render pulsar neutron core, rotating beam cones, and safe zone shields
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "closePath"));

  // Danger overload expiration emits game:over cleanly
  scene.pulsarEscape.timeRemaining = 0.02;
  scene.update(0.05, null);
  assert.equal(scene.pulsarEscape.dangerOverloaded, true);
  assert.equal(scene.isGameOver, true);
  assert.equal(gameOvers.length, 1);
  assert.match(gameOvers[0].reason, /Pulsar Energy Danger Overloaded/i);
});

test("Completing The Pulsar Escape before overload emits completion event and renders completion screen", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(21);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "pulsar_escape");

  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 40;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Pulsar Escape");
  assert.equal(completed[0].isPulsarClear, true);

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
    /PULSAR ESCAPED — The Pulsar Escape/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Pulsar Beam Pattern Evaded Before Overload/i
  );

  // Other levels disable PulsarEscapeSystem cleanly
  scene.startLevel(0);
  assert.equal(scene.pulsarEscape.active, false);
});
