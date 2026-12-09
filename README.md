# Solar Sail — Phase 1: Project Foundation

HTML5 Canvas foundation and reusable 2D game engine architecture for **Solar Sail**.

## Project Structure

- `index.html` — Root HTML5 document hosting the game canvas and minimal HUD overlay.
- `styles/main.css` — Full-viewport dark-space layout and responsive HUD styling.
- `src/main.js` — Application bootstrapper.
- `src/engine/Game.js` — Core `requestAnimationFrame` loop, clamped delta time, pause/resume, and FPS telemetry.
- `src/engine/CanvasManager.js` — Responsive viewport scaling and HiDPI (`devicePixelRatio`) canvas management.
- `src/engine/EventBus.js` — Publish/subscribe event bus for decoupled game systems.
- `src/engine/InputManager.js` — Keyboard and pointer input state tracking.
- `src/engine/SceneManager.js` — Scene registration and lifecycle coordinator.
- `src/world/Starfield.js` — Multi-layered parallax twinkling starfield.
- `src/world/DistantPlanets.js` — Procedural distant host star, nebula glow, ringed gas giant, and exoplanets.
- `src/scenes/SpaceScene.js` — Main Phase 1 deep-space scene.
- `src/ui/HudOverlay.js` — Minimal HUD controls (`H` toggles telemetry, `P` / `Esc` pauses).
- `src/utils/math.js` — Math helpers and deterministic Mulberry32 PRNG.

## Launch & Test

Start the local static server (zero external dependencies):

```bash
node scripts/serve.mjs
```

Then open `http://127.0.0.1:8080` in a browser.

Run automated tests:

```bash
node --test tests/*.test.js
```
