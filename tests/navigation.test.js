import test from "node:test";
import assert from "node:assert/strict";

import { SpaceEnvironment } from "../src/world/SpaceEnvironment.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { SolarWindNavigator, NAVIGATION_DESTINATIONS } from "../src/navigation/SolarWindNavigator.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("SpaceEnvironment provides 6 distinct solar wind zones with changing directions and strengths", () => {
  const env = new SpaceEnvironment();
  assert.equal(env.windRegions.length, 6);

  const initialAngles = env.windRegions.map((r) => r.angle);
  const initialStrengths = env.windRegions.map((r) => r.strength);

  // Sample different zones and confirm distinct wind strength profiles.
  const doldrums = env.sampleSolarWind(-880, -960);
  const jetstream = env.sampleSolarWind(-1100, 560);
  const helios = env.sampleSolarWind(1120, -1250);
  const polar = env.sampleSolarWind(-120, 1480);

  assert.equal(doldrums.regionName, "Nebula Doldrums");
  assert.equal(jetstream.regionName, "Azure Jetstream");
  assert.equal(helios.regionName, "Helios Gale");
  assert.equal(polar.regionName, "Polar Shear");
  assert.ok(helios.strength > doldrums.strength);
  assert.ok(jetstream.strength > polar.strength);

  // Advance time and verify wind directions/strengths evolve dynamically.
  env.update(2.5);
  const changedCount = env.windRegions.filter(
    (r, idx) => Math.abs(r.angle - initialAngles[idx]) > 0.01
  ).length;
  const strengthChangedCount = env.windRegions.filter(
    (r, idx) => Math.abs(r.strength - initialStrengths[idx]) > 0.005
  ).length;

  assert.equal(changedCount, 6, "All wind zones should dynamically vary direction");
  assert.ok(strengthChangedCount >= 4, "Wind zones should modulate strength");
});

test("SolarWindNavigator computes physics-based optimal sail angles across wind conditions", () => {
  const nav = new SolarWindNavigator();
  const ship = new Spaceship({ x: 0, y: 0, rotation: 0, sailAngle: 0 });
  const eastWind = { strength: 1.2, directionX: 1, directionY: 0 };

  // 1. Downwind destination (+X): optimal sail angle should be near 0 deg.
  nav.activeDestination = { name: "East Target", zone: "Test", x: 500, y: 0, radius: 40 };
  const downwind = nav.computeGuidance(ship, eastWind);
  assert.equal(downwind.tackingMode, "Downwind Run");
  assert.ok(Math.abs(downwind.recommendedSailAngleDeg) <= 10);

  // 2. Crosswind destination (+X, +Y): optimal sail angle deflects positively (+).
  nav.activeDestination = { name: "South-East Target", zone: "Test", x: 400, y: 380, radius: 40 };
  const southEast = nav.computeGuidance(ship, eastWind);
  assert.equal(southEast.tackingMode, "Crosswind Tack");
  assert.ok(southEast.recommendedSailAngleDeg >= 10);

  // Steep crosswind destination (~66 deg) calls for stronger positive trim.
  nav.activeDestination = { name: "Steep South Target", zone: "Test", x: 200, y: 450, radius: 40 };
  const steepSouth = nav.computeGuidance(ship, eastWind);
  assert.ok(steepSouth.recommendedSailAngleDeg > southEast.recommendedSailAngleDeg);

  // 3. Opposite crosswind destination (+X, -Y): optimal sail angle deflects negatively (-).
  nav.activeDestination = { name: "North-East Target", zone: "Test", x: 400, y: -380, radius: 40 };
  const northEast = nav.computeGuidance(ship, eastWind);
  assert.equal(northEast.tackingMode, "Crosswind Tack");
  assert.ok(northEast.recommendedSailAngleDeg <= -10);

  // 4. Low wind zone reports Doldrums condition.
  const doldrumGuidance = nav.computeGuidance(ship, {
    strength: 0.55,
    directionX: 1,
    directionY: 0,
  });
  assert.equal(doldrumGuidance.tackingMode, "Doldrums — Low Wind");
});

test("SolarWindNavigator tracks route markers, destination arrival, and GameplayScene HUD indicators", () => {
  const events = new EventBus();
  const hudUpdates = [];
  const reachedEvents = [];
  events.on("hud:update", (p) => hudUpdates.push(p));
  events.on("destination:reached", (p) => reachedEvents.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  assert.equal(
    scene.navigator.activeDestination.name,
    NAVIGATION_DESTINATIONS[0].name
  );
  assert.equal(scene.navigator.markers.length, 4);

  // Fly over first route navigation marker.
  const marker = scene.navigator.markers[0];
  scene.ship.x = marker.x;
  scene.ship.y = marker.y;
  scene.update(0.06, { input: null });
  assert.equal(marker.passed, true);

  // Reach target destination and verify progression to next destination zone.
  const dest = scene.navigator.activeDestination;
  scene.ship.x = dest.x;
  scene.ship.y = dest.y;
  scene.update(0.06, { input: null });

  assert.equal(scene.navigator.destinationsReached, 1);
  assert.equal(reachedEvents.length, 1);
  assert.equal(
    scene.navigator.activeDestination.name,
    NAVIGATION_DESTINATIONS[1].name
  );

  const lastHud = hudUpdates[hudUpdates.length - 1];
  assert.equal(lastHud.destinationName, NAVIGATION_DESTINATIONS[1].name);
  assert.equal(typeof lastHud.recommendedSailAngleDeg, "number");
  assert.equal(typeof lastHud.tackingMode, "string");

  // Render solar pressure waves, wind streamlines, markers, and target destination indicators.
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "quadraticCurveTo"));
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});
