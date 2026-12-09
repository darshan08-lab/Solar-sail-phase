import { Game } from "./engine/Game.js";
import { SpaceScene } from "./scenes/SpaceScene.js";
import { HudOverlay } from "./ui/HudOverlay.js";

/**
 * Bootstrap and launch the Solar Sail game.
 * @returns {{ game: Game, hud: HudOverlay } | null}
 */
export function bootstrapGame() {
  const canvas = document.getElementById("game-canvas");
  const container = document.getElementById("game-container");

  if (!canvas) {
    throw new Error("Could not find #game-canvas element.");
  }

  const game = new Game({ canvas, container });
  const hud = new HudOverlay({ game });

  game.registerScene("space", new SpaceScene());
  hud.init();
  game.start("space");

  return { game, hud };
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => bootstrapGame(), {
      once: true,
    });
  } else {
    bootstrapGame();
  }
}
