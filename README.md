# Solar Sail — Phase 5: Space Environment

HTML5 Canvas space-themed game engine, animated UI, solar sailing physics, and explorable 2D space environment for **Solar Sail**.

## Project Structure

- `index.html` — Root HTML5 document hosting the canvas, Main Menu, Gameplay HUD, Pause Screen, How to Play, and Settings modals.
- `styles/main.css` — Responsive glassmorphic space UI, animated Solar Sail logo, and mobile/desktop breakpoints.
- `src/main.js` — Application bootstrapper wiring engine, storage, audio, scenes, and UI.
- `src/physics/SolarSailPhysics.js` — Specular solar radiation pressure model (`cos^2(alpha)` sail-normal directional thrust + absorption).
- `src/engine/` — Core reusable systems (`Game`, `CanvasManager`, `EventBus`, `InputManager`, `SceneManager`, `StorageManager`, `AudioManager`).
- `src/entities/` — `Spaceship` entity with momentum, inertia, solar wind force integration, sail animations, direction indicators, and collision response.
- `src/world/` — Explorable `SpaceEnvironment` (distant galaxies, nebulae, solar systems, orbiting planets, space debris, wind regions, exploration boundaries), `Starfield`, `DistantPlanets`, `GalaxyBackdrop`, `AsteroidField`, and `NavigationBeacons`.
- `src/scenes/` — `SpaceScene` (menu backdrop) and `GameplayScene` (2D exploration, camera follow, parallax, and physics).
- `src/ui/` — Modular UI controllers (`UIManager`, `MainMenuUI`, `GameplayHudUI`, `PauseMenuUI`, `ModalManager`).
- `src/utils/math.js` — Math helpers and deterministic Mulberry32 PRNG.

## Controls

- **Desktop**: `A`/`D` or `←`/`→` rotate spacecraft, `Mouse` aim/drag/wheel or `Q`/`E` adjust solar sail angle, `W`/`↑`/`Space` solar concentrator overdrive, `S`/`↓` furl sail & magnetic brake, `P`/`Esc` pause.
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
