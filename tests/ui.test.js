import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Game } from "../src/engine/Game.js";
import { StorageManager } from "../src/engine/StorageManager.js";
import { AudioManager } from "../src/engine/AudioManager.js";
import { SpaceScene } from "../src/scenes/SpaceScene.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { UIManager } from "../src/ui/UIManager.js";
import { createMockCanvas } from "./test-helpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function createMockElement(id, extra = {}) {
  const listeners = new Map();
  const el = {
    id,
    hidden: false,
    disabled: false,
    textContent: "",
    value: "",
    checked: false,
    dataset: {},
    style: {},
    attributes: {},
    _soundLabel: null,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, event = {}) {
      const payload = { target: el, preventDefault() {}, ...event };
      for (const fn of listeners.get(type) ?? []) {
        fn(payload);
      }
    },
    setAttribute(name, val) {
      this.attributes[name] = String(val);
    },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    querySelector(selector) {
      if (selector === ".sound-label") {
        return this._soundLabel;
      }
      return null;
    },
    ...extra,
  };
  return el;
}

function createMockDomEnv() {
  const ids = [
    "main-menu",
    "btn-play",
    "btn-continue",
    "continue-meta",
    "btn-menu-levels",
    "btn-how-to-play",
    "btn-settings",
    "btn-menu-sound",
    "gameplay-hud",
    "btn-hud-pause",
    "btn-hud-sound",
    "btn-hud-hangar",
    "btn-hud-inventory",
    "btn-hud-levels",
    "btn-hud-missions",
    "hud-level-badge",
    "btn-hud-fold",
    "btn-hud-repair",
    "btn-hud-kit",
    "hud-kits-count",
    "hud-speed",
    "hud-speed-bar",
    "hud-sail-angle",
    "hud-sail-needle",
    "hud-recommended-sail",
    "hud-durability",
    "hud-durability-bar",
    "hud-sail-state",
    "hud-wind",
    "hud-wind-bar",
    "hud-wind-arrow",
    "hud-efficiency",
    "hud-energy",
    "hud-energy-bar",
    "hud-hull",
    "hud-hull-bar",
    "hud-distance",
    "hud-region",
    "hud-hazard-alert",
    "hud-system-faults",
    "hud-condition-alert",
    "hud-boundary-alert",
    "hud-objective-title",
    "hud-objective-target",
    "hud-objective-bar",
    "hud-mission-title",
    "hud-mission-progress",
    "hud-mission-bar",
    "hud-mission-toast",
    "hud-destination",
    "hud-tacking-mode",
    "touch-controls",
    "btn-steer-left",
    "btn-brake",
    "btn-steer-right",
    "btn-boost",
    "pause-screen",
    "btn-resume",
    "btn-pause-hangar",
    "btn-pause-settings",
    "btn-pause-how-to-play",
    "btn-pause-sound",
    "btn-restart",
    "btn-main-menu",
    "pause-summary-distance",
    "pause-summary-speed",
    "pause-summary-objective",
    "how-to-play-modal",
    "btn-close-how-to-play",
    "settings-modal",
    "btn-close-settings",
    "btn-reset-settings",
    "setting-master-volume",
    "setting-master-value",
    "setting-music-volume",
    "setting-music-value",
    "setting-sfx-volume",
    "setting-sfx-value",
    "setting-muted",
    "setting-quality",
    "setting-reduced-motion",
    "setting-touch-controls",
    "sail-hangar-modal",
    "btn-close-hangar",
    "hangar-credits",
    "hangar-material-name",
    "hangar-durability",
    "hangar-durability-bar",
    "btn-hangar-fold",
    "btn-hangar-repair",
    "btn-hangar-use-kit",
    "hangar-system-status",
    "hangar-sail-angle",
    "hangar-sail-angle-value",
    "btn-material-kapton",
    "btn-material-mylar",
    "btn-material-graphene",
    "btn-material-photonic",
    "btn-upgrade-strength",
    "btn-upgrade-responsiveness",
    "btn-upgrade-efficiency",
    "upgrade-strength-level",
    "upgrade-responsiveness-level",
    "upgrade-efficiency-level",
    "missions-modal",
    "btn-close-missions",
    "missions-list",
    "missions-completed-summary",
    "inventory-modal",
    "btn-close-inventory",
    "prog-rank",
    "prog-xp",
    "prog-xp-bar",
    "prog-stats-summary",
    "inv-solar-energy",
    "inv-metal",
    "inv-research",
    "inv-repair-mat",
    "inv-nav-comp",
    "btn-resource-repair",
    "btn-craft-repair-kit",
    "btn-resource-sail-upgrade",
    "resource-sail-level",
    "btn-ship-upgrade-hull",
    "btn-ship-upgrade-capacitor",
    "btn-ship-upgrade-thruster",
    "ship-hull-level",
    "ship-capacitor-level",
    "ship-thruster-level",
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
    "btn-level-0",
    "btn-level-1",
    "btn-level-2",
    "btn-level-3",
    "btn-level-4",
    "btn-level-5",
    "btn-level-6",
    "btn-level-7",
    "btn-level-8",
    "btn-level-9",
    "btn-level-10",
    "btn-level-11",
    "btn-level-12",
    "btn-level-13",
    "btn-level-14",
    "btn-level-15",
    "btn-level-16",
    "btn-level-17",
    "btn-level-18",
    "btn-level-19",
    "btn-level-20",
    "btn-level-21",
    "btn-level-22",
    "level-status-0",
    "level-status-1",
    "level-status-2",
    "level-status-3",
    "level-status-4",
    "level-status-5",
    "level-status-6",
    "level-status-7",
    "level-status-8",
    "level-status-9",
    "level-status-10",
    "level-status-11",
    "level-status-12",
    "level-status-13",
    "level-status-14",
    "level-status-15",
    "level-status-16",
    "level-status-17",
    "level-status-18",
    "level-status-19",
    "level-status-20",
    "level-status-21",
    "level-status-22",
    "game-over-modal",
    "gameover-title",
    "gameover-reason",
    "gameover-stats",
    "btn-gameover-retry",
    "btn-gameover-menu",
  ];

  const elements = new Map();
  for (const id of ids) {
    const soundLabel = id.endsWith("sound") ? { textContent: "" } : null;
    elements.set(id, createMockElement(id, { _soundLabel: soundLabel }));
  }

  const winListeners = new Map();
  const win = {
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
    dispatchKey(code) {
      for (const fn of winListeners.get("keydown") ?? []) {
        fn({ code, repeat: false });
      }
    },
  };

  const doc = {
    documentElement: { dataset: {} },
    getElementById(id) {
      return elements.get(id) ?? null;
    },
  };

  return { doc, win, elements };
}

test("index.html contains all required DOM element IDs for Menu, HUD, Pause, and Modals", () => {
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  const requiredIds = [
    "game-container",
    "game-canvas",
    "main-menu",
    "btn-play",
    "btn-continue",
    "continue-meta",
    "btn-menu-levels",
    "btn-how-to-play",
    "btn-settings",
    "btn-menu-sound",
    "gameplay-hud",
    "btn-hud-pause",
    "btn-hud-sound",
    "btn-hud-hangar",
    "btn-hud-inventory",
    "btn-hud-levels",
    "btn-hud-missions",
    "hud-level-badge",
    "btn-hud-fold",
    "btn-hud-repair",
    "btn-hud-kit",
    "hud-kits-count",
    "hud-speed",
    "hud-speed-bar",
    "hud-sail-angle",
    "hud-sail-needle",
    "hud-recommended-sail",
    "hud-durability",
    "hud-durability-bar",
    "hud-sail-state",
    "hud-wind",
    "hud-wind-bar",
    "hud-wind-arrow",
    "hud-efficiency",
    "hud-energy",
    "hud-energy-bar",
    "hud-hull",
    "hud-hull-bar",
    "hud-distance",
    "hud-region",
    "hud-hazard-alert",
    "hud-system-faults",
    "hud-condition-alert",
    "hud-boundary-alert",
    "hud-objective-title",
    "hud-objective-target",
    "hud-objective-bar",
    "hud-mission-title",
    "hud-mission-progress",
    "hud-mission-bar",
    "hud-mission-toast",
    "hud-destination",
    "hud-tacking-mode",
    "touch-controls",
    "btn-steer-left",
    "btn-brake",
    "btn-steer-right",
    "btn-boost",
    "pause-screen",
    "btn-resume",
    "btn-pause-hangar",
    "btn-pause-settings",
    "btn-pause-how-to-play",
    "btn-pause-sound",
    "btn-restart",
    "btn-main-menu",
    "pause-summary-distance",
    "pause-summary-speed",
    "pause-summary-objective",
    "how-to-play-modal",
    "btn-close-how-to-play",
    "settings-modal",
    "btn-close-settings",
    "btn-reset-settings",
    "setting-master-volume",
    "setting-music-volume",
    "setting-sfx-volume",
    "setting-muted",
    "setting-quality",
    "setting-reduced-motion",
    "setting-touch-controls",
    "sail-hangar-modal",
    "btn-close-hangar",
    "hangar-credits",
    "hangar-material-name",
    "hangar-durability",
    "hangar-durability-bar",
    "btn-hangar-fold",
    "btn-hangar-repair",
    "btn-hangar-use-kit",
    "hangar-system-status",
    "hangar-sail-angle",
    "hangar-sail-angle-value",
    "btn-material-kapton",
    "btn-material-mylar",
    "btn-material-graphene",
    "btn-material-photonic",
    "btn-upgrade-strength",
    "btn-upgrade-responsiveness",
    "btn-upgrade-efficiency",
    "upgrade-strength-level",
    "upgrade-responsiveness-level",
    "upgrade-efficiency-level",
    "missions-modal",
    "btn-close-missions",
    "missions-list",
    "missions-completed-summary",
    "inventory-modal",
    "btn-close-inventory",
    "prog-rank",
    "prog-xp",
    "prog-xp-bar",
    "prog-stats-summary",
    "inv-solar-energy",
    "inv-metal",
    "inv-research",
    "inv-repair-mat",
    "inv-nav-comp",
    "btn-resource-repair",
    "btn-craft-repair-kit",
    "btn-resource-sail-upgrade",
    "resource-sail-level",
    "btn-ship-upgrade-hull",
    "btn-ship-upgrade-capacitor",
    "btn-ship-upgrade-thruster",
    "ship-hull-level",
    "ship-capacitor-level",
    "ship-thruster-level",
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
    "btn-level-0",
    "btn-level-1",
    "btn-level-2",
    "btn-level-3",
    "btn-level-4",
    "btn-level-5",
    "btn-level-6",
    "btn-level-7",
    "btn-level-8",
    "btn-level-9",
    "btn-level-10",
    "btn-level-11",
    "btn-level-12",
    "btn-level-13",
    "btn-level-14",
    "btn-level-15",
    "btn-level-16",
    "btn-level-17",
    "btn-level-18",
    "btn-level-19",
    "btn-level-20",
    "btn-level-21",
    "btn-level-22",
    "level-status-0",
    "level-status-1",
    "level-status-2",
    "level-status-3",
    "level-status-4",
    "level-status-5",
    "level-status-6",
    "level-status-7",
    "level-status-8",
    "level-status-9",
    "level-status-10",
    "level-status-11",
    "level-status-12",
    "level-status-13",
    "level-status-14",
    "level-status-15",
    "level-status-16",
    "level-status-17",
    "level-status-18",
    "level-status-19",
    "level-status-20",
    "level-status-21",
    "level-status-22",
    "game-over-modal",
    "gameover-title",
    "gameover-reason",
    "gameover-stats",
    "btn-gameover-retry",
    "btn-gameover-menu",
  ];

  for (const id of requiredIds) {
    assert.ok(
      html.includes(`id="${id}"`),
      `Missing id="${id}" in index.html`
    );
  }
});

test("UIManager wires Main Menu, Gameplay HUD, Pause/Resume, Modals, Sound, and Continue flow", () => {
  const { doc, win, elements } = createMockDomEnv();
  const canvas = createMockCanvas(1280, 720);
  const storage = new StorageManager();
  const audio = new AudioManager({
    settings: storage.loadSettings(),
    createContext: () => null,
  });

  const game = new Game({
    canvas,
    requestFrame: () => 1,
    cancelFrame: () => {},
  });
  const menuScene = new SpaceScene();
  const gameplayScene = new GameplayScene();
  game.registerScene("menu", menuScene);
  game.registerScene("gameplay", gameplayScene);

  const ui = new UIManager({
    game,
    storage,
    audio,
    menuScene,
    gameplayScene,
    doc,
    win,
  });

  ui.init();
  game.start("menu");

  // Initial Main Menu state: Continue disabled with no save.
  assert.equal(ui.mode, "menu");
  assert.equal(elements.get("main-menu").hidden, false);
  assert.equal(elements.get("gameplay-hud").hidden, true);
  assert.equal(elements.get("pause-screen").hidden, true);
  assert.equal(elements.get("btn-continue").disabled, true);

  // Open and close How to Play from Main Menu.
  elements.get("btn-how-to-play").dispatch("click");
  assert.equal(elements.get("how-to-play-modal").hidden, false);
  elements.get("btn-close-how-to-play").dispatch("click");
  assert.equal(elements.get("how-to-play-modal").hidden, true);

  // Open Settings, adjust volume + quality + reducedMotion + touchControls, and Reset Defaults.
  elements.get("btn-settings").dispatch("click");
  assert.equal(elements.get("settings-modal").hidden, false);

  const masterSlider = elements.get("setting-master-volume");
  masterSlider.value = "40";
  masterSlider.dispatch("input");
  assert.equal(storage.loadSettings().masterVolume, 0.4);
  assert.equal(elements.get("setting-master-value").textContent, "40%");

  const qualitySelect = elements.get("setting-quality");
  qualitySelect.value = "balanced";
  qualitySelect.dispatch("change");
  assert.equal(menuScene.galaxy.quality, "balanced");

  const reducedToggle = elements.get("setting-reduced-motion");
  reducedToggle.checked = true;
  reducedToggle.dispatch("change");
  assert.equal(doc.documentElement.dataset.reducedMotion, "true");

  const touchSelect = elements.get("setting-touch-controls");
  touchSelect.value = "on";
  touchSelect.dispatch("change");
  assert.equal(elements.get("touch-controls").dataset.mode, "on");

  elements.get("btn-reset-settings").dispatch("click");
  assert.equal(storage.loadSettings().masterVolume, 0.75);
  assert.equal(storage.loadSettings().quality, "high");

  // Escape closes active modal.
  win.dispatchKey("Escape");
  assert.equal(elements.get("settings-modal").hidden, true);

  // Toggle sound from Main Menu and verify sync across Menu, HUD, and Pause buttons.
  elements.get("btn-menu-sound").dispatch("click");
  assert.equal(audio.settings.muted, true);
  assert.equal(elements.get("btn-menu-sound")._soundLabel.textContent, "Sound: Off");
  assert.equal(elements.get("btn-hud-sound")._soundLabel.textContent, "Muted");
  assert.equal(elements.get("btn-pause-sound").textContent, "Sound: Muted");

  // Play starts gameplay, activates Gameplay HUD, and populates all 6 HUD gauges.
  elements.get("btn-play").dispatch("click");
  assert.equal(ui.mode, "playing");
  assert.equal(game.scenes.currentName, "gameplay");
  assert.equal(elements.get("main-menu").hidden, true);
  assert.equal(elements.get("gameplay-hud").hidden, false);
  assert.ok(elements.get("hud-speed").textContent.includes("km/s"));
  assert.ok(elements.get("hud-sail-angle").textContent.includes("°"));
  assert.ok(elements.get("hud-recommended-sail").textContent.includes("Opt:"));
  assert.ok(elements.get("hud-destination").textContent.includes("Solis Relay Alpha"));
  assert.ok(elements.get("hud-tacking-mode").textContent.length > 0);
  assert.ok(elements.get("hud-wind").textContent.includes("mN/m²"));
  assert.ok(elements.get("hud-efficiency").textContent.includes("capture"));
  assert.ok(elements.get("hud-wind-arrow").style.transform.includes("deg"));
  assert.ok(elements.get("hud-energy").textContent.includes("%"));
  assert.ok(elements.get("hud-hull").textContent.includes("%"));
  assert.equal(elements.get("hud-hazard-alert").hidden, true);
  assert.equal(elements.get("hud-system-faults").hidden, true);
  assert.equal(elements.get("hud-condition-alert").hidden, true);
  assert.equal(elements.get("hud-kits-count").textContent, "1");
  assert.ok(elements.get("hud-distance").textContent.includes("km"));
  assert.equal(elements.get("hud-boundary-alert").hidden, true);
  assert.ok(elements.get("hud-region").textContent.length > 0);
  assert.equal(elements.get("hud-objective-title").textContent, "Catch the Solar Wind");
  assert.ok(elements.get("hud-mission-title").textContent.includes("Planetary Reconnaissance"));
  assert.equal(elements.get("hud-mission-toast").hidden, true);

  // Touch flight controls steer, boost, and brake live gameplay state.
  const preTouchRot = gameplayScene.ship.rotation;
  elements.get("btn-steer-right").dispatch("pointerdown");
  elements.get("btn-boost").dispatch("pointerdown");
  gameplayScene.update(0.25, {});
  assert.ok(gameplayScene.ship.rotation > preTouchRot);
  assert.ok(gameplayScene.distanceTravelled > 0);
  elements.get("btn-steer-right").dispatch("pointerup");
  elements.get("btn-boost").dispatch("pointerup");

  elements.get("btn-brake").dispatch("pointerdown");
  gameplayScene.update(0.05, {});
  assert.equal(gameplayScene.ship.isBraking, true);
  elements.get("btn-brake").dispatch("pointerup");

  // Fold/Deploy and Hangar UI interactions during gameplay.
  elements.get("btn-hud-fold").dispatch("click");
  assert.equal(gameplayScene.ship.sail.isDeployed, false);
  assert.equal(elements.get("hud-sail-state").textContent, "Folded");
  elements.get("btn-hud-fold").dispatch("click");
  assert.equal(gameplayScene.ship.sail.isDeployed, true);

  elements.get("btn-hud-hangar").dispatch("click");
  assert.equal(elements.get("sail-hangar-modal").hidden, false);
  assert.equal(game.isPaused, true);
  gameplayScene.ship.hull = 60;
  elements.get("btn-hangar-use-kit").dispatch("click");
  assert.equal(gameplayScene.ship.hull, 95);
  elements.get("btn-upgrade-efficiency").dispatch("click");
  assert.equal(gameplayScene.ship.sail.efficiencyLevel, 2);
  elements.get("btn-close-hangar").dispatch("click");
  assert.equal(elements.get("sail-hangar-modal").hidden, true);
  assert.equal(game.isPaused, false);

  // Open and close Missions modal via HUD button.
  elements.get("btn-hud-missions").dispatch("click");
  assert.equal(elements.get("missions-modal").hidden, false);
  assert.equal(game.isPaused, true);
  assert.equal(elements.get("missions-completed-summary").textContent, "0 / 6 Completed");
  elements.get("btn-close-missions").dispatch("click");
  assert.equal(elements.get("missions-modal").hidden, true);
  assert.equal(game.isPaused, false);

  // Open Resources & Progression modal, upgrade Reinforced Hull Plating, and close.
  elements.get("btn-hud-inventory").dispatch("click");
  assert.equal(elements.get("inventory-modal").hidden, false);
  assert.equal(game.isPaused, true);
  assert.equal(elements.get("inv-metal").textContent, "12");
  elements.get("btn-ship-upgrade-hull").dispatch("click");
  assert.equal(gameplayScene.ship.progression.shipUpgrades.hullLevel, 2);
  assert.equal(gameplayScene.ship.maxHull, 125);
  elements.get("btn-close-inventory").dispatch("click");
  assert.equal(elements.get("inventory-modal").hidden, true);
  assert.equal(game.isPaused, false);

  // Open Level Select from HUD, verify Level 1 unlocked and Level 2 locked initially.
  elements.get("btn-hud-levels").dispatch("click");
  assert.equal(elements.get("levels-modal").hidden, false);
  assert.equal(elements.get("btn-level-0").disabled, false);
  assert.equal(elements.get("btn-level-1").disabled, true);
  elements.get("btn-level-0").dispatch("click");
  assert.equal(elements.get("levels-modal").hidden, true);
  assert.equal(gameplayScene.levels.currentLevelIndex, 0);

  // Pause via HUD Pause button.
  elements.get("btn-hud-pause").dispatch("click");
  assert.equal(ui.mode, "paused");
  assert.equal(game.isPaused, true);
  assert.equal(elements.get("pause-screen").hidden, false);

  // Open Settings from Pause Screen, then close back to Pause Screen.
  elements.get("btn-pause-settings").dispatch("click");
  assert.equal(elements.get("pause-screen").hidden, true);
  assert.equal(elements.get("settings-modal").hidden, false);
  elements.get("btn-close-settings").dispatch("click");
  assert.equal(elements.get("pause-screen").hidden, false);

  // Resume via Pause Screen Resume button.
  elements.get("btn-resume").dispatch("click");
  assert.equal(ui.mode, "playing");
  assert.equal(game.isPaused, false);
  assert.equal(elements.get("pause-screen").hidden, true);

  // Pause via KeyP, test Restart, then Main Menu & Continue restoration.
  win.dispatchKey("KeyP");
  assert.equal(ui.mode, "paused");
  elements.get("btn-restart").dispatch("click");
  assert.equal(ui.mode, "playing");
  assert.equal(gameplayScene.distanceTravelled, 0);

  gameplayScene.update(0.5, {});
  const savedDistance = gameplayScene.distanceTravelled;
  assert.ok(savedDistance > 0);

  win.dispatchKey("Escape");
  assert.equal(ui.mode, "paused");
  elements.get("btn-main-menu").dispatch("click");

  assert.equal(ui.mode, "menu");
  assert.equal(game.scenes.currentName, "menu");
  assert.equal(elements.get("btn-continue").disabled, false);

  // Clicking Continue restores saved distance.
  gameplayScene.distanceTravelled = 0;
  elements.get("btn-continue").dispatch("click");
  assert.equal(ui.mode, "playing");
  assert.ok(Math.abs(gameplayScene.distanceTravelled - savedDistance) < 0.2);

  ui.destroy();
  game.stop();
});
