import test from "node:test";
import assert from "node:assert/strict";

import { ProgressionSystem } from "../src/progression/ProgressionSystem.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";

test("ProgressionSystem manages all 5 resources, rank progression, crafting, and repairs", () => {
  const ship = new Spaceship({ hull: 60 });
  ship.sail.durability = 50;
  const prog = ship.progression;

  assert.equal(prog.getRankProgress().rankName, "Solar Cadet");
  assert.equal(prog.inventory.metalFragments, 12);
  assert.equal(prog.inventory.researchData, 4);
  assert.equal(prog.inventory.repairMaterials, 4);
  assert.equal(prog.inventory.navigationComponents, 4);

  // Repair directly with 3 Repair Materials.
  const repairRes = prog.repairWithResources(ship);
  assert.equal(repairRes.success, true);
  assert.equal(ship.hull, 90);
  assert.equal(ship.sail.durability, 80);
  assert.equal(prog.inventory.repairMaterials, 1);

  // Craft a Repair Kit after adding resources.
  prog.addResources({ metalFragments: 4, repairMaterials: 3 }, 150);
  const kitsBefore = ship.damage.repairKits;
  assert.equal(prog.craftRepairKit(ship.damage), true);
  assert.equal(ship.damage.repairKits, kitsBefore + 1);
  assert.equal(prog.getRankProgress().rankName, "Star Navigator");
});

test("Ship Improvements and resource-backed Sail Upgrades affect spacecraft physics", () => {
  const eastWind = { strength: 1.15, directionX: 1, directionY: 0 };
  const baseShip = new Spaceship({ x: 0, y: 0, vx: 0, vy: 0, rotation: 0, sailAngle: 0 });
  baseShip.visualSailAngle = 0;

  const upShip = new Spaceship({ x: 0, y: 0, vx: 0, vy: 0, rotation: 0, sailAngle: 0 });
  upShip.visualSailAngle = 0;
  upShip.progression.addResources({
    metalFragments: 40,
    researchData: 20,
    navigationComponents: 20,
  });

  assert.equal(upShip.progression.purchaseShipUpgrade("hull", upShip).success, true);
  assert.equal(upShip.maxHull, 125);

  assert.equal(upShip.progression.purchaseShipUpgrade("thruster", upShip).success, true);
  assert.equal(upShip.progression.purchaseShipUpgrade("capacitor", upShip).success, true);
  assert.equal(
    upShip.progression.purchaseSailUpgradeWithResources(upShip.sail).success,
    true
  );
  assert.equal(upShip.sail.efficiencyLevel, 2);

  for (let i = 0; i < 8; i += 1) {
    baseShip.update({ turn: 1, boost: false, brake: false }, 0.05, eastWind, true);
    upShip.update({ turn: 1, boost: false, brake: false }, 0.05, eastWind, true);
  }

  assert.ok(upShip.rotation > baseShip.rotation, "Thruster upgrade must increase turn rate");
  assert.ok(
    upShip.lastForce.forceMagnitude > baseShip.lastForce.forceMagnitude,
    "Resource-backed sail upgrade must increase solar thrust"
  );
});

test("GameplayScene collects space resources, awards mission bundles, and persists progression", () => {
  const events = new EventBus();
  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  const prog = scene.ship.progression;
  const startMetal = prog.inventory.metalFragments;
  const startRepairMat = prog.inventory.repairMaterials;
  const startNav = prog.inventory.navigationComponents;
  const startResearch = prog.inventory.researchData;

  // 1. Collect metallic alloy debris -> +Metal Fragments +Repair Materials.
  const alloy = scene.environment.debris.find((d) => d.kind === "alloy");
  assert.ok(alloy);
  scene.ship.x = alloy.x;
  scene.ship.y = alloy.y;
  scene.update(0.05, { input: null });
  assert.ok(prog.inventory.metalFragments > startMetal);

  // 2. Collect repair crate -> +Repair Materials & +1 Kit.
  const crate = scene.repairStations.repairCrates[0];
  scene.ship.x = crate.x;
  scene.ship.y = crate.y;
  scene.update(0.05, { input: null });
  assert.ok(prog.inventory.repairMaterials > startRepairMat);

  // 3. Collect navigation beacon -> +Navigation Components.
  const beacon = scene.beacons.activeBeacon;
  scene.ship.x = beacon.x;
  scene.ship.y = beacon.y;
  scene.update(0.05, { input: null });
  assert.ok(prog.inventory.navigationComponents > startNav);

  // 4. Complete Mission 1 (reach Aurelia) -> awards Research Data, Nav Components & XP.
  const aurelia = scene.environment.solarSystems[0].planets[1];
  scene.ship.x = aurelia.x + aurelia.radius + 45;
  scene.ship.y = aurelia.y;
  scene.update(0.05, { input: null });
  assert.ok(prog.inventory.researchData > startResearch);
  assert.equal(prog.stats.missionsCompleted, 1);

  // 5. Save and restore progression snapshot.
  const snap = scene.getSaveSnapshot();
  const restored = new GameplayScene();
  restored.init({ events });
  restored.enter({ snapshot: snap });
  assert.equal(restored.ship.progression.xp, prog.xp);
  assert.equal(
    restored.ship.progression.inventory.metalFragments,
    prog.inventory.metalFragments
  );
  assert.equal(restored.ship.progression.stats.missionsCompleted, 1);
});
