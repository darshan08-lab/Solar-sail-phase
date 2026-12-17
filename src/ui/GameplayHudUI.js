import { clamp } from "../utils/math.js";

/**
 * Controls the Gameplay HUD metrics, header controls, and touch flight pad.
 */
export class GameplayHudUI {
  /**
   * @param {object} options
   * @param {Document} [options.doc]
   * @param {() => void} options.onPause
   * @param {() => void} options.onToggleSound
   * @param {(dir: number) => void} options.onTouchSteer
   * @param {(active: boolean) => void} options.onTouchBoost
   */
  constructor(options) {
    const doc = options.doc ?? (typeof document !== "undefined" ? document : null);
    this.doc = doc;
    this.callbacks = options;

    this.root = doc?.getElementById("gameplay-hud") ?? null;
    this.pauseBtn = doc?.getElementById("btn-hud-pause") ?? null;
    this.soundBtn = doc?.getElementById("btn-hud-sound") ?? null;
    this.hangarBtn = doc?.getElementById("btn-hud-hangar") ?? null;
    this.inventoryBtn = doc?.getElementById("btn-hud-inventory") ?? null;
    this.levelsBtn = doc?.getElementById("btn-hud-levels") ?? null;
    this.missionsBtn = doc?.getElementById("btn-hud-missions") ?? null;
    this.levelBadgeEl = doc?.getElementById("hud-level-badge") ?? null;
    this.foldBtn = doc?.getElementById("btn-hud-fold") ?? null;
    this.repairBtn = doc?.getElementById("btn-hud-repair") ?? null;
    this.kitBtn = doc?.getElementById("btn-hud-kit") ?? null;
    this.kitsCountEl = doc?.getElementById("hud-kits-count") ?? null;

    this.speedEl = doc?.getElementById("hud-speed") ?? null;
    this.speedBarEl = doc?.getElementById("hud-speed-bar") ?? null;
    this.sailAngleEl = doc?.getElementById("hud-sail-angle") ?? null;
    this.sailNeedleEl = doc?.getElementById("hud-sail-needle") ?? null;
    this.recommendedSailEl = doc?.getElementById("hud-recommended-sail") ?? null;
    this.durabilityEl = doc?.getElementById("hud-durability") ?? null;
    this.durabilityBarEl = doc?.getElementById("hud-durability-bar") ?? null;
    this.sailStateEl = doc?.getElementById("hud-sail-state") ?? null;
    this.windEl = doc?.getElementById("hud-wind") ?? null;
    this.windBarEl = doc?.getElementById("hud-wind-bar") ?? null;
    this.windArrowEl = doc?.getElementById("hud-wind-arrow") ?? null;
    this.sailEfficiencyEl = doc?.getElementById("hud-efficiency") ?? null;
    this.energyEl = doc?.getElementById("hud-energy") ?? null;
    this.energyBarEl = doc?.getElementById("hud-energy-bar") ?? null;
    this.hullEl = doc?.getElementById("hud-hull") ?? null;
    this.hullBarEl = doc?.getElementById("hud-hull-bar") ?? null;
    this.distanceEl = doc?.getElementById("hud-distance") ?? null;
    this.regionEl = doc?.getElementById("hud-region") ?? null;
    this.boundaryAlertEl = doc?.getElementById("hud-boundary-alert") ?? null;
    this.hazardAlertEl = doc?.getElementById("hud-hazard-alert") ?? null;
    this.conditionAlertEl = doc?.getElementById("hud-condition-alert") ?? null;
    this.systemFaultsEl = doc?.getElementById("hud-system-faults") ?? null;
    this.objectiveTitleEl = doc?.getElementById("hud-objective-title") ?? null;
    this.objectiveTargetEl = doc?.getElementById("hud-objective-target") ?? null;
    this.objectiveBarEl = doc?.getElementById("hud-objective-bar") ?? null;
    this.missionTitleEl = doc?.getElementById("hud-mission-title") ?? null;
    this.missionProgressEl = doc?.getElementById("hud-mission-progress") ?? null;
    this.missionBarEl = doc?.getElementById("hud-mission-bar") ?? null;
    this.missionToastEl = doc?.getElementById("hud-mission-toast") ?? null;
    this.destinationEl = doc?.getElementById("hud-destination") ?? null;
    this.tackingModeEl = doc?.getElementById("hud-tacking-mode") ?? null;

    this.touchControlsEl = doc?.getElementById("touch-controls") ?? null;
    this.steerLeftBtn = doc?.getElementById("btn-steer-left") ?? null;
    this.steerRightBtn = doc?.getElementById("btn-steer-right") ?? null;
    this.boostBtn = doc?.getElementById("btn-boost") ?? null;
    this.brakeBtn = doc?.getElementById("btn-brake") ?? null;

    this._cleanups = [];
  }

  /**
   * Attach HUD button and touch-control listeners.
   */
  init() {
    this._bindEvent(this.pauseBtn, "click", () => this.callbacks.onPause?.());
    this._bindEvent(this.soundBtn, "click", () => this.callbacks.onToggleSound?.());
    this._bindEvent(this.hangarBtn, "click", () => this.callbacks.onOpenHangar?.());
    this._bindEvent(this.inventoryBtn, "click", () => this.callbacks.onOpenInventory?.());
    this._bindEvent(this.levelsBtn, "click", () => this.callbacks.onOpenLevels?.());
    this._bindEvent(this.missionsBtn, "click", () => this.callbacks.onOpenMissions?.());
    this._bindEvent(this.foldBtn, "click", () => this.callbacks.onToggleFold?.());
    this._bindEvent(this.repairBtn, "click", () => this.callbacks.onFieldRepair?.());
    this._bindEvent(this.kitBtn, "click", () => this.callbacks.onUseRepairKit?.());

    this._bindHoldButton(
      this.steerLeftBtn,
      () => this.callbacks.onTouchSteer?.(-1),
      () => this.callbacks.onTouchSteer?.(0)
    );
    this._bindHoldButton(
      this.steerRightBtn,
      () => this.callbacks.onTouchSteer?.(1),
      () => this.callbacks.onTouchSteer?.(0)
    );
    this._bindHoldButton(
      this.boostBtn,
      () => this.callbacks.onTouchBoost?.(true),
      () => this.callbacks.onTouchBoost?.(false)
    );
    this._bindHoldButton(
      this.brakeBtn,
      () => this.callbacks.onTouchBrake?.(true),
      () => this.callbacks.onTouchBrake?.(false)
    );
  }

  /**
   * Show or hide the gameplay HUD.
   * @param {boolean} visible
   */
  setVisible(visible) {
    if (this.root) {
      this.root.hidden = !visible;
    }
  }

  /**
   * Update sound button mute indicator.
   * @param {boolean} muted
   */
  setMuted(muted) {
    if (!this.soundBtn) {
      return;
    }
    this.soundBtn.setAttribute("aria-pressed", String(muted));
    this.soundBtn.dataset.muted = String(muted);
    const label = this.soundBtn.querySelector(".sound-label");
    if (label) {
      label.textContent = muted ? "Muted" : "Sound";
    } else {
      this.soundBtn.textContent = muted ? "Muted" : "Sound";
    }
  }

  /**
   * Apply touch control visibility mode ("auto" | "on" | "off").
   * @param {string} mode
   */
  setTouchControlsMode(mode) {
    if (!this.touchControlsEl) {
      return;
    }
    this.touchControlsEl.dataset.mode = mode || "auto";
  }

  /**
   * Render live flight telemetry onto the HUD gauges.
   * @param {object} telemetry
   */
  updateTelemetry(telemetry) {
    if (!telemetry) {
      return;
    }

    const speed = Number(telemetry.shipSpeed ?? 0);
    const sailAngle = Number(telemetry.sailAngle ?? 0);
    const windStrength = Number(telemetry.solarWindStrength ?? 0);
    const windPct = clamp(Number(telemetry.solarWindPct ?? 0), 0, 100);
    const energy = clamp(Number(telemetry.energy ?? 0), 0, 100);
    const distance = Math.max(0, Number(telemetry.distanceTravelled ?? 0));
    const progress = clamp(Number(telemetry.objectiveProgress ?? 0), 0, 1);

    if (this.speedEl) {
      this.speedEl.textContent = `${speed.toFixed(1)} km/s`;
    }
    if (this.speedBarEl) {
      this.speedBarEl.style.width = `${clamp((speed / 65) * 100, 4, 100)}%`;
    }

    if (this.sailAngleEl) {
      const sign = sailAngle > 0.5 ? "+" : "";
      this.sailAngleEl.textContent = `${sign}${Math.round(sailAngle)}°`;
    }
    if (this.sailNeedleEl) {
      this.sailNeedleEl.style.transform = `rotate(${sailAngle}deg)`;
    }
    if (this.recommendedSailEl && telemetry.recommendedSailAngleDeg != null) {
      const opt = telemetry.recommendedSailAngleDeg;
      const sign = opt > 0 ? "+" : "";
      this.recommendedSailEl.textContent = `Opt: ${sign}${opt}°`;
    }

    if (this.windEl) {
      this.windEl.textContent = `${windStrength.toFixed(2)} mN/m²`;
    }
    if (this.windBarEl) {
      this.windBarEl.style.width = `${windPct}%`;
    }
    if (this.windArrowEl && telemetry.solarWindAngleDeg != null) {
      this.windArrowEl.style.transform = `rotate(${telemetry.solarWindAngleDeg}deg)`;
    }
    if (this.sailEfficiencyEl && telemetry.sailEfficiencyPct != null) {
      this.sailEfficiencyEl.textContent = `${telemetry.sailEfficiencyPct}% capture`;
    }

    if (this.energyEl) {
      this.energyEl.textContent = `${Math.round(energy)}%`;
    }
    if (this.energyBarEl) {
      this.energyBarEl.style.width = `${energy}%`;
      this.energyBarEl.dataset.low = String(energy < 22);
    }

    if (this.distanceEl) {
      this.distanceEl.textContent = `${Math.round(distance).toLocaleString()} km`;
    }
    if (this.regionEl) {
      const sectorText = telemetry.cometChaseActive
        ? `Comet Wake · Timer ${Number(telemetry.cometTimeRemaining ?? 0).toFixed(1)}s · Comet ${Number(telemetry.cometDistanceKm ?? 0).toLocaleString()} km`
        : telemetry.magneticStormActive
          ? `Lorentz Expanse · ${telemetry.magneticCondition || "Storm"} (${telemetry.magneticFieldIntensityPct ?? 0}% Flux)`
          : telemetry.ringPlanetActive
            ? `Kronos Rings · ${telemetry.ringRouteLabel || "Approach"} · ${telemetry.ringsCleared ?? 0} gaps`
            : telemetry.twinStarActive
              ? `Binary Winds · ${telemetry.twinDominantStar || "Shear"} · Stars ${telemetry.twinDomainsVisited ?? 0}/2`
              : telemetry.debrisFieldActive
                ? `Kessler Graveyard · Cells ${telemetry.debrisCellsCollected ?? 0}/${telemetry.debrisCellsTotal ?? 0}`
                : telemetry.nebulaActive
                  ? `Chroma Labyrinth · Gates ${telemetry.nebulaCheckpointsCleared ?? 0}/${telemetry.nebulaCheckpointsTotal ?? 0}`
                  : telemetry.finaleActive
                    ? `Sanctuary Frontier · Relays ${telemetry.finaleRelaysCleared ?? 0}/${telemetry.finaleRelaysTotal ?? 0}`
                    : telemetry.eclipseActive
                      ? `Umbra Horizon · ${telemetry.eclipsePhase || "Eclipse"} · ${telemetry.eclipseSunlightPct ?? 100}% Sun · ${Number(telemetry.eclipseTimeRemaining ?? 0).toFixed(1)}s`
                      : telemetry.gatewayActive
                        ? `Galactic Conduit · Gates ${telemetry.gatewayGatesCleared ?? 0}/${telemetry.gatewayGatesTotal ?? 4}`
                        : telemetry.quantumActive
                          ? `Quantum Conduit · Nodes ${telemetry.quantumCheckpointsCleared ?? 0}/${telemetry.quantumCheckpointsTotal ?? 3} · Collapse ${Number(telemetry.quantumTimeRemaining ?? 0).toFixed(1)}s`
                          : telemetry.crystalNebulaActive
                            ? `Prism Nebula · Crystals ${telemetry.crystalCrystalsCollected ?? 0}/${telemetry.crystalCrystalsTotal ?? 5} · ${telemetry.crystalStreamLabel || "Direct"}`
                            : telemetry.slingshotActive
                              ? `Kepler Lane · Arcs ${telemetry.slingshotArcsCleared ?? 0}/${telemetry.slingshotArcsTotal ?? 3}${telemetry.slingshotPlanet ? ` · ${telemetry.slingshotPlanet}` : ""}`
                              : telemetry.pulsarActive
                                ? `Vela Pulsar · Danger ${telemetry.pulsarDangerPct ?? 0}% · ${Number(telemetry.pulsarTimeRemaining ?? 0).toFixed(1)}s`
                                : telemetry.edgeActive
                                  ? `${telemetry.edgeStageName || "Outer Rim"} · Gates ${telemetry.edgeGatesCleared ?? 0}/${telemetry.edgeGatesTotal ?? 4} · ${telemetry.edgeWindMode || "Rim Current"}`
                                  : telemetry.blackHoleActive
                ? `Gargantua Sector · BH ${Number(telemetry.blackHoleDistanceKm ?? 0).toLocaleString()} km (${telemetry.gravityPullPct ?? 0}% pull)`
                : telemetry.systemName
                  ? `${telemetry.systemName} · ${telemetry.regionName}`
                  : telemetry.regionName || "Heliocentric Drift";
      this.regionEl.textContent = sectorText;
    }
    if (this.boundaryAlertEl) {
      this.boundaryAlertEl.hidden = !telemetry.nearBoundary;
    }

    if (this.objectiveTitleEl && telemetry.objectiveTitle) {
      this.objectiveTitleEl.textContent = telemetry.objectiveTitle;
    }
    if (this.objectiveTargetEl && telemetry.objectiveTargetKm != null) {
      this.objectiveTargetEl.textContent = `${Math.round(distance).toLocaleString()} / ${Number(
        telemetry.objectiveTargetKm
      ).toLocaleString()} km`;
    }
    if (this.levelBadgeEl && telemetry.levelName) {
      this.levelBadgeEl.textContent = `L${(telemetry.levelIndex ?? 0) + 1} · ${
        telemetry.levelName
      }`;
    }
    if (this.objectiveBarEl) {
      this.objectiveBarEl.style.width = `${Math.round(progress * 100)}%`;
    }
    if (this.missionTitleEl && telemetry.missionTitle) {
      this.missionTitleEl.textContent = `M${telemetry.missionNumber ?? 1}/${
        telemetry.missionTotal ?? 6
      }: ${telemetry.missionTitle}`;
    }
    if (this.missionProgressEl && telemetry.missionProgressLabel) {
      this.missionProgressEl.textContent = telemetry.missionProgressLabel;
    }
    if (this.missionBarEl && telemetry.missionProgress != null) {
      this.missionBarEl.style.width = `${Math.round(
        clamp(Number(telemetry.missionProgress), 0, 1) * 100
      )}%`;
    }
    if (this.missionToastEl) {
      if (telemetry.missionToast) {
        this.missionToastEl.textContent = `MISSION COMPLETE: ${telemetry.missionToast}`;
        this.missionToastEl.hidden = false;
      } else {
        this.missionToastEl.hidden = true;
      }
    }
    if (this.destinationEl && telemetry.destinationName) {
      const distKm = Number(telemetry.destinationDistanceKm ?? 0).toLocaleString();
      this.destinationEl.textContent = `${telemetry.destinationName} (${distKm} km)`;
    }
    if (this.tackingModeEl && telemetry.tackingMode) {
      this.tackingModeEl.textContent = telemetry.tackingMode;
    }

    if (telemetry.sailIntegrityPct != null) {
      const pct = clamp(Number(telemetry.sailIntegrityPct), 0, 100);
      if (this.durabilityEl) {
        this.durabilityEl.textContent = `${pct}%`;
      }
      if (this.durabilityBarEl) {
        this.durabilityBarEl.style.width = `${pct}%`;
        this.durabilityBarEl.dataset.low = String(pct < 35);
      }
      if (this.repairBtn) {
        this.repairBtn.disabled =
          (pct >= 100 && Number(telemetry.hullPct ?? 100) >= 100) || energy < 20;
      }
    }

    if (telemetry.hullPct != null) {
      const hullPct = clamp(Number(telemetry.hullPct), 0, 100);
      if (this.hullEl) {
        this.hullEl.textContent = `${hullPct}%`;
      }
      if (this.hullBarEl) {
        this.hullBarEl.style.width = `${hullPct}%`;
        this.hullBarEl.dataset.low = String(hullPct < 35);
      }
    }

    if (this.hazardAlertEl) {
      if (telemetry.recoveryNotice) {
        this.hazardAlertEl.textContent =
          "EMERGENCY RECOVERY — HULL STABILIZED";
        this.hazardAlertEl.dataset.kind = "recovery";
        this.hazardAlertEl.hidden = false;
      } else if (telemetry.activeHazard) {
        this.hazardAlertEl.textContent = `HAZARD: ${telemetry.activeHazard.toUpperCase()}`;
        this.hazardAlertEl.dataset.kind = "hazard";
        this.hazardAlertEl.hidden = false;
      } else {
        this.hazardAlertEl.hidden = true;
      }
    }

    if (this.conditionAlertEl) {
      if (telemetry.conditionAlert) {
        this.conditionAlertEl.textContent = telemetry.conditionAlert;
        this.conditionAlertEl.dataset.kind = telemetry.conditionKind || "warning";
        this.conditionAlertEl.hidden = false;
      } else {
        this.conditionAlertEl.hidden = true;
      }
    }

    if (this.kitsCountEl && telemetry.repairKits != null) {
      this.kitsCountEl.textContent = String(telemetry.repairKits);
    }
    if (this.kitBtn && telemetry.repairKits != null) {
      const needsRepair =
        Number(telemetry.sailIntegrityPct ?? 100) < 100 ||
        Number(telemetry.hullPct ?? 100) < 100;
      this.kitBtn.disabled = telemetry.repairKits <= 0 || !needsRepair;
    }

    if (this.systemFaultsEl) {
      if (telemetry.dockedRepairStation) {
        this.systemFaultsEl.textContent = `DOCKED AT ${telemetry.dockedRepairStation.toUpperCase()} — REPAIRING`;
        this.systemFaultsEl.dataset.kind = "docked";
        this.systemFaultsEl.hidden = false;
      } else if (telemetry.systemFailures && telemetry.systemFailures.length > 0) {
        this.systemFaultsEl.textContent = `SYSTEM FAULT: ${telemetry.systemFailures.join(" · ")}`;
        this.systemFaultsEl.dataset.kind = "fault";
        this.systemFaultsEl.hidden = false;
      } else {
        this.systemFaultsEl.hidden = true;
      }
    }

    if (typeof telemetry.sailDeployed === "boolean") {
      if (this.sailStateEl) {
        this.sailStateEl.textContent = telemetry.sailDeployed
          ? "Deployed"
          : "Folded";
      }
      if (this.foldBtn) {
        this.foldBtn.textContent = telemetry.sailDeployed ? "Fold" : "Deploy";
        this.foldBtn.setAttribute("aria-pressed", String(!telemetry.sailDeployed));
      }
    }
  }

  /**
   * Release all DOM event listeners.
   */
  destroy() {
    for (const off of this._cleanups) {
      off();
    }
    this._cleanups = [];
  }

  _bindEvent(el, type, handler) {
    if (!el || typeof el.addEventListener !== "function") {
      return;
    }
    el.addEventListener(type, handler);
    this._cleanups.push(() => el.removeEventListener?.(type, handler));
  }

  _bindHoldButton(el, onPress, onRelease) {
    if (!el || typeof el.addEventListener !== "function") {
      return;
    }
    const start = (e) => {
      e.preventDefault?.();
      onPress();
    };
    const end = () => onRelease();

    this._bindEvent(el, "pointerdown", start);
    this._bindEvent(el, "pointerup", end);
    this._bindEvent(el, "pointercancel", end);
    this._bindEvent(el, "pointerleave", end);
    this._bindEvent(el, "blur", end);
  }
}
