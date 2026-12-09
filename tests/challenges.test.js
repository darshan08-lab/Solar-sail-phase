import test from "node:test";
import assert from "node:assert/strict";

import { SpaceConditions } from "../src/world/SpaceConditions.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("SpaceConditions cycles unstable weather through telegraphed bursts and wind shears", () => {
  const cond = new SpaceConditions();
  assert.equal(cond.weatherPhase, "nominal");

  // Advance past nominal window -> enters burst_warning telegraph first (fair warning).
  cond.phaseTimer = 0.05;
  cond.update(0.1);
  assert.equal(cond.weatherPhase, "burst_warning");
  const warningWind = cond.applyWindConditions(
    { angle: 1.0, strength: 1.0, regionName: "Test" },
    0,
    0
  );
  assert.ok(warningWind.conditionAlert.includes("WARNING"));

  // Advance past telegraph -> enters active solar_burst with amplified strength.
  cond.phaseTimer = 0.05;
  cond.update(0.1);
  assert.equal(cond.weatherPhase, "solar_burst");
  cond.update(0.4);
  const burstWind = cond.applyWindConditions(
    { angle: 1.0, strength: 1.0, regionName: "Test" },
    0,
    0
  );
  assert.ok(burstWind.strength > 1.5, "Solar burst must amplify solar wind strength");

  // Advance back to nominal, then trigger shear_warning -> wind_shear.
  cond.phaseTimer = 0.05;
  cond.update(0.1);
  assert.equal(cond.weatherPhase, "nominal");

  cond.phaseTimer = 0.05;
  cond.update(0.1);
  assert.equal(cond.weatherPhase, "shear_warning");

  cond.phaseTimer = 0.05;
  cond.update(0.1);
  assert.equal(cond.weatherPhase, "wind_shear");
  const shearWind = cond.applyWindConditions(
    { angle: 1.0, strength: 1.0, regionName: "Test" },
    0,
    0
  );
  assert.ok(Math.abs(shearWind.angle - 1.0) > 0.5, "Wind shear must shift wind direction");
});

test("Weak solar wind regions attenuate wind pressure while preserving coasting fairness", () => {
  const cond = new SpaceConditions();
  const voidZone = cond.weakWindZones[0]; // Umbral Void
  const normal = cond.applyWindConditions(
    { angle: 0.5, strength: 1.2, regionName: "Solis" },
    0,
    0
  );
  const weak = cond.applyWindConditions(
    { angle: 0.5, strength: 1.2, regionName: "Solis" },
    voidZone.x,
    voidZone.y
  );

  assert.equal(weak.weakZoneName, voidZone.name);
  assert.ok(weak.strength < normal.strength * 0.6);
  assert.ok(weak.conditionAlert.includes("WEAK SOLAR WIND ZONE"));
});

test("Solar radiation zones inflict damage and folding the sail mitigates exposure", () => {
  const cond = new SpaceConditions();
  const radZone = cond.radiationZones[0];

  const deployedShip = new Spaceship({ x: radZone.x, y: radZone.y, hull: 100 });
  deployedShip.setSailDeployed(true);
  const res1 = cond.checkChallengeInteractions(deployedShip, 1.0);
  assert.equal(res1.inRadiation, true);
  assert.equal(res1.radiationName, radZone.name);
  const deployedLoss = 100 - deployedShip.hull;

  const foldedShip = new Spaceship({ x: radZone.x, y: radZone.y, hull: 100 });
  foldedShip.setSailDeployed(false);
  cond.checkChallengeInteractions(foldedShip, 1.0);
  const foldedLoss = 100 - foldedShip.hull;

  assert.ok(deployedLoss > 3);
  assert.ok(foldedLoss < deployedLoss * 0.6, "Folding sail must mitigate radiation wear");
});

test("Dangerous dense asteroid fields and restricted navigation paths enforce collisions and fair clears", () => {
  const cond = new SpaceConditions();
  const ship = new Spaceship({ x: 0, y: 0, vx: 60, vy: 0, hull: 100 });

  // Dense asteroid field rock collision.
  const field = cond.denseAsteroidFields[0];
  const rock = field.rocks[0];
  const prevRockX = rock.x;
  cond.update(0.3);
  assert.notEqual(rock.x, prevRockX, "Dense field asteroids must move dynamically");

  ship.x = rock.x + 4;
  ship.y = rock.y;
  const rockHit = cond.checkChallengeInteractions(ship, 0.05);
  assert.equal(rockHit.collided, true);
  assert.ok(ship.hull < 100);

  // Restricted navigation path: grazing barrier triggers collision.
  const pathA = cond.restrictedPaths[0];
  const barrier = pathA.barrierNodes[0];
  ship.invulnerableTimer = 0;
  ship.x = barrier.x + 4;
  ship.y = barrier.y;
  const barrierHit = cond.checkChallengeInteractions(ship, 0.05);
  assert.equal(barrierHit.collided, true);

  // Clean transit through second restricted navigation path clears fairly.
  const pathB = cond.restrictedPaths[1];
  ship.invulnerableTimer = 0;
  ship.x = pathB.x;
  ship.y = pathB.y;
  const cleanPass = cond.checkChallengeInteractions(ship, 0.05);
  assert.equal(cleanPass.collided, false);
  assert.equal(cleanPass.restrictedCleared, pathB);
});

test("GameplayScene integrates Phase 10 bursts, wind shear, HUD condition alerts, and rendering", () => {
  const events = new EventBus();
  const hudSnapshots = [];
  events.on("hud:update", (p) => hudSnapshots.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  scene.conditions.triggerSolarBurst();
  scene.update(0.15, { input: null });

  const lastHud = hudSnapshots[hudSnapshots.length - 1];
  assert.equal(lastHud.conditionKind, "burst");
  assert.ok(lastHud.conditionAlert.includes("SOLAR WIND BURST"));

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "fillRect"));
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});
