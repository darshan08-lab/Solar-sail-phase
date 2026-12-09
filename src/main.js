import { Game } from "./engine/Game.js";
import { StorageManager } from "./engine/StorageManager.js";
import { AudioManager } from "./engine/AudioManager.js";
import { SpaceScene } from "./scenes/SpaceScene.js";
import { GameplayScene } from "./scenes/GameplayScene.js";
import { UIManager } from "./ui/UIManager.js";

/**
 * Bootstrap and launch Solar Sail with Main Menu, Gameplay HUD, Pause, and Audio systems.
 * @returns {{ game: Game, storage: StorageManager, audio: AudioManager, ui: UIManager }}
 */
export function bootstrapGame() {
  const canvas = document.getElementById("game-canvas");
  const container = document.getElementById("game-container");

  if (!canvas) {
    throw new Error("Could not find #game-canvas element.");
  }

  const storage = new StorageManager();
  const initialSettings = storage.loadSettings();
  const audio = new AudioManager({ settings: initialSettings });

  const game = new Game({ canvas, container });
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
  });

  ui.init();
  game.start("menu");

  return { game, storage, audio, ui };
}

/**
 * Register the offline PWA service worker when running over HTTP(S).
 * @param {string} [scriptUrl="./sw.js"]
 * @returns {Promise<ServiceWorkerRegistration | null>}
 */
export async function registerServiceWorker(scriptUrl = "./sw.js") {
  if (
    typeof navigator === "undefined" ||
    !("serviceWorker" in navigator) ||
    typeof window === "undefined"
  ) {
    return null;
  }

  const protocol = window.location?.protocol || "";
  if (protocol !== "https:" && protocol !== "http:") {
    return null;
  }

  try {
    return await navigator.serviceWorker.register(scriptUrl);
  } catch {
    return null;
  }
}

if (typeof document !== "undefined") {
  const startApp = () => {
    bootstrapGame();
    registerServiceWorker();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startApp, {
      once: true,
    });
  } else {
    startApp();
  }
}
