import { LEVEL_DEFINITIONS } from "../levels/LevelSystem.js";

/**
 * Controls the 8-Level Campaign Select modal and Level Complete overlay.
 */
export class LevelSelectUI {
  /**
   * @param {object} options
   * @param {Document} [options.doc]
   * @param {import("../scenes/GameplayScene.js").GameplayScene} options.gameplayScene
   * @param {(levelIndex: number) => void} options.onSelectLevel
   * @param {() => void} options.onClose
   * @param {() => void} options.onNextLevel
   * @param {() => void} options.onReplayLevel
   * @param {() => void} options.onContinueFreeSail
   */
  constructor(options) {
    const doc = options.doc ?? (typeof document !== "undefined" ? document : null);
    this.doc = doc;
    this.gameplayScene = options.gameplayScene;
    this.callbacks = options;

    this.levelsModal = doc?.getElementById("levels-modal") ?? null;
    this.closeLevelsBtn = doc?.getElementById("btn-close-levels") ?? null;
    this.levelsListEl = doc?.getElementById("levels-list") ?? null;

    this.completeModal = doc?.getElementById("level-complete-modal") ?? null;
    this.completeTitleEl = doc?.getElementById("level-complete-title") ?? null;
    this.completeRewardsEl = doc?.getElementById("level-complete-rewards") ?? null;
    this.completeUnlockEl = doc?.getElementById("level-complete-unlock") ?? null;
    this.nextLevelBtn = doc?.getElementById("btn-next-level") ?? null;
    this.replayLevelBtn = doc?.getElementById("btn-replay-level") ?? null;
    this.continueFreeBtn = doc?.getElementById("btn-level-continue") ?? null;

    this.gameOverModal = doc?.getElementById("game-over-modal") ?? null;
    this.gameOverReasonEl = doc?.getElementById("gameover-reason") ?? null;
    this.gameOverStatsEl = doc?.getElementById("gameover-stats") ?? null;
    this.gameOverRetryBtn = doc?.getElementById("btn-gameover-retry") ?? null;
    this.gameOverMenuBtn = doc?.getElementById("btn-gameover-menu") ?? null;

    this.levelButtons = [];
    for (let i = 0; i < LEVEL_DEFINITIONS.length; i += 1) {
      this.levelButtons.push(doc?.getElementById(`btn-level-${i}`) ?? null);
    }

    this._cleanups = [];
  }

  /**
   * Bind level selection, modal close, and level completion button handlers.
   */
  init() {
    this._bindEvent(this.closeLevelsBtn, "click", () => this.closeLevels());
    this._bindEvent(this.levelsModal, "click", (e) => {
      if (e.target === this.levelsModal) {
        this.closeLevels();
      }
    });

    for (let i = 0; i < this.levelButtons.length; i += 1) {
      this._bindEvent(this.levelButtons[i], "click", () => {
        if (this.gameplayScene.levels.isUnlocked(i)) {
          this.closeLevels(false);
          this.callbacks.onSelectLevel?.(i);
        }
      });
    }

    this._bindEvent(this.nextLevelBtn, "click", () => {
      this.closeCompleteModal(false);
      this.callbacks.onNextLevel?.();
    });
    this._bindEvent(this.replayLevelBtn, "click", () => {
      this.closeCompleteModal(false);
      this.callbacks.onReplayLevel?.();
    });
    this._bindEvent(this.continueFreeBtn, "click", () => {
      this.closeCompleteModal(false);
      this.callbacks.onContinueFreeSail?.();
    });
    this._bindEvent(this.gameOverRetryBtn, "click", () => {
      this.closeGameOverModal();
      this.callbacks.onReplayLevel?.();
    });
    this._bindEvent(this.gameOverMenuBtn, "click", () => {
      this.closeGameOverModal();
      this.callbacks.onMainMenu?.();
    });
  }

  /**
   * Open the Level Select modal and sync unlock/completion badges.
   */
  openLevels() {
    this.syncLevels();
    if (this.levelsModal) {
      this.levelsModal.hidden = false;
    }
  }

  /**
   * Close the Level Select modal.
   * @param {boolean} [notify=true]
   */
  closeLevels(notify = true) {
    if (this.levelsModal) {
      this.levelsModal.hidden = true;
    }
    if (notify) {
      this.callbacks.onClose?.();
    }
  }

  /**
   * Show the Level Complete modal with rewards and Next Level action.
   * @param {object} payload
   */
  openCompleteModal({ level, unlockedNextIndex, isVictory, isBlackHoleClear, isCometClear, isMagneticClear, isRingPlanetClear, isTwinStarClear, isDebrisFieldClear, isNebulaClear, isFinaleClear, isEclipseClear, isGalacticGatewayClear, isQuantumClear, isCrystalNebulaClear, isSlingshotClear, isPulsarClear, isGalaxyEdgeClear, debrisCellsCollected, debrisCellsTotal, crystalCrystalsCollected, crystalCrystalsTotal, distanceTravelled, rankName }) {
    if (this.completeTitleEl && level) {
      this.completeTitleEl.textContent = isVictory
        ? `VICTORY — ${level.name} Complete!`
        : isBlackHoleClear
          ? `BLACK HOLE ESCAPED — ${level.name}`
          : isCometClear
            ? `COMET CAUGHT — ${level.name}`
            : isMagneticClear
              ? `STORM CLEARED — ${level.name}`
              : isRingPlanetClear
                ? `RING RUN COMPLETE — ${level.name}`
                : isTwinStarClear
                  ? `BINARY WINDS MASTERED — ${level.name}`
                  : isDebrisFieldClear
                    ? `GRAVEYARD CLEARED — ${level.name}`
                    : isNebulaClear
                      ? `LABYRINTH CLEARED — ${level.name}`
                      : isFinaleClear
                        ? `DEEP SPACE CONQUERED — ${level.name}`
                        : isEclipseClear
                          ? `ECLIPSE CONQUERED — ${level.name}`
                          : isGalacticGatewayClear
                            ? `GALACTIC VICTORY — ${level.name}`
                            : isQuantumClear
                              ? `QUANTUM TUNNEL ESCAPED — ${level.name}`
                              : isCrystalNebulaClear
                                ? `CRYSTAL NEBULA MASTERED — ${level.name}`
                                : isSlingshotClear
                                  ? `SLINGSHOT ROUTE MASTERED — ${level.name}`
                                  : isPulsarClear
                                    ? `PULSAR ESCAPED — ${level.name}`
                                    : isGalaxyEdgeClear
                                      ? `FINAL GALACTIC VICTORY — ${level.name}`
                                      : `Level ${level.index + 1}: ${level.name}`;
    }
    if (this.completeRewardsEl && level?.rewards) {
      this.completeRewardsEl.textContent = level.rewards.summary;
    }
    if (this.completeUnlockEl) {
      if (typeof unlockedNextIndex === "number") {
        const nextLvl = LEVEL_DEFINITIONS[unlockedNextIndex];
        this.completeUnlockEl.textContent = `Unlocked Level ${
          unlockedNextIndex + 1
        }: ${nextLvl.name}`;
        this.completeUnlockEl.hidden = false;
      } else if (isBlackHoleClear) {
        const summary = rankName
          ? `Gravity Well Escaped! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Gravity Well Escaped! Destination Reached Without Losing Control.";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isCometClear) {
        const summary = rankName
          ? `Checkpoint Reached Before Escape! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Checkpoint Reached Before Comet Vanished!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isMagneticClear) {
        const summary = rankName
          ? `Electromagnetic Zone Cleared! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Electromagnetic Disturbances Navigated Safely!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isRingPlanetClear) {
        const summary = rankName
          ? `Planetary Rings Exited Safely! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Planetary Rings & Orbital Debris Cleared!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isTwinStarClear) {
        const summary = rankName
          ? `Both Binary Solar Winds Mastered! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Binary Wind Equilibrium Cleared & Beacon Reached!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isDebrisFieldClear) {
        const cellsText = `${debrisCellsCollected ?? 0}/${debrisCellsTotal ?? 6} Energy Cells`;
        const summary = rankName
          ? `Wreckage Field Cleared (${cellsText})! Rank: ${rankName}`
          : `Spacecraft Graveyard Cleared (${cellsText})!`;
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isNebulaClear) {
        const summary = rankName
          ? `Chroma Nebula Gates Cleared! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Nebula Labyrinth Navigated Safely!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isFinaleClear) {
        const summary = rankName
          ? `Sanctuary Citadel Reached! All 8 Expansion Levels Mastered · Rank: ${rankName}`
          : "Deep Space Frontier Cleared! Sanctuary Reached!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isEclipseClear) {
        const summary = rankName
          ? `Eclipse Cycle Survived! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Destination Reached Before Next Eclipse Lockout!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isGalacticGatewayClear) {
        const summary = rankName
          ? `Final Galactic Gateway Entered! All Energy Gates Conquered · Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "All Rotating Energy Gates & Cosmic Gateway Cleared!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isQuantumClear) {
        const summary = rankName
          ? `3 Quantum Checkpoints Activated Before Collapse! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Quantum Exit Reached Before Tunnel Collapse!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isCrystalNebulaClear) {
        const gemsText = `${crystalCrystalsCollected ?? 5}/${crystalCrystalsTotal ?? 5} Rare Energy Crystals`;
        const summary = rankName
          ? `Prism Sanctuary Reached (${gemsText})! Rank: ${rankName}`
          : `Crystal Nebula Cleared (${gemsText})!`;
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isSlingshotClear) {
        const summary = rankName
          ? `All 3 Orbital Slingshot Arcs Cleared! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Planetary Gravity Assists Mastered & Deep Relay Reached!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isPulsarClear) {
        const summary = rankName
          ? `Pulsar Beam Pattern Evaded Before Overload! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Pulsar Escape Beacon Reached Safely!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isGalaxyEdgeClear) {
        const summary = rankName
          ? `Galactic Rim Boundary Breached! All Rim Gates & Anomalies Conquered · Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "Galactic Rim Boundary Breached! Final Outer-Galaxy Challenge Complete!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else if (isVictory || (level && level.index === LEVEL_DEFINITIONS.length - 1)) {
        const summary = rankName
          ? `All 8 Levels Complete! Rank: ${rankName} · ${Number(distanceTravelled ?? 0).toLocaleString()} km`
          : "All 8 Solar Sail Levels Completed!";
        this.completeUnlockEl.textContent = summary;
        this.completeUnlockEl.hidden = false;
      } else {
        this.completeUnlockEl.hidden = true;
      }
    }

    const hasNext =
      !isVictory &&
      !isFinaleClear &&
      !isGalaxyEdgeClear &&
      level &&
      level.index + 1 < LEVEL_DEFINITIONS.length &&
      this.gameplayScene.levels.isUnlocked(level.index + 1);
    if (this.nextLevelBtn) {
      this.nextLevelBtn.hidden = !hasNext;
    }
    if (this.completeModal) {
      this.completeModal.hidden = false;
    }
  }

  /**
   * Show the Game Over modal when hull breach exhausts emergency recoveries.
   * @param {object} payload
   */
  openGameOverModal({ reason, levelName, distanceTravelled, rankName }) {
    if (this.gameOverReasonEl) {
      this.gameOverReasonEl.textContent =
        reason || "Hull Integrity Lost — Spacecraft Disabled";
    }
    if (this.gameOverStatsEl) {
      this.gameOverStatsEl.textContent = `${levelName || "Expedition"} · ${Number(
        distanceTravelled ?? 0
      ).toLocaleString()} km · ${rankName || "Solar Cadet"}`;
    }
    if (this.gameOverModal) {
      this.gameOverModal.hidden = false;
    }
  }

  /**
   * Close the Game Over modal.
   */
  closeGameOverModal() {
    if (this.gameOverModal) {
      this.gameOverModal.hidden = true;
    }
  }

  /**
   * Close the Level Complete modal.
   * @param {boolean} [notify=true]
   */
  closeCompleteModal(notify = true) {
    if (this.completeModal) {
      this.completeModal.hidden = true;
    }
    if (notify) {
      this.callbacks.onContinueFreeSail?.();
    }
  }

  /**
   * Check whether either Level Select or Level Complete modal is open.
   * @returns {boolean}
   */
  isOpen() {
    return (
      Boolean(this.levelsModal && !this.levelsModal.hidden) ||
      Boolean(this.completeModal && !this.completeModal.hidden) ||
      Boolean(this.gameOverModal && !this.gameOverModal.hidden)
    );
  }

  /**
   * Synchronize lock/completed states across all 8 level cards.
   */
  syncLevels() {
    const summaries = this.gameplayScene.levels.getLevelSummaries();
    for (let i = 0; i < summaries.length; i += 1) {
      const btn = this.levelButtons[i];
      const info = summaries[i];
      if (!btn) continue;

      btn.disabled = !info.unlocked;
      btn.setAttribute("aria-disabled", String(!info.unlocked));
      btn.textContent = info.completed
        ? "Replay ✓"
        : info.unlocked
          ? "Launch"
          : "Locked";

      const badge = this.doc?.getElementById(`level-status-${i}`);
      if (badge) {
        badge.textContent = info.completed
          ? "Completed"
          : info.unlocked
            ? "Unlocked"
            : "Locked";
        badge.dataset.status = info.completed
          ? "completed"
          : info.unlocked
            ? "active"
            : "pending";
      }
    }
  }

  /**
   * Release bound listeners.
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
}
