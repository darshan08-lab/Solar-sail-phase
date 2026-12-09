import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { EventBus } from "../src/engine/EventBus.js";
import { StorageManager, DEFAULT_SETTINGS } from "../src/engine/StorageManager.js";
import { GameplayScene } from "../src/scenes/GameplayScene.js";
import { LevelSelectUI } from "../src/ui/LevelSelectUI.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function walkFiles(dirPath, collected = []) {
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, collected);
    } else {
      collected.push(fullPath);
    }
  }
  return collected;
}

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    _store: store,
  };
}

test("GameplayScene triggers recovery then emits game:over once reserves are exhausted, and resetRun clears game over", () => {
  const scene = new GameplayScene();
  const events = new EventBus();
  const recovered = [];
  const gameOvers = [];

  events.on("ship:recovered", (p) => recovered.push(p));
  events.on("game:over", (p) => gameOvers.push(p));

  scene.init({ events });
  scene.enter({ levelIndex: 0 });
  scene.ship.recoveryCount = 1;
  scene.ship.maxRecoveries = 2;

  // First fatal hit with 1 recovery remaining triggers emergency recovery
  scene.ship.hull = 0;
  scene.update(1 / 60, null);
  assert.equal(recovered.length, 1);
  assert.equal(scene.isGameOver, false);
  assert.ok(scene.ship.hull > 0);

  // Second fatal hit with recoveryCount === maxRecoveries triggers Game Over
  scene.ship.hull = 0;
  scene.update(1 / 60, null);
  assert.equal(scene.isGameOver, true);
  assert.equal(gameOvers.length, 1);
  assert.equal(gameOvers[0].levelName, "First Flight");

  // No duplicate emissions while already game over
  scene.update(1 / 60, null);
  assert.equal(gameOvers.length, 1);

  // Resetting run restores playable state
  scene.resetRun();
  assert.equal(scene.isGameOver, false);
  assert.equal(scene.ship.hull, scene.ship.maxHull);
});

test("Completing Level 8 emits campaign victory payload and LevelSelectUI renders Victory modal", () => {
  const scene = new GameplayScene();
  const events = new EventBus();
  const completions = [];
  events.on("level:completed", (payload) => completions.push(payload));

  scene.init({ events });
  scene.enter({ levelIndex: 7 });

  const level8 = scene.levels.getCurrentLevel();
  const target = level8.completion.targetPoint;
  scene.levels.levelDistanceKm = level8.completion.minDistanceKm + 50;
  scene.ship.x = target.x;
  scene.ship.y = target.y;

  scene.update(1 / 60, null);

  assert.equal(completions.length, 1);
  assert.equal(completions[0].isVictory, true);
  assert.equal(completions[0].unlockedNextIndex, null);
  assert.ok(typeof completions[0].rankName === "string");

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
  levelUi.openCompleteModal(completions[0]);

  assert.equal(mockEls.get("level-complete-modal").hidden, false);
  assert.match(mockEls.get("level-complete-title").textContent, /VICTORY.*Final Voyage Complete/i);
  assert.equal(mockEls.get("btn-next-level").hidden, true);
});

test("StorageManager persists and restores settings, run snapshots, and campaign unlocks", () => {
  const mockStorage = createMockStorage();
  const storage = new StorageManager(mockStorage);

  const savedSettings = storage.saveSettings({
    masterVolume: 0.42,
    muted: true,
    quality: "medium",
  });
  assert.equal(savedSettings.masterVolume, 0.42);
  assert.equal(savedSettings.muted, true);
  assert.deepEqual(storage.loadSettings(), {
    ...DEFAULT_SETTINGS,
    masterVolume: 0.42,
    muted: true,
    quality: "medium",
  });

  const scene = new GameplayScene();
  scene.init({ events: new EventBus() });
  scene.enter({ levelIndex: 2 });
  scene.distanceTravelled = 432.5;
  scene.ship.sail.credits = 215;

  const snapshot = scene.getSaveSnapshot();
  storage.saveRun(snapshot);
  assert.equal(storage.hasSavedRun(), true);

  const loaded = storage.loadSave();
  assert.equal(loaded.distanceTravelled, 432.5);
  assert.equal(loaded.levelIndex, 2);
  assert.equal(loaded.sail.credits, 215);

  storage.saveCampaign({
    unlockedLevelIndex: 4,
    completedLevelIds: ["first_flight", "solar_drift", "asteroid_passage", "wind_reversal"],
    currentLevelIndex: 4,
  });
  const campaign = storage.loadCampaign();
  assert.equal(campaign.unlockedLevelIndex, 4);
  assert.equal(campaign.completedLevelIds.length, 4);

  storage.clearSave();
  assert.equal(storage.hasSavedRun(), false);
});

test("PWA manifest, SVG icon, index.html links, and Service Worker precache cover all runtime assets", () => {
  const manifestPath = path.join(rootDir, "manifest.webmanifest");
  const iconPath = path.join(rootDir, "assets", "icons", "solar-sail-icon.svg");
  const indexPath = path.join(rootDir, "index.html");
  const swPath = path.join(rootDir, "sw.js");
  const readmePath = path.join(rootDir, "README.md");

  assert.ok(fs.existsSync(manifestPath), "manifest.webmanifest must exist");
  assert.ok(fs.existsSync(iconPath), "assets/icons/solar-sail-icon.svg must exist");
  assert.ok(fs.existsSync(swPath), "sw.js must exist");
  assert.ok(fs.existsSync(readmePath), "README.md must exist");

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.name, "Solar Sail");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./index.html");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 1);

  const iconSvg = fs.readFileSync(iconPath, "utf8");
  assert.match(iconSvg, /<svg\b/);

  const html = fs.readFileSync(indexPath, "utf8");
  assert.match(html, /rel="manifest"\s+href="\.\/manifest\.webmanifest"/);
  assert.match(html, /href="\.\/assets\/icons\/solar-sail-icon\.svg"/);

  const swSource = fs.readFileSync(swPath, "utf8");
  const match = swSource.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
  assert.ok(match, "sw.js must define PRECACHE_URLS");

  const precacheEntries = Array.from(match[1].matchAll(/"([^"]+)"/g)).map((m) => m[1]);
  assert.ok(precacheEntries.length >= 30);

  // Every precached URL maps to a real file (except root "./")
  for (const url of precacheEntries) {
    if (url === "./") continue;
    const diskPath = path.join(rootDir, url.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(diskPath), `Precached asset missing on disk: ${url}`);
  }

  // Every runtime source/style/asset file must be listed in PRECACHE_URLS
  const runtimeFiles = [
    ...walkFiles(path.join(rootDir, "src")),
    ...walkFiles(path.join(rootDir, "styles")),
    ...walkFiles(path.join(rootDir, "assets")),
  ].map((abs) => "./" + path.relative(rootDir, abs).replace(/\\/g, "/"));

  const precacheSet = new Set(precacheEntries);
  for (const rel of runtimeFiles) {
    assert.ok(precacheSet.has(rel), `Runtime file missing from sw.js PRECACHE_URLS: ${rel}`);
  }
});
