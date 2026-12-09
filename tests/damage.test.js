import test from "node:test";
import assert from "node:assert/strict";

import { DamageSystem } from "../src/ship/DamageSystem.js";
import { RepairStations } from "../src/world/RepairStations.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("DamageSystem detects subsystem failures and degrades performance multipliers", () => {
  const dmg = new DamageSystem();

  const nominal = dmg.getPerformanceModifiers(100, 100, 1.0);
  assert.equal(nominal.failures.length, 0);
  assert.equal(nominal.turnMult, 1.0);
  assert.equal(nominal.boostLocked, false);

  const critical = dmg.getPerformanceModifiers(25, 100, 0.3);
  const ids = critical.failures.map((f) => f.id);
  assert.ok(ids.includes("gimbal_tear"));
  assert.ok(ids.includes("thruster_fault"));
  assert.ok(ids.includes("capacitor_fault"));
  assert.ok(ids.includes("sensor_fault"));
  assert.ok(critical.turnMult < 1.0);
  assert.ok(critical.gimbalMult < 1.0);
  assert.ok(critical.efficiencyMult < 1.0);
  assert.equal(critical.boostLocked, true);
  assert.equal(critical.sensorsOffline, true);
});

test("Damaged ship suffers reduced turning, boost lockout, and lower solar thrust until repaired", () => {
  const eastWind = { strength: 1.2, directionX: 1, directionY: 0 };

  const healthy = new Spaceship({ x: 0, y: 0, vx: 0, vy: 0, rotation: 0, sailAngle: 0 });
  healthy.visualSailAngle = 0;

  const damaged = new Spaceship({ x: 0, y: 0, vx: 0, vy: 0, rotation: 0, sailAngle: 0, hull: 24 });
  damaged.sail.durability = 25;
  damaged.visualSailAngle = 0;

  for (let i = 0; i < 8; i += 1) {
    healthy.update({ turn: 1, boost: true, brake: false }, 0.05, eastWind, true);
    damaged.update({ turn: 1, boost: true, brake: false }, 0.05, eastWind, true);
  }

  assert.equal(healthy.isBoosting, true);
  assert.equal(damaged.isBoosting, false, "Capacitor bus fault must lock boost below 28% hull");
  assert.ok(damaged.rotation < healthy.rotation, "Thruster fault must slow turn rate");
  assert.ok(
    damaged.lastForce.forceMagnitude < healthy.lastForce.forceMagnitude * 0.5,
    "Damaged sail + gimbal tear must noticeably reduce solar thrust"
  );
});

test("Repair resources and Repair Stations restore ship health, sail durability, and clear faults", () => {
  const events = new EventBus();
  const resourceEvents = [];
  events.on("resource:collected", (e) => resourceEvents.push(e));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  // Collect a repair crate in space.
  const startKits = scene.ship.damage.repairKits;
  const crate = scene.repairStations.repairCrates[0];
  scene.ship.x = crate.x;
  scene.ship.y = crate.y;
  scene.update(0.05, { input: null });

  assert.equal(crate.collected, true);
  assert.equal(scene.ship.damage.repairKits, startKits + 1);
  assert.equal(resourceEvents.length, 1);

  // Damage hull & sail, then consume 1 Repair Kit.
  scene.ship.hull = 40;
  scene.ship.sail.durability = 35;
  const kitRes = scene.useRepairKit();
  assert.equal(kitRes.success, true);
  assert.equal(scene.ship.hull, 75);
  assert.equal(scene.ship.sail.durability, 70);

  // Dock at Solis Drydock repair station for continuous restoration.
  const station = scene.repairStations.stations[0];
  scene.ship.x = station.x;
  scene.ship.y = station.y;
  scene.ship.vx = 0;
  scene.ship.vy = 0;
  scene.update(0.5, { input: null });

  assert.equal(scene._dockedRepairStation, station.name);
  assert.ok(scene.ship.hull > 75);
  assert.ok(scene.ship.sail.durability > 70);
  assert.equal(scene.ship.activeFailures.length, 0);

  // Persist and restore repair kits and collected crates.
  const snapshot = scene.getSaveSnapshot();
  const restored = new GameplayScene();
  restored.init({ events });
  restored.enter({ snapshot });
  assert.equal(restored.ship.damage.repairKits, scene.ship.damage.repairKits);
  assert.equal(restored.repairStations.repairCrates[0].collected, true);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "fillRect"));
});

test("RepairStations finds nearest drydock cleanly", () => {
  const stations = new RepairStations();
  const nearVega = stations.findNearestStation(-1050, 580);
  assert.equal(nearVega.id, "vega_repair_bay");
});
