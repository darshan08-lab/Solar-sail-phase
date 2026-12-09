import test from "node:test";
import assert from "node:assert/strict";

import { SAIL_MATERIALS, SailSystem } from "../src/sail/SailSystem.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("SailSystem supports all 4 materials, upgrades, durability damage, folding, and repair", () => {
  const sail = new SailSystem({ credits: 700 });
  assert.equal(sail.materialId, "kapton");
  assert.equal(sail.getMaxDurability(), 100);

  // Unlock and equip each material configuration.
  for (const id of Object.keys(SAIL_MATERIALS)) {
    const res = sail.selectMaterial(id);
    assert.equal(res.success, true, `Should unlock/equip ${id}`);
    assert.equal(sail.materialId, id);
  }

  // Upgrade strength, responsiveness, efficiency.
  sail.selectMaterial("kapton");
  const upStr = sail.purchaseUpgrade("strength");
  assert.equal(upStr.success, true);
  assert.equal(sail.getMaxDurability(), 125);

  const upResp = sail.purchaseUpgrade("responsiveness");
  const upEff = sail.purchaseUpgrade("efficiency");
  assert.equal(upResp.success, true);
  assert.equal(upEff.success, true);

  // Damage & folded mitigation.
  const deployedLoss = sail.applyDamage(20);
  sail.setDeployed(false);
  const foldedLoss = sail.applyDamage(20);
  assert.ok(foldedLoss < deployedLoss, "Folded sail should mitigate collision damage");

  // Hangar repair restores 100% durability.
  const repairRes = sail.repairInHangar();
  assert.equal(repairRes.success, true);
  assert.equal(sail.durability, sail.getMaxDurability());
});

test("Sail upgrades and materials directly change spacecraft physics", () => {
  const eastWind = { strength: 1.15, directionX: 1, directionY: 0 };

  // Compare baseline Kapton Lv1 vs Photonic Crystal Array + Efficiency Lv3.
  const baseShip = new Spaceship({ x: 0, y: 0, vx: 0, vy: 0, rotation: 0, sailAngle: 0 });
  baseShip.visualSailAngle = 0;

  const upgradedSail = new SailSystem({
    materialId: "photonic",
    efficiencyLevel: 3,
    responsivenessLevel: 3,
    strengthLevel: 3,
  });
  const upShip = new Spaceship({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rotation: 0,
    sailAngle: 0,
    sailSystem: upgradedSail,
  });
  upShip.visualSailAngle = 0;

  for (let i = 0; i < 10; i += 1) {
    baseShip.update({ turn: 1, sailDelta: 0, boost: false, brake: false }, 0.05, eastWind, true);
    upShip.update({ turn: 1, sailDelta: 0, boost: false, brake: false }, 0.05, eastWind, true);
  }

  assert.ok(
    upShip.getSpeed() > baseShip.getSpeed() * 1.25,
    "Upgraded photonic sail must generate noticeably higher speed"
  );
  assert.ok(
    upShip.rotation > baseShip.rotation,
    "Responsiveness upgrade must improve spacecraft turn rate"
  );
});

test("Sail folding stops solar thrust and sail damage degrades thrust until repaired", () => {
  const eastWind = { strength: 1.2, directionX: 1, directionY: 0 };

  // Folded sail stops accelerating via solar wind and coasts on momentum.
  const ship = new Spaceship({ x: 0, y: 0, vx: 30, vy: 0, rotation: 0, sailAngle: 0 });
  ship.setSailDeployed(false);
  ship.sailDeployment = 0;
  ship.update({ turn: 0, boost: false, brake: false }, 0.1, eastWind, true);
  assert.equal(ship.lastForce.forceMagnitude, 0);
  assert.ok(ship.vx <= 30 && ship.vx > 29);

  // Damaged sail loses solar thrust compared to intact sail; field repair restores it.
  ship.setSailDeployed(true);
  ship.sailDeployment = 1;
  ship.update({ turn: 0, boost: false, brake: false }, 0.05, eastWind, true);
  const healthyForce = ship.lastForce.forceMagnitude;

  ship.sail.applyDamage(70);
  ship.update({ turn: 0, boost: false, brake: false }, 0.05, eastWind, true);
  const damagedForce = ship.lastForce.forceMagnitude;
  assert.ok(damagedForce < healthyForce * 0.7, "Damaged sail must reduce thrust");

  const energyBefore = ship.energy;
  const repairResult = ship.repairSailWithEnergy();
  assert.ok(repairResult.repaired > 0);
  assert.equal(ship.energy, energyBefore - 20);

  ship.update({ turn: 0, boost: false, brake: false }, 0.05, eastWind, true);
  assert.ok(ship.lastForce.forceMagnitude > damagedForce);
});

test("GameplayScene persists sail configuration and renders all materials cleanly", () => {
  const events = new EventBus();
  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  scene.ship.sail.addCredits(300);
  scene.ship.sail.selectMaterial("graphene");
  scene.ship.sail.purchaseUpgrade("strength");
  scene.toggleSailDeployment();
  assert.equal(scene.ship.sail.isDeployed, false);

  const snapshot = scene.getSaveSnapshot();
  assert.equal(snapshot.sail.materialId, "graphene");
  assert.equal(snapshot.sail.strengthLevel, 2);
  assert.equal(snapshot.sail.isDeployed, false);

  const restoredScene = new GameplayScene();
  restoredScene.init({ events });
  restoredScene.enter({ snapshot });
  assert.equal(restoredScene.ship.sail.materialId, "graphene");
  assert.equal(restoredScene.ship.sail.strengthLevel, 2);
  assert.equal(restoredScene.ship.sail.isDeployed, false);

  const ctx = createMockContext();
  for (const id of Object.keys(SAIL_MATERIALS)) {
    restoredScene.ship.sail.unlockedMaterials.add(id);
    restoredScene.ship.sail.selectMaterial(id);
    restoredScene.ship.sail.setDeployed(true);
    restoredScene.ship.sailDeployment = 1;
    restoredScene.render(ctx, { width: 1280, height: 720 });
  }
  assert.ok(ctx.calls.some((c) => c[0] === "quadraticCurveTo"));
});
