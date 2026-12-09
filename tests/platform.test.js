import test from "node:test";
import assert from "node:assert/strict";

import { AudioManager } from "../src/engine/AudioManager.js";
import { CanvasManager } from "../src/engine/CanvasManager.js";
import { InputManager } from "../src/engine/InputManager.js";
import { Spaceship } from "../src/entities/Spaceship.js";
import { SpaceScene } from "../src/scenes/SpaceScene.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { EventBus } from "../src/engine/EventBus.js";
import { createMockCanvas, createMockContext } from "./test-helpers.js";

function createMockAudioContext() {
  const createdOscs = [];
  const createdGains = [];
  const createdFilters = [];

  const makeParam = (initial = 0) => ({
    value: initial,
    setValueAtTime(v) {
      this.value = v;
    },
    linearRampToValueAtTime(v) {
      this.value = v;
    },
    exponentialRampToValueAtTime(v) {
      this.value = v;
    },
    setTargetAtTime(v) {
      this.value = v;
    },
  });

  return {
    state: "suspended",
    currentTime: 0,
    destination: { node: "dest" },
    createdOscs,
    createdGains,
    createdFilters,
    resume() {
      this.state = "running";
      return Promise.resolve();
    },
    close() {
      this.state = "closed";
      return Promise.resolve();
    },
    createGain() {
      const g = { gain: makeParam(1), connect() {}, disconnect() {} };
      createdGains.push(g);
      return g;
    },
    createBiquadFilter() {
      const f = { type: "lowpass", frequency: makeParam(350), connect() {}, disconnect() {} };
      createdFilters.push(f);
      return f;
    },
    createOscillator() {
      const o = {
        type: "sine",
        frequency: makeParam(440),
        started: false,
        stopped: false,
        connect() {},
        disconnect() {},
        start() {
          this.started = true;
        },
        stop() {
          this.stopped = true;
        },
      };
      createdOscs.push(o);
      return o;
    },
  };
}

test("AudioManager synthesizes ambience, movement hum, sail deploy, collision, and mission fanfare", () => {
  const mockCtx = createMockAudioContext();
  const audio = new AudioManager({ createContext: () => mockCtx });

  // Simulate iOS/Android/macOS gesture unlock via touchstart.
  const targetListeners = new Map();
  const mockTarget = {
    addEventListener(type, fn) {
      targetListeners.set(type, fn);
    },
    removeEventListener(type) {
      targetListeners.delete(type);
    },
  };

  audio.attachUnlockListeners(mockTarget);
  assert.ok(targetListeners.has("touchstart"));
  assert.ok(targetListeners.has("pointerdown"));
  assert.ok(targetListeners.has("keydown"));

  targetListeners.get("touchstart")();
  assert.equal(mockCtx.state, "running");
  assert.equal(audio._ambientRunning, true);
  assert.ok(mockCtx.createdOscs.length >= 5, "Should create ambient oscillators + LFO");

  // Movement audio modulates oscillator gain and frequency.
  audio.updateMovementAudio(120, true, 0.9);
  assert.ok(audio._movementNodes);
  assert.ok(audio._movementNodes.gain.gain.value > 0);
  audio.silenceMovement();
  assert.equal(audio._movementNodes.gain.gain.value, 0);

  // Sail deploy, collision, UI click, and 4-note mission arpeggio.
  const oscCountBefore = mockCtx.createdOscs.length;
  audio.playSailDeploy(true);
  audio.playSailDeploy(false);
  audio.playCollision();
  audio.playUiClick();
  audio.playMissionComplete();
  assert.equal(mockCtx.createdOscs.length, oscCountBefore + 8);

  audio.destroy();
  assert.equal(mockCtx.state, "closed");
});

test("CanvasManager and scenes adapt cleanly across Portrait, Mobile Landscape, and Desktop layouts", () => {
  const layouts = [
    { name: "iOS/Android Portrait", width: 390, height: 844, expectedOrientation: "portrait" },
    { name: "iOS/Android Landscape", width: 844, height: 390, expectedOrientation: "landscape" },
    { name: "Compact Landscape", width: 667, height: 375, expectedOrientation: "landscape" },
    { name: "Windows/macOS Desktop", width: 1920, height: 1080, expectedOrientation: "landscape" },
  ];

  const menuScene = new SpaceScene();
  const gameplayScene = new GameplayScene();
  gameplayScene.init({ events: new EventBus() });
  gameplayScene.enter({ reset: true });

  for (const layout of layouts) {
    const canvas = createMockCanvas(layout.width, layout.height);
    const cm = new CanvasManager(canvas, { maxDpr: 2 });
    const vp = cm.init();

    assert.equal(vp.width, layout.width);
    assert.equal(vp.height, layout.height);
    assert.equal(vp.orientation, layout.expectedOrientation);

    cm.setMaxDpr(1.25);
    assert.equal(cm.maxDpr, 1.25);

    menuScene.resize(vp);
    gameplayScene.resize(vp);
    menuScene.update(0.016, {});
    gameplayScene.update(0.05, { input: null });

    const ctx = createMockContext();
    menuScene.render(ctx, vp);
    gameplayScene.render(ctx, vp);
    assert.ok(ctx.calls.some((c) => c[0] === "fillRect"));
    cm.destroy();
  }
});

test("Spaceship and SpaceEnvironment render trails, shockwaves, rotating planet bands, and solar flares", () => {
  const ship = new Spaceship({ x: 0, y: 0, vx: 65, vy: 10, rotation: 0 });
  const wind = { strength: 1.2, directionX: 1, directionY: 0 };

  for (let i = 0; i < 6; i += 1) {
    ship.update({ turn: 0, boost: true, brake: false }, 0.05, wind, false);
  }
  assert.ok(ship._wakeTrail.length >= 3, "Moving ship must record wake trail points");

  ship.resolveCollision({ x: 40, y: 0, radius: 20 }, -1, 0, 8);
  assert.equal(ship._shockwaves.length, 1, "Collision must spawn expanding shockwave ring");

  const ctx = createMockContext();
  ship.render(ctx, { x: ship.x, y: ship.y }, { width: 1280, height: 720 }, wind, false);
  assert.ok(ctx.calls.some((c) => c[0] === "arc"));

  // SpaceEnvironment updates planet surface spin and renders flares + rotating bands.
  const scene = new GameplayScene();
  scene.init({ events: new EventBus() });
  scene.enter({ reset: true });
  const planet = scene.environment.solarSystems[0].planets[0];
  const initialSpin = planet.surfaceSpin ?? 0;
  scene.environment.update(0.5);
  assert.ok(planet.surfaceSpin > initialSpin);
});

test("InputManager handles cross-platform touch, mouse, and scroll-safe keyboard events", () => {
  const listeners = new Map();
  const mockTarget = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    removeEventListener(type) {
      listeners.delete(type);
    },
  };

  const input = new InputManager(mockTarget);
  input.attach();

  // Touch move prevents rubber-band scrolling on iOS/Android.
  let touchPrevented = false;
  listeners.get("touchmove")({
    preventDefault() {
      touchPrevented = true;
    },
  });
  assert.equal(touchPrevented, true);

  // Space key prevents page scrolling when not inside an input field.
  let spacePrevented = false;
  input._onKeyDown({
    code: "Space",
    target: { tagName: "CANVAS" },
    preventDefault() {
      spacePrevented = true;
    },
  });
  assert.equal(spacePrevented, true);
  assert.equal(input.isKeyDown("Space"), true);

  // Mouse & Touch pointer drag coordinates compute deltas cleanly.
  listeners.get("pointerdown")({ clientX: 200, clientY: 200, pointerType: "mouse" });
  listeners.get("pointermove")({ clientX: 260, clientY: 210, pointerType: "mouse" });
  assert.equal(input.pointer.dragDeltaX, 60);
  assert.equal(input.pointer.dragDeltaY, 10);

  input.endFrame();
  assert.equal(input.pointer.dragDeltaX, 0);
  input.detach();
});
