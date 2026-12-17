# Solar Sail

A 2D HTML5 Canvas space exploration and physics game where you pilot an interstellar spacecraft propelled by solar radiation pressure across eight handcrafted campaign stages plus eight advanced deep-space expansion levels (Phases 16–23).

## Core Gameplay & Features

- **Real Solar Sailing Physics (`src/physics/SolarSailPhysics.js`)**: Specular reflection model calculating thrust from sail angle, solar wind vector, wind strength, sail efficiency, and active tacking geometry (`cos²` radiation pressure).
- **8-Level Campaign (`src/levels/LevelSystem.js`)**:
  1. **First Flight** — Learn basic sail controls (`Training Buoy`)
  2. **Solar Drift** — Navigate using changing solar winds (`Drift Relay`)
  3. **Asteroid Passage** — Avoid moving asteroids & narrow corridors (`Passage Beacon`)
  4. **Wind Reversal** — Handle shifting and reversing solar wind directions (`Reversal Spire`)
  5. **Planetary Orbit** — Navigate past corona hazards around planets (`Aurelia`)
  6. **Solar Storm** — Survive powerful solar wind bursts (`Solis Drydock`)
  7. **Deep Space** — Conserve inertia across weak wind regions (`Deep Observatory`)
  8. **Final Voyage** — Complete a 1,800 km multi-hazard expedition (`Helios Haven`)
- **8 Additional Expansion Levels (Phases 16–23)**:
  9. **The Black Hole Approach** (`src/world/BlackHoleSystem.js`) — Gravitational lensing, tidal danger zones, and orbiting accretion shards around `Gargantua Singularity`
  10. **The Comet Chase** (`src/world/CometChaseSystem.js`) — Follow a moving comet's slipstream wake across an icy nebula before the countdown expires
  11. **The Magnetic Storm** (`src/world/MagneticStormSystem.js`) — Unstable magnetic dipole fields, EMP heading shifts, and energy discharge pockets
  12. **The Ring Planet Run** (`src/world/RingPlanetSystem.js`) — Thread narrow rotating planetary ring gaps and orbital debris around `Kronos Major`
  13. **The Twin Star Challenge** (`src/world/TwinStarSystem.js`) — Balance competing radial winds from binary stars `Solis Azure` and `Ignis Crimson`
  14. **The Space Debris Field** (`src/world/DebrisFieldSystem.js`) — Navigate moving satellite wreckage and salvage optional Energy Cells
  15. **The Nebula Labyrinth** (`src/world/NebulaMazeSystem.js`) — Thread 3 sequential Plasma Gates past ionized gas walls and spore-rocks
  16. **The Deep Space Finale** (`src/world/DeepSpaceFinaleSystem.js`) — Conquer pulsar wavefronts, void shadow belts, subspace rifts, and Frontier Relays to Sanctuary Citadel
  17. **The Solar Eclipse** (`src/world/SolarEclipseSystem.js`) — Navigate eclipse phases, dynamic ambient darkness, weak totality solar wind, and returning sunlight streaks around `Helios Corona` & `Umbra`
  18. **The Galactic Gateway** (`src/world/GalacticGatewaySystem.js`) — Clear 4 sequential rotating Energy Gates across high-velocity cosmic wind streams, kinetic spinners, and unstable fields to enter the Final Portal
  19. **The Quantum Tunnel** (`src/world/QuantumTunnelSystem.js`) — Navigate narrow glowing conduit walls, phasing moving barriers, and unstable gravity bends to activate 3 Energy Checkpoints before tunnel collapse
  20. **The Crystal Nebula** (`src/world/CrystalNebulaSystem.js`) — Steer via prism-reflected solar wind currents around rotating crystal shards and collect 5 rare Energy Crystals
  21. **The Planetary Slingshot** (`src/world/PlanetarySlingshotSystem.js`) — Harness escalating planetary gravity fields around orbiting moons for tangential slingshot speed across 3 orbital arcs
  22. **The Pulsar Escape** (`src/world/PulsarEscapeSystem.js`) — Time movements between Vela Pulsar X-1's periodic rotating beams, shelter in Safe Zones, and escape before danger peaks
  23. **The Edge of the Galaxy** (`src/world/GalaxyEdgeSystem.js`) — Multi-stage outer-galaxy challenge traversing Black Space voids, luminous Energy Formations, 4 Advanced Energy Gates, gravitational anomalies, and the final Galactic Rim Boundary with ending sequence
- **Playable Side Missions (`src/missions/MissionSystem.js`)**:
  1. *Planetary Reconnaissance*
  2. *Wind Stream Mastery*
  3. *Deep Space Telemetry*
  4. *Clean Corridor Transit*
  5. *Photon Slalom*
  6. *Station Docking*
- **Sail Management & Upgrades (`src/sail/SailSystem.js`)**: Fold/deploy sail, field repair, switch sail materials, and upgrade sail area, reflectivity, maneuverability, and structural reinforcement.
- **Ship Damage, Failures & Repair (`src/ship/DamageSystem.js`, `src/world/RepairStations.js`)**: Hull integrity, sail durability, degraded physics on subsystem failures, emergency recoveries (`2` reserve shield recoveries before Game Over), portable Repair Kits, and Drydock repair stations.
- **Resources & Progression (`src/progression/ProgressionSystem.js`)**: Collect **Solar Energy**, **Metal Fragments**, **Research Data**, **Repair Materials**, and **Navigation Components** to fund upgrades, ship improvements (Reinforced Hull Plating, Ion Capacitor Core, Gyroscopic Thrusters), repairs, XP, and Pilot Ranks (*Solar Cadet* → *Helios Pioneer*).
- **Dynamic Space Conditions & Hazards (`src/world/SpaceConditions.js`, `src/world/SpaceHazards.js`, `src/world/SpaceEnvironment.js`)**: Solar wind bursts, weak wind zones, sudden wind shears, solar radiation fields, rotating planets with flares, moving asteroids, floating debris, and narrow navigation passages.
- **Procedural Web Audio & Visual Polish (`src/engine/AudioManager.js`, `src/world/`)**: Adaptive ambient space drone, wind hum, sail deployment cue, collision impacts, objective chimes, starfields, parallax galaxies, breathing nebulae, wakes, and particle bursts.
- **PWA, Offline Support & Persistence (`manifest.webmanifest`, `sw.js`, `src/engine/StorageManager.js`)**:
  - Automatic `localStorage` persistence for game saves (`solar_sail_run_save_v1`), campaign unlocks (`solar_sail_campaign_v1`), and settings (`solar_sail_settings_v1`).
  - Installable Progressive Web App with SVG icon (`assets/icons/solar-sail-icon.svg`) and cache-first Service Worker (`sw.js`) for full offline play.

## Controls

### Desktop (Windows / macOS)
- **Rotate Ship**: `A` / `D` or `Left` / `Right` Arrow
- **Adjust Sail Angle**: `Q` / `E`, mouse aim/drag, or mouse wheel
- **Micro-Pulse / Boost**: `W`, `Up` Arrow, or `Space`
- **Brake / Stabilize**: `S` or `Down` Arrow
- **Fold / Deploy Sail**: `F`
- **Field Sail Repair / Repair Kit**: `R` (field patch) · `T` (use Repair Kit)
- **Modals**: `U` (Sail Hangar) · `M` (Missions) · `I` (Inventory) · `L` (Levels) · `Esc` / `P` (Pause / Resume)

### Mobile & Tablet (iOS / Android)
- **Sail Angle**: Drag horizontally/vertically across the viewport or use the touch buttons
- **Ship Turn / Boost / Brake / Deploy / Repair**: Responsive on-screen touch flight controls supporting portrait and compact landscape layouts with safe-area insets and gesture audio unlock

## Project Structure

- `index.html` — Root HTML5 document with PWA metadata, responsive Canvas, HUD, menus, and modals.
- `manifest.webmanifest` — Web App Manifest for installable desktop/mobile PWA support.
- `sw.js` — Service Worker precaching runtime modules and assets (`solar-sail-v1`) for offline play.
- `assets/icons/solar-sail-icon.svg` — Scalable vector application icon.
- `styles/main.css` — Responsive glassmorphic space UI with portrait and mobile-landscape adaptations.
- `src/main.js` — Application bootstrapper and Service Worker registration.
- `src/engine/` — `Game`, `CanvasManager`, `EventBus`, `InputManager`, `SceneManager`, `StorageManager`, `AudioManager`.
- `src/physics/` — `SolarSailPhysics`.
- `src/sail/` — `SailSystem`.
- `src/ship/` — `DamageSystem`.
- `src/progression/` — `ProgressionSystem`.
- `src/navigation/` — `SolarWindNavigator`.
- `src/missions/` — `MissionSystem`.
- `src/levels/` — `LevelSystem`.
- `src/entities/` — `Spaceship`.
- `src/world/` — `SpaceEnvironment`, `SpaceConditions`, `SpaceHazards`, `RepairStations`, `AsteroidField`, `NavigationBeacons`, `Starfield`, `DistantPlanets`, `GalaxyBackdrop`.
- `src/scenes/` — `SpaceScene`, `GameplayScene`.
- `src/ui/` — `UIManager`, `MainMenuUI`, `GameplayHudUI`, `PauseMenuUI`, `SailManagerUI`, `MissionsModalUI`, `ProgressionModalUI`, `LevelSelectUI`, `ModalManager`.
- `scripts/serve.mjs` — Zero-dependency static HTTP server.
- `tests/` — Automated Node.js test suites covering engine, controls, physics, world, navigation, sail upgrades, collisions, missions, conditions, damage/repair, resources/progression, all 8 levels, audio, UI, and release checks.

## Launch & Test

Start the local server (zero external dependencies):

```bash
node scripts/serve.mjs
```

Open `http://127.0.0.1:8080` in a modern browser (or install as a PWA from your browser's install prompt for offline play).

Run all automated tests:

```bash
node --test tests/*.test.js
```
