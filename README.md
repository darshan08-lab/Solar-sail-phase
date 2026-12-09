# Solar Sail — Phase 14: Audio & Cross-Platform Optimization

HTML5 Canvas space-themed game engine, solar sailing physics, explorable 2D space environment, solar wind navigation, sail upgrades, obstacles, missions, ship damage/repair, resources/progression, 8-level campaign, procedural Web Audio, and cross-platform optimization for **Solar Sail**.

## Cross-Platform Support

- **iOS & Android**: Touch drag sail rotation, multi-button touch flight bar, portrait & compact landscape responsive HUD layouts, safe-area insets, scroll/bounce lock (`overscroll-behavior: none`, `touchmove` prevention), and automatic gesture audio unlock.
- **Windows & macOS**: Full `WASD` / `Arrow` keyboard, mouse aim/drag/wheel, scroll-safe key handling, adaptive DPR scaling (`2x` High / `1.25x` Balanced), and Web Audio soundscape.

## Project Structure

- `index.html` — Root HTML5 document with mobile viewport meta, canvas, menus, HUD, and modals.
- `styles/main.css` — Responsive glassmorphic space UI with portrait & mobile-landscape optimizations.
- `src/main.js` — Application bootstrapper wiring engine, storage, audio, scenes, and UI.
- `src/levels/LevelSystem.js` — 8 playable levels with difficulty scaling, completion conditions, rewards, and unlocks.
- `src/progression/ProgressionSystem.js` — 5-resource inventory, Ship Improvements, resource-funded upgrades/repairs, XP & Pilot Ranks.
- `src/ship/DamageSystem.js` — Subsystem failure detection, physics degradation, repair kits, and drydock station repairs.
- `src/missions/MissionSystem.js` — 6-mission progression, orbital space stations, research data probes, checkpoint gates, and rewards.
- `src/sail/SailSystem.js` — Sail materials, durability, damage/repair, folding, and physics upgrades.
- `src/physics/SolarSailPhysics.js` — Specular solar radiation pressure model.
- `src/navigation/SolarWindNavigator.js` — Target destinations, route markers, and optimal sail trim solver.
- `src/engine/` — Core systems (`Game`, `CanvasManager`, `EventBus`, `InputManager`, `SceneManager`, `StorageManager`, `AudioManager`).
- `src/entities/` — `Spaceship` entity with wake trails, collision shockwaves, impact sparks, subsystem fault penalties, and direction indicators.
- `src/world/` — `SpaceEnvironment` (planet band rotations, solar flares, breathing nebulae, wind zones, boundaries), `SpaceHazards`, `SpaceConditions`, `RepairStations`, `AsteroidField`, `Starfield`, `DistantPlanets`, `GalaxyBackdrop`, and `NavigationBeacons`.
- `src/scenes/` — `SpaceScene` and `GameplayScene`.
- `src/ui/` — Modular UI controllers (`UIManager`, `MainMenuUI`, `GameplayHudUI`, `PauseMenuUI`, `SailManagerUI`, `MissionsModalUI`, `ProgressionModalUI`, `LevelSelectUI`, `ModalManager`).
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
