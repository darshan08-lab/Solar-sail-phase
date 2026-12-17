const CACHE_NAME = "solar-sail-v1";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/icons/solar-sail-icon.svg",
  "./styles/main.css",
  "./src/main.js",
  "./src/utils/math.js",
  "./src/engine/AudioManager.js",
  "./src/engine/CanvasManager.js",
  "./src/engine/EventBus.js",
  "./src/engine/Game.js",
  "./src/engine/InputManager.js",
  "./src/engine/SceneManager.js",
  "./src/engine/StorageManager.js",
  "./src/entities/Spaceship.js",
  "./src/levels/LevelSystem.js",
  "./src/missions/MissionSystem.js",
  "./src/navigation/SolarWindNavigator.js",
  "./src/physics/SolarSailPhysics.js",
  "./src/progression/ProgressionSystem.js",
  "./src/sail/SailSystem.js",
  "./src/ship/DamageSystem.js",
  "./src/world/AsteroidField.js",
  "./src/world/BlackHoleSystem.js",
  "./src/world/CometChaseSystem.js",
  "./src/world/CrystalNebulaSystem.js",
  "./src/world/DebrisFieldSystem.js",
  "./src/world/DeepSpaceFinaleSystem.js",
  "./src/world/DistantPlanets.js",
  "./src/world/GalacticGatewaySystem.js",
  "./src/world/GalaxyBackdrop.js",
  "./src/world/GalaxyEdgeSystem.js",
  "./src/world/MagneticStormSystem.js",
  "./src/world/NavigationBeacons.js",
  "./src/world/NebulaMazeSystem.js",
  "./src/world/PlanetarySlingshotSystem.js",
  "./src/world/PulsarEscapeSystem.js",
  "./src/world/QuantumTunnelSystem.js",
  "./src/world/RepairStations.js",
  "./src/world/RingPlanetSystem.js",
  "./src/world/SolarEclipseSystem.js",
  "./src/world/SpaceConditions.js",
  "./src/world/SpaceEnvironment.js",
  "./src/world/SpaceHazards.js",
  "./src/world/Starfield.js",
  "./src/world/TwinStarSystem.js",
  "./src/scenes/SpaceScene.js",
  "./src/scenes/GameplayScene.js",
  "./src/ui/GameplayHudUI.js",
  "./src/ui/LevelSelectUI.js",
  "./src/ui/MainMenuUI.js",
  "./src/ui/MissionsModalUI.js",
  "./src/ui/ModalManager.js",
  "./src/ui/PauseMenuUI.js",
  "./src/ui/ProgressionModalUI.js",
  "./src/ui/SailManagerUI.js",
  "./src/ui/UIManager.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((staleKey) => caches.delete(staleKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === "basic"
          ) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => {
          if (request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return undefined;
        });
    })
  );
});
