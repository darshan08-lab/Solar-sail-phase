import test from "node:test";
import assert from "node:assert/strict";

import { SpaceEnvironment } from "../src/world/SpaceEnvironment.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("SpaceEnvironment populates galaxies, nebulae, solar systems, planets, debris, and wind regions", () => {
  const env = new SpaceEnvironment();

  assert.ok(env.distantGalaxies.length >= 3);
  assert.ok(env.nebulae.length >= 4);
  assert.ok(env.solarSystems.length >= 3);
  assert.ok(env.windRegions.length >= 4);
  assert.ok(env.debris.length >= 30);

  const planet = env.solarSystems[0].planets[0];
  const startAngle = planet.orbitAngle;
  const startX = planet.x;
  env.update(1.0);
  assert.notEqual(planet.orbitAngle, startAngle);
  assert.notEqual(planet.x, startX);
});

test("SpaceEnvironment samples distinct solar wind regions and host-star radial wind", () => {
  const env = new SpaceEnvironment();

  const solisWind = env.sampleSolarWind(240, -160);
  const azureWind = env.sampleSolarWind(-1100, 560);
  const doldrumsWind = env.sampleSolarWind(-880, -960);

  assert.equal(solisWind.regionName, "Solis Tailstream");
  assert.equal(azureWind.regionName, "Azure Jetstream");
  assert.equal(doldrumsWind.regionName, "Nebula Doldrums");

  assert.notEqual(solisWind.angle, azureWind.angle);
  assert.ok(azureWind.strength > doldrumsWind.strength);
});

test("SpaceEnvironment handles planet collisions and space debris salvage/deflection", () => {
  const env = new SpaceEnvironment();
  const ship = new Spaceship({ x: 0, y: 0, vx: 40, vy: 0, energy: 50 });

  // Place ship overlapping a salvageable pod debris item.
  const pod = env.debris.find((d) => d.kind === "pod");
  assert.ok(pod);
  ship.x = pod.x;
  ship.y = pod.y;
  const podRes = env.checkInteractions(ship);
  assert.equal(podRes.salvagedDebris, 1);
  assert.equal(pod.collected, true);
  assert.ok(ship.energy > 50);

  // Place ship overlapping hull scrap debris.
  const scrap = env.debris.find((d) => d.kind === "scrap");
  assert.ok(scrap);
  ship.x = scrap.x - 10;
  ship.y = scrap.y;
  ship.invulnerableTimer = 0;
  const scrapRes = env.checkInteractions(ship);
  assert.equal(scrapRes.debrisBumped, true);

  // Place ship overlapping a planet to verify safe push-out collision.
  const planet = env.solarSystems[0].planets[0];
  ship.invulnerableTimer = 0;
  ship.x = planet.x + 5;
  ship.y = planet.y;
  const planetRes = env.checkInteractions(ship);
  assert.equal(planetRes.collidedBody, planet);
  assert.ok(
    Math.hypot(ship.x - planet.x, ship.y - planet.y) >=
      ship.collisionRadius + planet.radius - 0.01
  );
});

test("SpaceEnvironment enforces exploration boundaries cleanly", () => {
  const env = new SpaceEnvironment({ boundaryRadius: 1000 });
  const ship = new Spaceship({ x: 200, y: 0, vx: 80, vy: 0 });

  const inner = env.enforceBoundary(ship, 0.05);
  assert.equal(inner.nearBoundary, false);
  assert.equal(inner.clamped, false);

  // Enter warning zone (> 86% boundary).
  ship.x = 900;
  const warning = env.enforceBoundary(ship, 0.05);
  assert.equal(warning.nearBoundary, true);
  assert.equal(warning.clamped, false);

  // Exceed boundary: clamped back inside perimeter and outward velocity reversed.
  ship.x = 1080;
  ship.vx = 100;
  const clamped = env.enforceBoundary(ship, 0.05);
  assert.equal(clamped.clamped, true);
  assert.ok(Math.hypot(ship.x, ship.y) <= 1000.01);
  assert.ok(ship.vx < 0);
});

test("GameplayScene moves camera smoothly, updates region HUD, and culls/renders cleanly", () => {
  const events = new EventBus();
  const hudPayloads = [];
  events.on("hud:update", (p) => hudPayloads.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  // Fly into Azure Jetstream region.
  scene.ship.x = -1100;
  scene.ship.y = 560;
  scene.ship.vx = 50;
  scene.ship.vy = 20;

  const camBeforeX = scene.camera.x;
  scene.update(0.1, { input: null });
  assert.notEqual(scene.camera.x, camBeforeX, "Camera should smoothly track ship");
  assert.equal(scene.solarWind.regionName, "Azure Jetstream");

  const lastHud = hudPayloads[hudPayloads.length - 1];
  assert.equal(lastHud.regionName, "Azure Jetstream");
  assert.equal(lastHud.nearBoundary, false);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "fillRect"));
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});
