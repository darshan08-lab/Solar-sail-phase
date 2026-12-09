import test from "node:test";
import assert from "node:assert/strict";

import { computeSolarSailForce } from "../src/physics/SolarSailPhysics.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { NavigationBeacons } from "../src/world/NavigationBeacons.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("computeSolarSailForce produces accurate angle-dependent magnitude and directional thrust", () => {
  const eastWind = { windStrength: 1.0, windDirectionX: 1, windDirectionY: 0 };

  // 0 deg incidence: peak force strictly along wind (+X).
  const direct = computeSolarSailForce({
    sailWorldAngle: 0,
    ...eastWind,
  });
  assert.ok(Math.abs(direct.efficiency - 1) < 1e-6);
  assert.ok(direct.forceX > 70);
  assert.ok(Math.abs(direct.forceY) < 1e-6);

  // +35 deg sail angle: generates downwind (+X) and positive lateral (+Y) thrust.
  const pos35 = computeSolarSailForce({
    sailWorldAngle: (35 * Math.PI) / 180,
    ...eastWind,
  });
  assert.ok(pos35.efficiency > 0.6 && pos35.efficiency < 0.72);
  assert.ok(pos35.forceX > 0 && pos35.forceX < direct.forceX);
  assert.ok(pos35.forceY > 20, "Positive sail angle must steer +Y");

  // -35 deg sail angle: mirrors lateral steering in opposite (-Y) direction.
  const neg35 = computeSolarSailForce({
    sailWorldAngle: (-35 * Math.PI) / 180,
    ...eastWind,
  });
  assert.ok(Math.abs(neg35.forceX - pos35.forceX) < 1e-6);
  assert.ok(Math.abs(neg35.forceY + pos35.forceY) < 1e-6);
  assert.ok(neg35.forceY < -20, "Negative sail angle must steer -Y");

  // 90 deg edge-on to wind: zero solar wind force.
  const edgeOn = computeSolarSailForce({
    sailWorldAngle: Math.PI / 2,
    ...eastWind,
  });
  assert.ok(edgeOn.cosAlpha < 1e-6);
  assert.ok(edgeOn.forceMagnitude < 1e-6);
});

test("computeSolarSailForce adapts consistently across different solar wind directions", () => {
  const windAngles = [0, Math.PI / 2, Math.PI, -Math.PI * 0.65, 2.75];

  for (const windAngle of windAngles) {
    const wx = Math.cos(windAngle);
    const wy = Math.sin(windAngle);

    const aligned = computeSolarSailForce({
      sailWorldAngle: windAngle,
      windStrength: 1.2,
      windDirectionX: wx,
      windDirectionY: wy,
    });
    const angled = computeSolarSailForce({
      sailWorldAngle: windAngle + 0.55,
      windStrength: 1.2,
      windDirectionX: wx,
      windDirectionY: wy,
    });
    const perpendicular = computeSolarSailForce({
      sailWorldAngle: windAngle + Math.PI / 2,
      windStrength: 1.2,
      windDirectionX: wx,
      windDirectionY: wy,
    });

    assert.ok(aligned.forceMagnitude > angled.forceMagnitude);
    assert.ok(perpendicular.forceMagnitude < 1e-5);
    // Resultant force must always lie in the downwind half-space (dot >= 0).
    assert.ok(aligned.forceX * wx + aligned.forceY * wy > 0);
    assert.ok(angled.forceX * wx + angled.forceY * wy > 0);
  }
});

test("Spaceship navigates purely via sail angle changes and preserves momentum on inertia", () => {
  const eastWind = { strength: 1.1, directionX: 1, directionY: 0 };

  // Start from rest with zero engine boost; positive sail angle steers +Y.
  const shipPos = new Spaceship({ x: 0, y: 0, vx: 0, vy: 0, rotation: 0, sailAngle: 35 });
  shipPos.visualSailAngle = 35;
  for (let i = 0; i < 12; i += 1) {
    shipPos.update({ turn: 0, boost: false, brake: false }, 0.05, eastWind, true);
  }
  assert.ok(shipPos.vx > 15, "Solar wind should accelerate ship without engine boost");
  assert.ok(shipPos.vy > 8, "+35 deg sail should deflect trajectory toward +Y");
  assert.ok(shipPos.getMomentum().magnitude > 15);

  // Negative sail angle steers -Y under identical wind.
  const shipNeg = new Spaceship({ x: 0, y: 0, vx: 0, vy: 0, rotation: 0, sailAngle: -35 });
  shipNeg.visualSailAngle = -35;
  for (let i = 0; i < 12; i += 1) {
    shipNeg.update({ turn: 0, boost: false, brake: false }, 0.05, eastWind, true);
  }
  assert.ok(shipNeg.vy < -8, "-35 deg sail should deflect trajectory toward -Y");

  // Coasting edge-on (sail 90 deg to wind) conserves momentum with near-zero solar thrust.
  const coaster = new Spaceship({ x: 0, y: 0, vx: 40, vy: 0, rotation: 0, sailAngle: 90 });
  coaster.sailAngle = 90; // Direct edge-on assignment for physics verification
  coaster.visualSailAngle = 90;
  coaster.update({ turn: 0, boost: false, brake: false }, 0.1, eastWind, true);
  assert.ok(coaster.lastForce.forceMagnitude < 1e-5);
  assert.ok(coaster.vx > 39 && coaster.vx <= 40, "Ship momentum coasts smoothly on inertia");
});

test("NavigationBeacons and GameplayScene shift wind currents and report HUD wind direction", () => {
  const events = new EventBus();
  const hudSnapshots = [];
  const beaconEvents = [];
  events.on("hud:update", (data) => hudSnapshots.push(data));
  events.on("beacon:collected", (data) => beaconEvents.push(data));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  const initialWindAngle = scene.solarWind.angle;
  assert.ok(scene.beacons.activeBeacon);
  assert.notEqual(scene.beacons.activeBeacon.offsetDeg, 0);

  // Move ship onto active beacon to trigger collection and wind current shift.
  scene.ship.x = scene.beacons.activeBeacon.x;
  scene.ship.y = scene.beacons.activeBeacon.y;
  scene.update(0.1, { input: null });

  assert.equal(scene.beacons.beaconsCollected, 1);
  assert.equal(beaconEvents.length, 1);
  assert.notEqual(scene.solarWind.targetAngle, initialWindAngle);

  const lastHud = hudSnapshots[hudSnapshots.length - 1];
  assert.equal(typeof lastHud.solarWindAngleDeg, "number");
  assert.equal(typeof lastHud.sailEfficiencyPct, "number");

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));

  // Standalone NavigationBeacons check.
  const beacons = new NavigationBeacons();
  beacons.reset(0, 0, Math.PI / 4);
  assert.equal(beacons.beaconsCollected, 0);
});
