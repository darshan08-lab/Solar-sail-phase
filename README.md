# Solar Sail — Phase 13: Levels & Difficulty Progression

HTML5 Canvas space-themed game engine, solar sailing physics, explorable 2D space environment, solar wind navigation, sail upgrades, obstacles, missions, ship damage/repair, resources/progression, and 8-level campaign for **Solar Sail**.

## 8 Playable Levels

1. **First Flight** (`1/8`) — Learn basic sail controls.
2. **Solar Drift** (`2/8`) — Navigate using changing solar winds.
3. **Asteroid Passage** (`3/8`) — Avoid moving asteroids.
4. **Wind Reversal** (`4/8`) — Handle changing solar wind directions.
5. **Planetary Orbit** (`5/8`) — Navigate around planets.
6. **Solar Storm** (`6/8`) — Survive powerful solar wind bursts.
7. **Deep Space** (`7/8`) — Travel through weak wind regions.
8. **Final Voyage** (`8/8`) — Complete a difficult long-distance mission.

## Project Structure

- `index.html` — Root HTML5 document hosting the canvas, Main Menu, Level Select, Level Complete, Gameplay HUD, Pause Screen, Resources & Ship Upgrades, Missions Log, Sail Hangar, How to Play, and Settings modals.
- `styles/main.css` — Responsive glassmorphic space UI, animated Solar Sail logo, and mobile/desktop breakpoints.
- `src/main.js` — Application bootstrapper wiring engine, storage, audio, scenes, and UI.
- `src/levels/LevelSystem.js` — 8 playable levels, difficulty scaling, completion conditions, rewards, and persistent unlocking.
- `src/progression/ProgressionSystem.js` — 5-resource inventory, Ship Improvements, resource-funded sail upgrades/repairs, XP & Pilot Ranks.
- `src/ship/DamageSystem.js` — Subsystem failure detection, physics degradation, repair kits, and drydock station repairs.
- `src/missions/MissionSystem.js` — 6-mission progression, orbital space stations, research data probes, checkpoint gates, and indicators.
- `src/sail/SailSystem.js` — Sail materials, durability, damage/repair, folding, and physics upgrades.
- `src/physics/SolarSailPhysics.js` — Specular solar radiation pressure model coupled to sail configuration and health.
- `src/navigation/SolarWindNavigator.js` — Target destinations, route markers, and optimal sail trim solver.
- `src/engine/` — Core reusable systems (`Game`, `CanvasManager`, `EventBus`, `InputManager`, `SceneManager`, `StorageManager`, `AudioManager`).
- `src/entities/` — `Spaceship` entity with hull integrity, ship improvements, subsystem fault penalties, emergency recovery, and direction indicators.
- `src/world/` — `SpaceEnvironment`, `SpaceHazards`, `SpaceConditions`, `RepairStations`, `AsteroidField`, `Starfield`, `DistantPlanets`, `GalaxyBackdrop`, and `NavigationBeacons`.
- `src/scenes/` — `SpaceScene` and `GameplayScene`.
- `src/ui/` — Modular UI controllers (`UIManager`, `MainMenuUI`, `GameplayHudUI`, `PauseMenuUI`, `SailManagerUI`, `MissionsModalUI`, `ProgressionModalUI`, `LevelSelectUI`, `ModalManager`).
- `src/utils/math.js` — Math helpers and deterministic Mulberry32 PRNG.

## Controls

- **Desktop**: `A`/`D` or `←`/`→` rotate spacecraft, `Mouse` aim/drag/wheel or `Q`/`E` adjust solar sail angle, `W`/`↑`/`Space` solar concentrator overdrive, `S`/`↓` brake, `F` fold/deploy sail, `R` energy field repair, `T` use Repair Kit, `L` levels, `U` sail hangar, `I` cargo & ship upgrades, `M` missions log, `P`/`Esc` pause.
- **Mobile**: On-screen `Turn`, `Brake`, and `Boost` buttons, drag-based sail rotation, plus HUD `Levels`, `Missions`, `Fold`, `Repair`, `Kit`, `Sail`, and `Cargo` buttons.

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
