import test from "node:test";
import assert from "node:assert/strict";

import { SpaceHazards } from "../src/world/SpaceHazards.js";
import { SpaceEnvironment } from "../src/world/SpaceEnvironment.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("Moving asteroid collision damages hull and sail, spawns impact sparks, and bounces ship", () => {
  const events = new EventBus();
  const collisions = [];
  events.on("ship:collision", (p) => collisions.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  const ast = scene.asteroids.asteroids[0];
  const initialAstX = ast.x;
  scene.asteroids.update(0.5, scene.ship.x, scene.ship.y);
  // Asteroids move continuously when velocity is non-zero.
  assert.ok(ast.vx === 0 || ast.x !== initialAstX);

  const startHull = scene.ship.hull;
  const startDurability = scene.ship.sail.durability;

  // Position asteroid directly in front of moving ship.
  ast.x = scene.ship.x + 15;
  ast.y = scene.ship.y;
  ast.radius = 24;
  scene.ship.vx = 75;
  scene.ship.vy = 0;

  scene.update(0.05, { input: null });

  assert.equal(collisions.length, 1);
  assert.ok(scene.ship.hull < startHull, "Asteroid impact must damage hull");
  assert.ok(scene.ship.sail.durability < startDurability, "Asteroid impact must damage sail");
  assert.ok(scene._impactSparks === undefined);
  assert.ok(scene.ship._impactSparks.length > 0, "Impact sparks must spawn on collision");
});

test("Dangerous planetary regions deal thermal/radiation damage while safe worlds do not", () => {
  const env = new SpaceEnvironment();
  const ship = new Spaceship({ x: 0, y: 0, hull: 100 });

  // Solis Corona Heat around host star (outside collision radius, inside hazardRadius).
  const star = env.solarSystems[0].star;
  ship.x = star.x + star.radius + ship.collisionRadius + 14;
  ship.y = star.y;

  const starRes = env.checkInteractions(ship, 0.5);
  assert.equal(starRes.planetaryHazard.name, "Solis Corona Heat");
  assert.ok(ship.hull < 100);
  assert.ok(ship.sail.durability < ship.sail.getMaxDurability());

  // Pyros dangerous volcanic planet region.
  const pyros = env.solarSystems[0].planets[0];
  const hullAfterStar = ship.hull;
  ship.x = pyros.x + pyros.radius + ship.collisionRadius + 12;
  ship.y = pyros.y;
  const pyrosRes = env.checkInteractions(ship, 0.5);
  assert.equal(pyrosRes.planetaryHazard.name, "Pyros Thermal Zone");
  assert.ok(ship.hull < hullAfterStar);

  // Thalassa benign world has no hazard zone.
  const thalassa = env.solarSystems[1].planets[0];
  ship.x = thalassa.x + thalassa.radius + ship.collisionRadius + 12;
  ship.y = thalassa.y;
  const safeRes = env.checkInteractions(ship, 0.5);
  assert.equal(safeRes.planetaryHazard, null);
});

test("SpaceHazards drains energy, applies turbulence, and handles narrow passage collisions vs clears", () => {
  const hazards = new SpaceHazards();
  const ship = new Spaceship({ x: 0, y: 0, vx: 0, vy: 0, energy: 80, hull: 100 });

  // Enter Ion Storm Alpha hazard zone.
  const storm = hazards.hazards[0];
  ship.x = storm.x + 25;
  ship.y = storm.y;
  const effect = hazards.applyHazardEffects(ship, 0.5);
  assert.equal(effect.inHazard, true);
  assert.equal(effect.hazardName, "Ion Storm Alpha");
  assert.ok(ship.energy < 80, "Ion storm should drain energy");
  assert.ok(ship.hull < 100, "Ion storm should wear hull");
  assert.ok(Math.hypot(ship.vx, ship.vy) > 0, "Ion storm should impart turbulence");

  // Narrow passage: colliding with flanking wall triggers collision.
  const passage = hazards.passages[0];
  const wallNode = passage.wallNodes[0];
  ship.invulnerableTimer = 0;
  ship.x = wallNode.x + 5;
  ship.y = wallNode.y;
  const wallHit = hazards.checkPassageCollisions(ship);
  assert.equal(wallHit.collided, true);

  // Cleanly navigate through second narrow passage center without touching walls.
  const cleanPassage = hazards.passages[1];
  ship.x = cleanPassage.x;
  ship.y = cleanPassage.y;
  const cleanPass = hazards.checkPassageCollisions(ship);
  assert.equal(cleanPass.collided, false);
  assert.equal(cleanPass.passageCleared, cleanPassage);
});

test("Spacecraft Emergency Recovery triggers at 0 hull and field repair restores hull & sail", () => {
  const events = new EventBus();
  const recoveredEvents = [];
  const passageClearedEvents = [];
  events.on("ship:recovered", (p) => recoveredEvents.push(p));
  events.on("passage:cleared", (p) => passageClearedEvents.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });

  // Clean passage flythrough awards credits & emits passage:cleared.
  const passage = scene.hazards.passages[0];
  const creditsBefore = scene.ship.sail.credits;
  scene.ship.x = passage.x;
  scene.ship.y = passage.y;
  scene.update(0.05, { input: null });
  assert.equal(passageClearedEvents.length, 1);
  assert.equal(scene.passagesCleared, 1);
  assert.ok(scene.ship.sail.credits >= creditsBefore + 30);

  // Critical hull failure triggers Emergency Recovery back to safe space.
  scene.ship.x = 1200;
  scene.ship.y = -800;
  scene.ship.hull = 0;
  scene.ship.sail.durability = 5;
  scene.update(0.05, { input: null });

  assert.equal(recoveredEvents.length, 1);
  assert.equal(scene.ship.recoveryCount, 1);
  assert.ok(scene.ship.hull >= 50, "Recovery should restore hull above 50%");
  assert.ok(
    scene.ship.sail.durability >= scene.ship.sail.getMaxDurability() * 0.45,
    "Recovery should stabilize damaged sail"
  );
  assert.ok(Math.hypot(scene.ship.x, scene.ship.y) < 50, "Ship towed to safe origin");
  assert.ok(scene._recoveryBannerTimer > 0);

  // Energy field repair patches both sail and hull.
  scene.ship.hull = 70;
  scene.ship.sail.durability = 60;
  scene.ship.energy = 80;
  const repairRes = scene.repairSailField();
  assert.ok(repairRes.repaired > 0);
  assert.ok(repairRes.hullRepaired > 0);
  assert.equal(scene.ship.hull, 82);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
});
