# Solar Sail — Phase 7: Sail Management & Upgrades

HTML5 Canvas space-themed game engine, solar sailing physics, explorable 2D space environment, solar wind navigation, and sail management/upgrade system for **Solar Sail**.

## Project Structure

- `index.html` — Root HTML5 document hosting the canvas, Main Menu, Gameplay HUD, Pause Screen, Sail Hangar, How to Play, and Settings modals.
- `styles/main.css` — Responsive glassmorphic space UI, animated Solar Sail logo, and mobile/desktop breakpoints.
- `src/main.js` — Application bootstrapper wiring engine, storage, audio, scenes, and UI.
- `src/sail/SailSystem.js` — Sail materials (`Kapton Film`, `Aluminized Mylar`, `Carbon-Graphene Mesh`, `Photonic Crystal Array`), durability, damage/repair, folding, and physics upgrades (`Strength`, `Responsiveness`, `Efficiency`).
- `src/physics/SolarSailPhysics.js` — Specular solar radiation pressure model coupled to sail material, upgrades, deployment, and integrity.
- `src/navigation/SolarWindNavigator.js` — Target destinations, route navigation markers, and optimal sail trim calculator.
- `src/engine/` — Core reusable systems (`Game`, `CanvasManager`, `EventBus`, `InputManager`, `SceneManager`, `StorageManager`, `AudioManager`).
- `src/entities/` — `Spaceship` entity with momentum, inertia, solar pressure wave visualization, direction indicators, and collision damage.
- `src/world/` — Explorable `SpaceEnvironment`, `Starfield`, `DistantPlanets`, `GalaxyBackdrop`, `AsteroidField`, and `NavigationBeacons`.
- `src/scenes/` — `SpaceScene` and `GameplayScene`.
- `src/ui/` — Modular UI controllers (`UIManager`, `MainMenuUI`, `GameplayHudUI`, `PauseMenuUI`, `SailManagerUI`, `ModalManager`).
- `src/utils/math.js` — Math helpers and deterministic Mulberry32 PRNG.

## Controls

- **Desktop**: `A`/`D` or `←`/`→` rotate spacecraft, `Mouse` aim/drag/wheel or `Q`/`E` adjust solar sail angle, `W`/`↑`/`Space` solar concentrator overdrive, `S`/`↓` brake, `F` fold/deploy sail, `R` field repair, `U` sail hangar, `P`/`Esc` pause.
- **Mobile**: On-screen `Turn`, `Brake`, and `Boost` buttons, drag-based sail rotation, plus HUD `Fold`, `Repair`, and `Sail` buttons.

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
