# Solar Sail — Phase 3: Spaceship & Controls

HTML5 Canvas space-themed game engine, animated Main Menu, Gameplay HUD, Pause/Resume screens, and controllable Solar Sail spacecraft for **Solar Sail**.

## Project Structure

- `index.html` — Root HTML5 document hosting the canvas, Main Menu, Gameplay HUD, Pause Screen, How to Play, and Settings modals.
- `styles/main.css` — Responsive glassmorphic space UI, animated Solar Sail logo, and mobile/desktop breakpoints.
- `src/main.js` — Application bootstrapper wiring engine, storage, audio, scenes, and UI.
- `src/engine/` — Core reusable systems (`Game`, `CanvasManager`, `EventBus`, `InputManager`, `SceneManager`, `StorageManager`, `AudioManager`).
- `src/entities/` — `Spaceship` entity with physics, sail billow animations, direction indicators, and collision response.
- `src/world/` — Procedural canvas backgrounds (`GalaxyBackdrop`, `Starfield`, `DistantPlanets`, `AsteroidField`).
- `src/scenes/` — `SpaceScene` (animated galaxy menu backdrop) and `GameplayScene` (2D world-space camera follow, desktop/mobile controls, solar wind, and asteroid collisions).
- `src/ui/` — Modular UI controllers (`UIManager`, `MainMenuUI`, `GameplayHudUI`, `PauseMenuUI`, `ModalManager`).
- `src/utils/math.js` — Math helpers and deterministic Mulberry32 PRNG.

## Controls

- **Desktop**: `A`/`D` or `←`/`→` rotate ship, `W`/`↑`/`Space` boost, `S`/`↓` brake, `Mouse` aim/drag/wheel or `Q`/`E` rotate solar sail, `P`/`Esc` pause.
- **Mobile**: On-screen `Turn`, `Brake`, and `Boost` buttons plus drag-based sail rotation across the canvas.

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
