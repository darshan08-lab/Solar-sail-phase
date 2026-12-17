import test from "node:test";
import assert from "node:assert/strict";

import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockContext } from "./test-helpers.js";

test("QuantumTunnelSystem enforces tunnel walls, disappearing phasing barriers, gravity pockets, and collapse timer", () => {
  const events = new EventBus();
  const checkpointsPassed = [];
  const collisions = [];
  const hudUpdates = [];
  const gameOvers = [];
  events.on("mission:checkpoint_passed", (p) => checkpointsPassed.push(p));
  events.on("ship:collision", (p) => collisions.push(p));
  events.on("hud:update", (p) => hudUpdates.push(p));
  events.on("game:over", (p) => gameOvers.push(p));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(18);

  assert.equal(scene.quantumTunnel.active, true);
  assert.equal(scene.quantumTunnel.energyCheckpoints.length, 3);
  assert.equal(scene.quantumTunnel.phasingBarriers.length, 5);
  assert.equal(scene.quantumTunnel.gravityZones.length, 3);

  // 1. Disappearing barrier phases between solid and ghost states cleanly
  const barrier = scene.quantumTunnel.phasingBarriers[0];
  scene.quantumTunnel.time = barrier.cyclePeriod * 0.1 - barrier.phaseOffset;
  scene.quantumTunnel.update(0.01, scene.ship);
  assert.equal(barrier.isSolid, true, "Barrier must be solid during active phase");

  // Jump into disappearing window (cyc > 0.56) -> non-solid, passable without collision
  scene.quantumTunnel.time = barrier.cyclePeriod * 0.78 - barrier.phaseOffset;
  scene.ship.x = barrier.originX + barrier.moveX * Math.sin(scene.quantumTunnel.time * 1.1 + barrier.phaseOffset);
  scene.ship.y = barrier.originY + barrier.moveY * Math.sin(scene.quantumTunnel.time * 1.1 + barrier.phaseOffset);
  const resGhost = scene.quantumTunnel.update(0.01, scene.ship);
  assert.equal(barrier.isSolid, false, "Barrier must disappear cleanly during ghost window");
  assert.equal(resGhost.collided, false);

  // 2. Unstable gravity well nudges ship velocity and heading
  const gz = scene.quantumTunnel.gravityZones[0];
  scene.ship.x = gz.x + 15;
  scene.ship.y = gz.y;
  scene.ship.vx = 0;
  scene.ship.vy = 0;
  const gzRes = scene.quantumTunnel.update(0.2, scene.ship);
  assert.equal(gzRes.telemetry.inGravityZone, true);
  assert.ok(Math.hypot(scene.ship.vx, scene.ship.vy) > 0);

  // 3. Narrow tunnel wall breach bounces craft back inward and inflicts wall shock
  const hullBeforeWall = scene.ship.hull;
  scene.ship.x = -340;
  scene.ship.y = 120 + 260;
  scene.ship.invulnerableTimer = 0;
  scene.update(0.05, null);
  assert.ok(collisions.length >= 1, "Tunnel wall collision must emit ship:collision");
  assert.ok(scene.ship.hull < hullBeforeWall);

  // 4. Sequential Energy Checkpoint 1 activation emits mission:checkpoint_passed & increments count
  const cp0 = scene.quantumTunnel.energyCheckpoints[0];
  scene.ship.x = cp0.x;
  scene.ship.y = cp0.y;
  scene.update(0.05, null);
  assert.equal(cp0.activated, true);
  assert.equal(scene.quantumTunnel.nextCheckpointIndex, 1);
  assert.ok(checkpointsPassed.length >= 1);

  const latestHud = hudUpdates.at(-1);
  assert.equal(latestHud.quantumActive, true);
  assert.equal(latestHud.quantumCheckpointsCleared, 1);

  // Render glowing conduit walls, particles, phasing barriers, and checkpoints
  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "lineTo"));

  // 5. Tunnel collapse countdown reaching 0 emits game:over
  scene.quantumTunnel.timeRemaining = 0.02;
  scene.update(0.05, null);
  assert.equal(scene.quantumTunnel.tunnelCollapsed, true);
  assert.equal(scene.isGameOver, true);
  assert.equal(gameOvers.length, 1);
  assert.match(gameOvers[0].reason, /Tunnel Collapsed/i);
});

test("Quantum Tunnel requires activating 3 energy checkpoints before exit completion and renders modal", () => {
  const events = new EventBus();
  const completed = [];
  events.on("level:completed", (payload) => completed.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.startLevel(18);

  const lvl = scene.levels.getCurrentLevel();
  assert.equal(lvl.id, "quantum_tunnel");

  // Reaching exit with distance met, but only 2 checkpoints activated -> does not complete
  scene.quantumTunnel.energyCheckpoints[0].activated = true;
  scene.quantumTunnel.energyCheckpoints[1].activated = true;
  scene.quantumTunnel.nextCheckpointIndex = 2;
  scene.levels.levelDistanceKm = lvl.completion.minDistanceKm + 40;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);
  assert.equal(completed.length, 0);

  // Activate 3rd checkpoint and reach Quantum Exit Aperture -> completes cleanly
  scene.quantumTunnel.energyCheckpoints[2].activated = true;
  scene.quantumTunnel.nextCheckpointIndex = 3;
  scene.ship.x = lvl.completion.targetPoint.x;
  scene.ship.y = lvl.completion.targetPoint.y;
  scene.update(0.05, null);

  assert.equal(completed.length, 1);
  assert.equal(completed[0].level.name, "The Quantum Tunnel");
  assert.equal(completed[0].isQuantumClear, true);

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
    /QUANTUM TUNNEL ESCAPED — The Quantum Tunnel/i
  );
  assert.match(
    mockEls.get("level-complete-unlock").textContent,
    /3 Quantum Checkpoints Activated Before Collapse/i
  );

  // Non-quantum levels keep QuantumTunnelSystem disabled
  scene.startLevel(0);
  assert.equal(scene.quantumTunnel.active, false);
});
