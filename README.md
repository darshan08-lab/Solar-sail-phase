# Solar Sail — Phase 2: Main Menu & UI

HTML5 Canvas space-themed game engine, animated Main Menu, Gameplay HUD, Pause/Resume screens, and audio/settings persistence for **Solar Sail**.

## Project Structure

- `index.html` — Root HTML5 document hosting the canvas, Main Menu, Gameplay HUD, Pause Screen, How to Play, and Settings modals.
- `styles/main.css` — Responsive glassmorphic space UI, animated Solar Sail logo, and mobile/desktop breakpoints.
- `src/main.js` — Application bootstrapper wiring engine, storage, audio, scenes, and UI.
- `src/engine/` — Core reusable systems (`Game`, `CanvasManager`, `EventBus`, `InputManager`, `SceneManager`, `StorageManager`, `AudioManager`).
- `src/world/` — Procedural canvas backgrounds (`GalaxyBackdrop`, `Starfield`, `DistantPlanets`).
- `src/scenes/` — `SpaceScene` (animated galaxy menu backdrop) and `GameplayScene` (Solar Sail vessel, solar wind, flight telemetry, and objectives).
- `src/ui/` — Modular UI controllers (`UIManager`, `MainMenuUI`, `GameplayHudUI`, `PauseMenuUI`, `ModalManager`).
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
