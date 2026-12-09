import test from "node:test";
import assert from "node:assert/strict";

import { clamp, createSeededRng, lerp, remap, wrap } from "../src/utils/math.js";
import { EventBus } from "../src/engine/EventBus.js";
import { InputManager } from "../src/engine/InputManager.js";
import { SceneManager } from "../src/engine/SceneManager.js";
import { CanvasManager } from "../src/engine/CanvasManager.js";
import { Game } from "../src/engine/Game.js";
import { StorageManager, DEFAULT_SETTINGS } from "../src/engine/StorageManager.js";
import { AudioManager } from "../src/engine/AudioManager.js";
import { GalaxyBackdrop } from "../src/world/GalaxyBackdrop.js";
import { Starfield } from "../src/world/Starfield.js";
import { DistantPlanets } from "../src/world/DistantPlanets.js";
import { SpaceScene } from "../src/scenes/SpaceScene.js";
import { GameplayScene, OBJECTIVES } from "../src/scenes/GameplayScene.js";
import { createMockCanvas, createMockContext } from "./test-helpers.js";

test("math utilities compute clamp, lerp, remap, wrap, and deterministic PRNG", () => {
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(lerp(10, 20, 0.25), 12.5);
  assert.equal(remap(5, 0, 10, 100, 200), 150);
  assert.equal(wrap(-0.25, 1), 0.75);

  const rngA = createSeededRng(12345);
  const rngB = createSeededRng(12345);
  assert.deepEqual([rngA(), rngA(), rngA()], [rngB(), rngB(), rngB()]);
});

test("EventBus supports on, once, off, emit, and clear", () => {
  const bus = new EventBus();
  const seen = [];

  const off = bus.on("ping", (v) => seen.push(`on:${v}`));
  bus.once("ping", (v) => seen.push(`once:${v}`));

  bus.emit("ping", 1);
  bus.emit("ping", 2);
  off();
  bus.emit("ping", 3);

  assert.deepEqual(seen, ["on:1", "once:1", "on:2"]);
  bus.clear();
  bus.emit("ping", 4);
  assert.deepEqual(seen, ["on:1", "once:1", "on:2"]);
});

test("InputManager tracks pressed, held, and released keys across frames", () => {
  const input = new InputManager(null);
  input._onKeyDown({ code: "KeyW" });

  assert.equal(input.isKeyDown("KeyW"), true);
  assert.equal(input.wasKeyPressed("KeyW"), true);
  assert.equal(input.wasKeyReleased("KeyW"), false);

  input.endFrame();
  assert.equal(input.isKeyDown("KeyW"), true);
  assert.equal(input.wasKeyPressed("KeyW"), false);

  input._onKeyUp({ code: "KeyW" });
  assert.equal(input.isKeyDown("KeyW"), false);
  assert.equal(input.wasKeyReleased("KeyW"), true);

  input.endFrame();
  assert.equal(input.wasKeyReleased("KeyW"), false);
});

test("SceneManager handles registration and full scene lifecycle", () => {
  const log = [];
  const manager = new SceneManager({ tag: "engine" });

  const sceneA = {
    init(ctx) {
      log.push(`A:init:${ctx.tag}`);
    },
    enter() {
      log.push("A:enter");
    },
    resize(vp) {
      log.push(`A:resize:${vp.width}x${vp.height}`);
    },
    update(dt) {
      log.push(`A:update:${dt}`);
    },
    render() {
      log.push("A:render");
    },
    exit() {
      log.push("A:exit");
    },
    destroy() {
      log.push("A:destroy");
    },
  };

  const sceneB = {
    enter() {
      log.push("B:enter");
    },
  };

  manager.register("a", sceneA).register("b", sceneB);
  manager.resize({ width: 800, height: 600 });
  manager.switchTo("a");
  manager.update(0.016, {});
  manager.render({}, {});
  manager.switchTo("b");
  manager.destroy();

  assert.deepEqual(log, [
    "A:init:engine",
    "A:enter",
    "A:resize:800x600",
    "A:update:0.016",
    "A:render",
    "A:exit",
    "B:enter",
    "A:destroy",
  ]);
});

test("CanvasManager scales backing store responsively and notifies resize listener", () => {
  const canvas = createMockCanvas(1200, 800);
  const resizes = [];
  const cm = new CanvasManager(canvas, {
    onResize: (vp) => resizes.push(vp),
  });

  const vp = cm.init();
  assert.equal(vp.width, 1200);
  assert.equal(vp.height, 800);
  assert.equal(canvas.width, 1200);
  assert.equal(canvas.height, 800);
  assert.equal(canvas.style.width, "1200px");
  assert.equal(resizes.length, 1);

  cm.beginFrame();
  assert.ok(canvas._ctx.calls.some((c) => c[0] === "clearRect"));
  cm.destroy();
});

test("Game loop schedules requestAnimationFrame, clamps dt, and supports pause/resume", () => {
  const canvas = createMockCanvas(960, 540);
  let nextId = 1;
  let scheduledCallback = null;
  let cancelledId = null;
  let currentTime = 1000;

  const updates = [];
  const renders = [];

  const game = new Game({
    canvas,
    maxDeltaTime: 0.05,
    now: () => currentTime,
    requestFrame: (cb) => {
      scheduledCallback = cb;
      return nextId++;
    },
    cancelFrame: (id) => {
      cancelledId = id;
    },
  });

  game.registerScene("test", {
    update(dt) {
      updates.push(dt);
    },
    render() {
      renders.push("rendered");
    },
  });

  game.start("test");
  assert.equal(game.isRunning, true);

  currentTime = 1500;
  scheduledCallback(1500);
  assert.deepEqual(updates, [0.05]);
  assert.equal(renders.length, 1);

  game.pause();
  currentTime = 1520;
  scheduledCallback(1520);
  assert.deepEqual(updates, [0.05]);
  assert.equal(renders.length, 2);

  game.resume();
  currentTime = 1540;
  scheduledCallback(1540);
  assert.equal(updates.length, 2);

  game.stop();
  assert.equal(game.isRunning, false);
  assert.equal(cancelledId, 4);
});

test("StorageManager persists settings and run snapshots cleanly", () => {
  const storage = new StorageManager();
  assert.deepEqual(storage.loadSettings(), DEFAULT_SETTINGS);
  assert.equal(storage.hasSavedRun(), false);

  storage.saveSettings({ muted: true, quality: "balanced" });
  const loadedSettings = storage.loadSettings();
  assert.equal(loadedSettings.muted, true);
  assert.equal(loadedSettings.quality, "balanced");

  storage.saveRun({ distanceTravelled: 420, sailAngle: 15, energy: 70 });
  assert.equal(storage.hasSavedRun(), true);
  assert.equal(storage.loadSave().distanceTravelled, 420);

  storage.clearSave();
  assert.equal(storage.hasSavedRun(), false);
});

test("AudioManager handles mute toggling and safe fallback when Web Audio is unavailable", () => {
  const audio = new AudioManager({ createContext: () => null });
  assert.equal(audio.unlock(), false);
  assert.equal(audio.settings.muted, false);
  assert.equal(audio.toggleMute(), true);
  assert.equal(audio.toggleMute(), false);
  audio.playUiClick();
  audio.playPauseToggle(true);
  audio.playObjectiveComplete();
  audio.destroy();
});

test("SpaceScene, GalaxyBackdrop, Starfield, and DistantPlanets update and render cleanly", () => {
  const ctx = createMockContext();
  const viewport = { width: 1280, height: 720, dpr: 1, scale: 1 };
  const scene = new SpaceScene();

  scene.init({});
  scene.resize(viewport);
  scene.applySettings({ quality: "high", reducedMotion: false });

  const initialRot = scene.galaxy.rotation;
  scene.update(0.1, {
    input: { pointer: { normalizedX: 0.25, normalizedY: -0.2, active: true } },
  });
  assert.ok(scene.galaxy.rotation > initialRot);

  scene.render(ctx, viewport);
  assert.ok(ctx.calls.some((c) => c[0] === "fillRect"));
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "ellipse"));

  // Reduced motion freezes galaxy orbital rotation.
  scene.applySettings({ reducedMotion: true });
  const frozenRot = scene.galaxy.rotation;
  scene.update(0.1, {});
  assert.equal(scene.galaxy.rotation, frozenRot);

  const mobileVp = { width: 390, height: 844, dpr: 2, scale: 0.54 };
  const galaxy = new GalaxyBackdrop();
  const starfield = new Starfield();
  const planets = new DistantPlanets();
  starfield.resize(mobileVp);
  planets.resize(mobileVp);
  galaxy.update(0.016);
  starfield.update(0.016);
  planets.update(0.016);
  galaxy.render(ctx, mobileVp);
  starfield.render(ctx, mobileVp);
  planets.render(ctx, mobileVp);
});

test("GameplayScene updates sail angle, energy, distance, objectives, and emits HUD telemetry", () => {
  const events = new EventBus();
  const seenHud = [];
  const seenObjectives = [];
  events.on("hud:update", (payload) => seenHud.push(payload));
  events.on("objective:completed", (payload) => seenObjectives.push(payload));

  const scene = new GameplayScene();
  scene.init({ events });
  scene.enter({ reset: true });
  assert.equal(seenHud.length, 1);

  scene.setTouchSteer(1);
  scene.setTouchBoost(true);
  const startDistance = scene.distanceTravelled;
  const startEnergy = scene.energy;
  const startRotation = scene.ship.rotation;

  scene.update(0.2, { input: null });
  assert.ok(scene.ship.rotation > startRotation);
  assert.ok(scene.distanceTravelled > startDistance);
  assert.ok(scene.energy < startEnergy);

  // Reaching objective threshold advances objectiveIndex and emits objective:completed.
  scene.setTouchBoost(false);
  scene.distanceTravelled = OBJECTIVES[0].targetKm + 10;
  scene.update(0.1, { input: null });
  assert.equal(scene.objectiveIndex, 1);
  assert.equal(seenObjectives.length, 1);

  const ctx = createMockContext();
  scene.render(ctx, { width: 1280, height: 720 });
  assert.ok(ctx.calls.some((c) => c[0] === "quadraticCurveTo"));
});
