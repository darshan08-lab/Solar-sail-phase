import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("TwinStarSystem creates two competing wind directions and coronal energy zone warnings", () => {
  const scene = new GameplayScene();
  scene.init({ events: new EventBus() });
  scene.startLevel(12);

  assert.equal(scene.twinStar.active, true);
  assert.equal(scene.twinStar.stars.length, 2);
  assert.ok(scene.twinStar.flareNodes.length >= 4);

  const [starA, starB] = scene.twinStar.stars;

  // Near Star A (Solis Azure): dominant wind comes radially away from Star A
  const nearA = scene.twinStar.computeCombinedWind(
    { angle: 0, strength: 1, regionName: "Base" },
    starA.x + 240,
    starA.y + 120
  );
  // Near Star B (Ignis Crimson): dominant wind comes radially away from Star B
  const nearB = scene.twinStar.computeCombinedWind(
    { angle: 0, strength: 1, regionName: "Base" },
    starB.x - 240,
    starB.y - 120
  );

  assert.equal(nearA.dominantStar, "Solis Azure");
  assert.equal(nearB.dominantStar, "Ignis Crimson");
  assert.ok(
    Math.abs(nearA.angle - nearB.angle) > 1.0,
    "Competing twin stars must produce markedly different wind directions"
  );

  // Midpoint shear saddle triggers competing wind alert
  const midX = (starA.x + starB.x) * 0.5;
  const midY = (starA.y + starB.y) * 0.5;
  scene.ship.x = midX;
  scene.ship.y = midY;
  const shearRes = scene.twinStar.update(0.1, scene.ship);
  assert.equal(shearRes.telemetry.inShearZone, true);
  assert.match(shearRes.telemetry.warningMessage, /COMPETING TWIN WINDS/i);

  // Intense coronal energy zone around Star A deals thermal burn & drains energy
  scene.ship.x = starA.x + 140;
  scene.ship.y = starA.y;
  const hullBefore = scene.ship.hull;
  const energyBefore = scene.ship.energy;
  const dangerRes = scene.twinStar.update(0.4, scene.ship);
  assert.equal(dangerRes.telemetry.inEnergyZone, true);
  assert.equal(dangerRes.telemetry.warningLevel, "danger");
  assert.match(dangerRes.telemetry.warningMessage, /INTENSE SOLAR ENERGY ZONE/i);
  assert.ok(scene.ship.hull < hullBefore);
  assert.ok(scene.ship.energy < energyBefore);
});

test("Sail angle adjustment steers across opposing twin-star wind forces and rendering works cleanly", () => {
  const runAngle = (deg) => {
    const scene = new GameplayScene();
    scene.init({ events: new EventBus() });
    scene.startLevel(12);
    scene.ship.x = 200;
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

  const posTrim = runAngle(38);
  const negTrim = runAngle(-38);
  assert.ok(
    Math.hypot(posTrim.x - negTrim.x, posTrim.y - negTrim.y) > 15,
    "Adjusting sail angle must alter trajectory in the twin-star shear zone"
  );

  const hudUpdates = [];
  const collisions = [];
  const events = new EventBus();
  events.on("hud:update", (p) => hudUpdates.push(p));
  events.on("ship:collision", (p) => collisions.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(12);

  // Collide with orbiting stellar prominence flare node
  const flare = scene.twinStar.flareNodes[0];
  scene.ship.x = flare.x + flare.radius * 0.35;
  scene.ship.y = flare.y;
  scene.ship.vx = -15;
  scene.ship.vy = 0;
  scene.ship.collisionCooldown = 0;
  scene.update(0.06, null);
  assert.ok(collisions.length >= 1);

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.twinStarActive, true);
  assert.ok(latestHud.twinDomainsVisited >= 1);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "lineTo"));
});

test("Twin Star Challenge requires traversing both star wind domains before completion and renders modal", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(12);

  const lvl = scene.levels.getCurrentLevel();
  const [starA, starB] = scene.twinStar.stars;

  // Reach target with distance met, but ONLY 1 star domain visited -> must NOT complete yet
  scene.twinStar.visitedDomains.clear();
  scene.twinStar.visitedDomains.add(starA.id);
  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 50;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);
  assert.equal(completed.length, 0, "Cannot complete before traversing both competing star wind systems");

  // Traverse Star B domain as well, then reach target -> completes cleanly
  scene.twinStar.visitedDomains.add(starB.id);
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Twin Star Challenge");
  assert.equal(completed[0].isTwinStarClear, true);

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
    /BINARY WINDS MASTERED — The Twin Star Challenge/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /Both Binary Solar Winds Mastered/i
  );

  // Other levels disable TwinStarSystem cleanly
  scene.startLevel(0);
  assert.equal(scene.twinStar.active, false);
});
