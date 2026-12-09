import test from "node:test";
import assert from "node:assert/strict";

import { EventBus } from "../src/engine/EventBus.js";
import { InputManager } from "../src/engine/InputManager.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { AsteroidField } from "../src/world/AsteroidField.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { createMockContext } from "./test-helpers.js";

test("Spaceship moves, rotates, animates sail smoothing, and renders direction indicators", () => {
  const ship = new Spaceship({ x: 0, y: 0, rotation: 0, sailAngle: 0 });
  const wind = { strength: 1.1, directionX: 1, directionY: 0 };

  // Turn right + boost moves forward and rotates clockwise smoothly.
  ship.setSailAngle(45);
  assert.equal(ship.visualSailAngle, 0);

  for (let i = 0; i < 10; i += 1) {
    ship.update({ turn: 1, boost: true, brake: false }, 0.05, wind, false);
  }

  assert.ok(ship.rotation > 0.2, "Ship should rotate clockwise");
  assert.ok(ship.x > 0, "Ship should move in world space");
  assert.ok(
    ship.visualSailAngle > 35 && ship.visualSailAngle <= 45,
    "Visual sail angle should smoothly animate toward target angle"
  );
  assert.ok(ship.energy < 85, "Boosting should consume capacitor energy");

  // Braking dampens speed cleanly.
  const speedBeforeBrake = ship.getSpeed();
  for (let i = 0; i < 10; i += 1) {
    ship.update({ turn: 0, boost: false, brake: true }, 0.05, wind, false);
  }
  assert.ok(ship.getSpeed() < speedBeforeBrake, "Braking should slow ship");

  // Render draws sail curve, heading dash indicator, and direction arcs.
  const ctx = createMockContext();
  ship.render(ctx, { x: ship.x, y: ship.y }, { width: 1280, height: 720 }, wind, false);
  assert.ok(ctx.calls.some((c) => c[0] === "quadraticCurveTo"));
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});

test("GameplayScene responds to desktop WASD, Arrow keys, Mouse aim, and Wheel trim", () => {
  const events = new EventBus();
  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  const input = new InputManager(null);

  // Desktop ArrowLeft / KeyA rotates ship counter-clockwise.
  const startRot = scene.ship.rotation;
  input._onKeyDown({ code: "ArrowLeft" });
  scene.update(0.15, { input });
  assert.ok(scene.ship.rotation < startRot, "ArrowLeft should rotate ship left");
  input._onKeyUp({ code: "ArrowLeft" });

  // Desktop KeyD rotates ship clockwise.
  const midRot = scene.ship.rotation;
  input._onKeyDown({ code: "KeyD" });
  scene.update(0.25, { input });
  assert.ok(scene.ship.rotation > midRot, "KeyD should rotate ship right");
  input._onKeyUp({ code: "KeyD" });

  // Desktop KeyW boosts and KeyS brakes.
  const preBoostEnergy = scene.ship.energy;
  input._onKeyDown({ code: "KeyW" });
  scene.update(0.15, { input });
  assert.equal(scene.ship.isBoosting, true);
  assert.ok(scene.ship.energy < preBoostEnergy);
  input._onKeyUp({ code: "KeyW" });

  input._onKeyDown({ code: "KeyS" });
  scene.update(0.05, { input });
  assert.equal(scene.ship.isBraking, true);
  input._onKeyUp({ code: "KeyS" });

  // Desktop Mouse hover aims sail relative to ship.
  const prevSail = scene.ship.sailAngle;
  input._onPointerMove({
    clientX: 1100,
    clientY: 200,
    pointerType: "mouse",
  });
  scene.update(0.05, { input });
  assert.notEqual(scene.ship.sailAngle, prevSail);
  input.endFrame();

  // Desktop Mouse wheel adjusts sail angle.
  const beforeWheel = scene.ship.sailAngle;
  input._onWheel({ deltaY: 120 });
  scene.update(0.05, { input });
  assert.notEqual(scene.ship.sailAngle, beforeWheel);
});

test("GameplayScene responds to mobile touch buttons and drag-based sail rotation", () => {
  const events = new EventBus();
  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  const input = new InputManager(null);

  // Mobile drag-based sail rotation.
  const initialSail = scene.ship.sailAngle;
  input._onPointerDown({ clientX: 200, clientY: 300, pointerType: "touch" });
  input._onPointerMove({ clientX: 280, clientY: 300, pointerType: "touch" });
  scene.update(0.05, { input });
  assert.equal(scene.ship.isDraggingSail, true);
  assert.ok(
    scene.ship.sailAngle > initialSail,
    "Dragging right should rotate sail angle positively"
  );
  input._onPointerUp();
  input.endFrame();

  // Mobile touch buttons: turn, boost, brake.
  const startRot = scene.ship.rotation;
  scene.setTouchSteer(1);
  scene.setTouchBoost(true);
  scene.update(0.15, { input });
  assert.ok(scene.ship.rotation > startRot);
  assert.equal(scene.ship.isBoosting, true);

  scene.setTouchSteer(0);
  scene.setTouchBoost(false);
  scene.setTouchBrake(true);
  scene.update(0.05, { input });
  assert.equal(scene.ship.isBraking, true);
});

test("AsteroidField spawns safely outside start zone and resolves ship collisions cleanly", () => {
  const field = new AsteroidField({ count: 12, safeSpawnRadius: 240 });
  const ship = new Spaceship({ x: 0, y: 0, vx: 60, vy: 0 });

  for (const a of field.asteroids) {
    assert.ok(
      Math.hypot(a.x, a.y) >= 240,
      "Asteroids must spawn outside safeSpawnRadius"
    );
  }

  // Place an asteroid overlapping the ship to verify collision push-out, bounce, and cooldown.
  field.asteroids[0].x = 30;
  field.asteroids[0].y = 0;
  field.asteroids[0].radius = 25;

  const impacts = field.checkCollisions(ship);
  assert.equal(impacts.length, 1);
  assert.equal(impacts[0].triggeredImpact, true);

  const separation = Math.hypot(
    ship.x - field.asteroids[0].x,
    ship.y - field.asteroids[0].y
  );
  assert.ok(
    separation >= ship.collisionRadius + field.asteroids[0].radius - 0.01,
    "Collision resolution must push ship outside obstacle"
  );
  assert.ok(ship.vx < 0, "Head-on impact should bounce ship velocity backward");
  assert.ok(ship.hitFlashTimer > 0);
  assert.ok(ship.invulnerableTimer > 0);

  // Immediate re-overlap during invulnerability should push out without re-triggering impact.
  ship.x = 30;
  const secondImpacts = field.checkCollisions(ship);
  assert.equal(secondImpacts[0].triggeredImpact, false);
});
