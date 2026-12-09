# Solar Sail — Phase 11: Ship Damage & Repair System

HTML5 Canvas space-themed game engine, solar sailing physics, explorable 2D space environment, solar wind navigation, sail upgrades, obstacles, missions, space hazards, and ship damage/repair mechanics for **Solar Sail**.

## Project Structure

- `index.html` — Root HTML5 document hosting the canvas, Main Menu, Gameplay HUD, Pause Screen, Missions Log, Sail Hangar, How to Play, and Settings modals.
- `styles/main.css` — Responsive glassmorphic space UI, animated Solar Sail logo, and mobile/desktop breakpoints.
- `src/main.js` — Application bootstrapper wiring engine, storage, audio, scenes, and UI.
- `src/ship/DamageSystem.js` — Subsystem failure detection (`Sail Gimbal Tear`, `Thruster Control Fault`, `Capacitor Bus Fault`, `Nav Sensor Interference`), physics degradation, repair kits, and drydock station repairs.
- `src/missions/MissionSystem.js` — 6-mission progression, orbital space stations, research data probes, checkpoint gates, indicators, and rewards.
- `src/sail/SailSystem.js` — Sail materials, durability, damage/repair, folding, and physics upgrades.
- `src/physics/SolarSailPhysics.js` — Specular solar radiation pressure model coupled to sail configuration and health.
- `src/navigation/SolarWindNavigator.js` — Target destinations, route markers, and optimal sail trim solver.
- `src/engine/` — Core reusable systems (`Game`, `CanvasManager`, `EventBus`, `InputManager`, `SceneManager`, `StorageManager`, `AudioManager`).
- `src/entities/` — `Spaceship` entity with hull integrity, subsystem fault penalties, impact sparks, emergency recovery, and direction indicators.
- `src/world/` — `SpaceEnvironment`, `SpaceHazards`, `SpaceConditions`, `RepairStations` (orbital repair bays + repair resource crates), `AsteroidField`, `Starfield`, `DistantPlanets`, `GalaxyBackdrop`, and `NavigationBeacons`.
- `src/scenes/` — `SpaceScene` and `GameplayScene`.
- `src/ui/` — Modular UI controllers (`UIManager`, `MainMenuUI`, `GameplayHudUI`, `PauseMenuUI`, `SailManagerUI`, `MissionsModalUI`, `ModalManager`).
- `src/utils/math.js` — Math helpers and deterministic Mulberry32 PRNG.

## Controls

- **Desktop**: `A`/`D` or `←`/`→` rotate spacecraft, `Mouse` aim/drag/wheel or `Q`/`E` adjust solar sail angle, `W`/`↑`/`Space` solar concentrator overdrive, `S`/`↓` brake, `F` fold/deploy sail, `R` energy field repair, `T` use Repair Kit, `U` sail hangar, `M` missions log, `P`/`Esc` pause.
- **Mobile**: On-screen `Turn`, `Brake`, and `Boost` buttons, drag-based sail rotation, plus HUD `Missions`, `Fold`, `Repair`, `Kit`, and `Sail` buttons.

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
