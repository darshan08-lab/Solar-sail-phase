import test from "node:test";
import assert from "node:assert/strict";

import { clamp, createSeededRng, lerp, remap, wrap } from "../src/utils/math.js";
import { EventBus } from "../src/engine/EventBus.js";
import { InputManager } from "../src/engine/InputManager.js";
import { SceneManager } from "../src/engine/SceneManager.js";
import { CanvasManager } from "../src/engine/CanvasManager.js";
import { Game } from "../src/engine/Game.js";
import { Starfield } from "../src/world/Starfield.js";
import { DistantPlanets } from "../src/world/DistantPlanets.js";
import { SpaceScene } from "../src/scenes/SpaceScene.js";
import { HudOverlay } from "../src/ui/HudOverlay.js";

function createMockGradient() {
  return {
    stops: [],
    addColorStop(offset, color) {
      this.stops.push({ offset, color });
    },
  };
}

function createMockContext() {
  const calls = [];
  return {
    calls,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    setTransform(...args) {
      calls.push(["setTransform", ...args]);
    },
    clearRect(...args) {
      calls.push(["clearRect", ...args]);
    },
    fillRect(...args) {
      calls.push(["fillRect", ...args]);
    },
    beginPath() {
      calls.push(["beginPath"]);
    },
    arc(...args) {
      calls.push(["arc", ...args]);
    },
    ellipse(...args) {
      calls.push(["ellipse", ...args]);
    },
    fill() {
      calls.push(["fill"]);
    },
    stroke() {
      calls.push(["stroke"]);
    },
    clip() {
      calls.push(["clip"]);
    },
    save() {
      calls.push(["save"]);
    },
    restore() {
      calls.push(["restore"]);
    },
    translate(...args) {
      calls.push(["translate", ...args]);
    },
    rotate(...args) {
      calls.push(["rotate", ...args]);
    },
    createLinearGradient() {
      return createMockGradient();
    },
    createRadialGradient() {
      return createMockGradient();
    },
  };
}

function createMockCanvas(width = 1024, height = 768) {
  const ctx = createMockContext();
  const listeners = new Map();
  return {
    width: 0,
    height: 0,
    style: {},
    parentElement: {
      getBoundingClientRect: () => ({ width, height }),
    },
    getContext(type) {
      return type === "2d" ? ctx : null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    _ctx: ctx,
  };
}

test("math utilities compute clamp, lerp, remap, wrap, and deterministic PRNG", () => {
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(lerp(10, 20, 0.25), 12.5);
  assert.equal(remap(5, 0, 10, 100, 200), 150);
  assert.equal(wrap(-0.25, 1), 0.75);

  const rngA = createSeededRng(12345);
  const rngB = createSeededRng(12345);
  assert.deepEqual(
    [rngA(), rngA(), rngA()],
    [rngB(), rngB(), rngB()]
  );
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
  assert.equal(typeof scheduledCallback, "function");

  // Simulate a huge 500ms frame gap; dt must clamp to 0.05s.
  currentTime = 1500;
  scheduledCallback(1500);
  assert.deepEqual(updates, [0.05]);
  assert.equal(renders.length, 1);

  // Pausing skips updates but continues rendering.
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

test("SpaceScene, Starfield, and DistantPlanets update and render cleanly", () => {
  const ctx = createMockContext();
  const viewport = { width: 1280, height: 720, dpr: 1, scale: 1 };
  const scene = new SpaceScene();

  scene.init({});
  scene.resize(viewport);

  const initialStarX = scene.starfield.layers[0].stars[0].nx;
  scene.update(0.1, {
    input: { pointer: { normalizedX: 0.25, normalizedY: -0.2, active: true } },
  });
  const updatedStarX = scene.starfield.layers[0].stars[0].nx;
  assert.notEqual(initialStarX, updatedStarX);

  scene.render(ctx, viewport);
  assert.ok(ctx.calls.some((c) => c[0] === "fillRect"));
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));
  assert.ok(ctx.calls.some((c) => c[0] === "ellipse"));

  // Standalone smoke checks for world layers across compact mobile viewport.
  const mobileVp = { width: 390, height: 844, dpr: 2, scale: 0.54 };
  const starfield = new Starfield();
  const planets = new DistantPlanets();
  starfield.resize(mobileVp);
  planets.resize(mobileVp);
  starfield.update(0.016);
  planets.update(0.016);
  starfield.render(ctx, mobileVp);
  planets.render(ctx, mobileVp);
});

test("HudOverlay binds to Game events, toggles telemetry, and reflects pause state", () => {
  const elements = {
    "telemetry-panel": { hidden: true },
    "telemetry-fps": { textContent: "" },
    "telemetry-viewport": { textContent: "" },
    "telemetry-dpr": { textContent: "" },
    "telemetry-state": { textContent: "" },
    "pause-banner": { hidden: true },
    "toggle-telemetry-btn": {
      listeners: new Map(),
      addEventListener(type, fn) {
        this.listeners.set(type, fn);
      },
    },
    "toggle-pause-btn": {
      textContent: "Pause",
      listeners: new Map(),
      addEventListener(type, fn) {
        this.listeners.set(type, fn);
      },
    },
  };
  const winListeners = new Map();
  const mockWin = {
    addEventListener(type, fn) {
      winListeners.set(type, fn);
    },
    removeEventListener(type) {
      winListeners.delete(type);
    },
  };
  const mockDoc = {
    getElementById(id) {
      return elements[id] ?? null;
    },
  };

  const canvas = createMockCanvas(1440, 900);
  const game = new Game({
    canvas,
    requestFrame: () => 1,
    cancelFrame: () => {},
  });
  game.registerScene("space", new SpaceScene());

  const hud = new HudOverlay({ game, doc: mockDoc, win: mockWin });
  hud.init();
  game.start("space");

  assert.equal(elements["telemetry-viewport"].textContent, "1440x900");
  assert.equal(elements["telemetry-dpr"].textContent, "1.00");

  winListeners.get("keydown")({ code: "KeyH", repeat: false });
  assert.equal(elements["telemetry-panel"].hidden, false);

  winListeners.get("keydown")({ code: "KeyP", repeat: false });
  assert.equal(game.isPaused, true);
  assert.equal(elements["pause-banner"].hidden, false);
  assert.equal(elements["toggle-pause-btn"].textContent, "Resume");
  assert.equal(elements["telemetry-state"].textContent, "Paused");

  hud.destroy();
  game.stop();
});
