import { MainMenuUI } from "./MainMenuUI.js";
import { GameplayHudUI } from "./GameplayHudUI.js";
import { PauseMenuUI } from "./PauseMenuUI.js";
import { ModalManager } from "./ModalManager.js";
import { SailManagerUI } from "./SailManagerUI.js";
import { MissionsModalUI } from "./MissionsModalUI.js";
import { ProgressionModalUI } from "./ProgressionModalUI.js";
import { LevelSelectUI } from "./LevelSelectUI.js";

/**
 * Top-level UI router coordinating Main Menu, Gameplay HUD, Pause Screen, and Modals.
 */
export class UIManager {
  /**
   * @param {object} options
   * @param {import("../engine/Game.js").Game} options.game
   * @param {import("../engine/StorageManager.js").StorageManager} options.storage
   * @param {import("../engine/AudioManager.js").AudioManager} options.audio
   * @param {import("../scenes/SpaceScene.js").SpaceScene} options.menuScene
   * @param {import("../scenes/GameplayScene.js").GameplayScene} options.gameplayScene
   * @param {Document} [options.doc]
   * @param {Window | null} [options.win]
   */
  constructor(options) {
    this.game = options.game;
    this.storage = options.storage;
    this.audio = options.audio;
    this.menuScene = options.menuScene;
    this.gameplayScene = options.gameplayScene;
    this.doc = options.doc ?? (typeof document !== "undefined" ? document : null);
    this.win = options.win ?? (typeof window !== "undefined" ? window : null);

    this.mode = "menu";
    this.settings = this.storage.loadSettings();
    this.latestTelemetry = null;
    this._unsubscribers = [];

    this.mainMenu = new MainMenuUI({
      doc: this.doc,
      onPlay: () => this.startNewGame(),
      onContinue: () => this.continueGame(),
      onOpenLevels: () => this.openLevelsModal(),
      onHowToPlay: () => this.openModal("howToPlay"),
      onSettings: () => this.openModal("settings"),
      onToggleSound: () => this.toggleSound(),
    });

    this.hud = new GameplayHudUI({
      doc: this.doc,
      onPause: () => this.pauseGame(),
      onToggleSound: () => this.toggleSound(),
      onOpenHangar: () => this.openSailHangar(),
      onOpenInventory: () => this.openInventoryModal(),
      onOpenLevels: () => this.openLevelsModal(),
      onOpenMissions: () => this.openMissionsModal(),
      onToggleFold: () => {
        this.gameplayScene.toggleSailDeployment();
        this.audio.playUiClick();
      },
      onFieldRepair: () => {
        const res = this.gameplayScene.repairSailField();
        if (res.repaired > 0 || res.hullRepaired > 0) {
          this.audio.playObjectiveComplete();
        }
      },
      onUseRepairKit: () => {
        const res = this.gameplayScene.useRepairKit();
        if (res.success) {
          this.audio.playObjectiveComplete();
          this.saveCurrentRun();
        }
      },
      onTouchSteer: (dir) => this.gameplayScene.setTouchSteer(dir),
      onTouchBoost: (active) => {
        this.gameplayScene.setTouchBoost(active);
        if (active) {
          this.audio.playPulseBoost();
        }
      },
      onTouchBrake: (active) => this.gameplayScene.setTouchBrake(active),
    });

    this.pauseMenu = new PauseMenuUI({
      doc: this.doc,
      onResume: () => this.resumeGame(),
      onOpenHangar: () => this.openSailHangar(),
      onSettings: () => this.openModal("settings"),
      onHowToPlay: () => this.openModal("howToPlay"),
      onToggleSound: () => this.toggleSound(),
      onRestart: () => this.restartGame(),
      onMainMenu: () => this.returnToMainMenu(),
    });

    this.sailHangar = new SailManagerUI({
      doc: this.doc,
      gameplayScene: this.gameplayScene,
      onClose: () => this.closeSailHangar(),
      onChanged: () => {
        this.audio.playUiClick();
        this.gameplayScene._emitHudState();
        this.saveCurrentRun();
      },
    });

    this.missionsModal = new MissionsModalUI({
      doc: this.doc,
      gameplayScene: this.gameplayScene,
      onClose: () => this.closeMissionsModal(),
    });

    this.inventoryModal = new ProgressionModalUI({
      doc: this.doc,
      gameplayScene: this.gameplayScene,
      onClose: () => this.closeInventoryModal(),
      onChanged: () => {
        this.audio.playUiClick();
        this.gameplayScene._emitHudState();
        this.saveCurrentRun();
      },
    });

    this.levelSelect = new LevelSelectUI({
      doc: this.doc,
      gameplayScene: this.gameplayScene,
      onSelectLevel: (idx) => this.startLevelByIndex(idx),
      onClose: () => this.closeLevelsModal(),
      onNextLevel: () => {
        const nextIdx = Math.min(
          7,
          this.gameplayScene.levels.currentLevelIndex + 1
        );
        this.startLevelByIndex(nextIdx);
      },
      onReplayLevel: () => {
        this.startLevelByIndex(this.gameplayScene.levels.currentLevelIndex);
      },
      onContinueFreeSail: () => {
        this.game.resume();
      },
      onMainMenu: () => {
        this.returnToMainMenu();
      },
    });

    this.modals = new ModalManager({
      doc: this.doc,
      initialSettings: this.settings,
      onSettingsChange: (patch) => this.updateSettings(patch),
      onResetSettings: () => this.resetSettings(),
      onModalChange: (modalName) => {
        this.audio.playUiClick();
        if (!modalName && this.mode === "paused") {
          this.pauseMenu.setVisible(true);
        }
      },
    });

    this._hangarReturnMode = null;

    this._onKeyDown = (event) => {
      if (event.repeat) {
        return;
      }
      if (event.code === "Escape") {
        if (this.levelSelect.isOpen()) {
          this.levelSelect.closeLevels();
          this.levelSelect.closeCompleteModal();
          return;
        }
        if (this.inventoryModal.isOpen()) {
          this.inventoryModal.close();
          return;
        }
        if (this.missionsModal.isOpen()) {
          this.missionsModal.close();
          return;
        }
        if (this.sailHangar.isOpen()) {
          this.sailHangar.close();
          return;
        }
        if (this.modals.isOpen()) {
          this.modals.close();
          return;
        }
        if (this.mode === "playing") {
          this.pauseGame();
        } else if (this.mode === "paused") {
          this.resumeGame();
        }
      } else if (event.code === "KeyP") {
        if (
          this.modals.isOpen() ||
          this.sailHangar.isOpen() ||
          this.missionsModal.isOpen() ||
          this.inventoryModal.isOpen() ||
          this.levelSelect.isOpen()
        ) {
          return;
        }
        if (this.mode === "playing") {
          this.pauseGame();
        } else if (this.mode === "paused") {
          this.resumeGame();
        }
      } else if (
        event.code === "KeyF" &&
        this.mode === "playing" &&
        !this.sailHangar.isOpen() &&
        !this.missionsModal.isOpen() &&
        !this.inventoryModal.isOpen()
      ) {
        this.gameplayScene.toggleSailDeployment();
        this.audio.playUiClick();
      } else if (
        event.code === "KeyR" &&
        this.mode === "playing" &&
        !this.sailHangar.isOpen() &&
        !this.missionsModal.isOpen() &&
        !this.inventoryModal.isOpen()
      ) {
        const res = this.gameplayScene.repairSailField();
        if (res.repaired > 0 || res.hullRepaired > 0) {
          this.audio.playObjectiveComplete();
        }
      } else if (
        event.code === "KeyT" &&
        this.mode === "playing" &&
        !this.sailHangar.isOpen() &&
        !this.missionsModal.isOpen() &&
        !this.inventoryModal.isOpen()
      ) {
        const res = this.gameplayScene.useRepairKit();
        if (res.success) {
          this.audio.playObjectiveComplete();
          this.saveCurrentRun();
        }
      } else if (event.code === "KeyU") {
        if (this.sailHangar.isOpen()) {
          this.sailHangar.close();
        } else if (this.mode === "playing" || this.mode === "paused") {
          this.openSailHangar();
        }
      } else if (event.code === "KeyM") {
        if (this.missionsModal.isOpen()) {
          this.missionsModal.close();
        } else if (this.mode === "playing" || this.mode === "paused") {
          this.openMissionsModal();
        }
      } else if (event.code === "KeyI") {
        if (this.inventoryModal.isOpen()) {
          this.inventoryModal.close();
        } else if (this.mode === "playing" || this.mode === "paused") {
          this.openInventoryModal();
        }
      } else if (event.code === "KeyL") {
        if (this.levelSelect.isOpen()) {
          this.levelSelect.closeLevels();
        } else {
          this.openLevelsModal();
        }
      }
    };
  }

  /**
   * Initialize all UI components, apply persisted settings, and show the Main Menu.
   */
  init() {
    this.mainMenu.init();
    this.hud.init();
    this.pauseMenu.init();
    this.modals.init();
    this.sailHangar.init();
    this.missionsModal.init();
    this.inventoryModal.init();
    this.levelSelect.init();
    this.modals.close(false);
    this.sailHangar.close(false);
    this.missionsModal.close(false);
    this.inventoryModal.close(false);
    this.levelSelect.closeLevels(false);
    this.levelSelect.closeCompleteModal(false);
    this.levelSelect.closeGameOverModal();

    this.gameplayScene.levels.loadCampaignSnapshot(this.storage.loadCampaign());

    this.applySettings(this.settings);
    this.refreshSavedRunState();
    this._setMode("menu");

    this.audio.attachUnlockListeners(this.win);
    if (this.win && typeof this.win.addEventListener === "function") {
      this.win.addEventListener("keydown", this._onKeyDown);
    }

    const { events } = this.game;
    this._unsubscribers.push(
      events.on("hud:update", (telemetry) => {
        this.latestTelemetry = telemetry;
        this.hud.updateTelemetry(telemetry);
        if (this.mode === "playing" && !this.game.isPaused) {
          this.audio.updateMovementAudio(
            telemetry.shipSpeed ?? 0,
            Boolean(telemetry.isBoosting),
            (telemetry.sailEfficiencyPct ?? 0) / 100
          );
        } else {
          this.audio.silenceMovement();
        }
        if (this.mode === "paused") {
          this.pauseMenu.updateSummary(telemetry);
        }
      }),
      events.on("sail:updated", (sailState) => {
        this.audio.playSailDeploy(Boolean(sailState?.isDeployed));
      }),
      events.on("objective:completed", () => {
        this.audio.playObjectiveComplete();
        this.saveCurrentRun();
      }),
      events.on("beacon:collected", () => {
        this.audio.playObjectiveComplete();
        this.saveCurrentRun();
      }),
      events.on("destination:reached", () => {
        this.audio.playObjectiveComplete();
        this.saveCurrentRun();
      }),
      events.on("debris:salvaged", () => {
        this.audio.playUiClick();
      }),
      events.on("mission:completed", () => {
        this.audio.playMissionComplete();
        this.saveCurrentRun();
      }),
      events.on("level:completed", (payload) => {
        this.audio.playMissionComplete();
        this.audio.silenceMovement();
        this.storage.saveCampaign(this.gameplayScene.levels.toCampaignSnapshot());
        this.saveCurrentRun();
        this.game.pause();
        this.levelSelect.openCompleteModal(payload);
      }),
      events.on("mission:data_collected", () => {
        this.audio.playUiClick();
      }),
      events.on("mission:checkpoint_passed", () => {
        this.audio.playObjectiveComplete();
      }),
      events.on("passage:cleared", () => {
        this.audio.playObjectiveComplete();
      }),
      events.on("resource:collected", () => {
        this.audio.playUiClick();
        this.saveCurrentRun();
      }),
      events.on("ship:recovered", () => {
        this.audio.playPauseToggle(false);
        this.saveCurrentRun();
      }),
      events.on("game:over", (payload) => {
        this.audio.playCollision();
        this.audio.silenceMovement();
        this.game.pause();
        this.levelSelect.openGameOverModal(payload);
      }),
      events.on("ship:collision", () => {
        this.audio.playCollision();
      })
    );
  }

  /**
   * Start a fresh gameplay session from the Main Menu.
   */
  startNewGame() {
    this.startLevelByIndex(0);
  }

  /**
   * Launch a specific playable level (0..7) in gameplay mode.
   * @param {number} levelIndex
   */
  startLevelByIndex(levelIndex) {
    this.audio.playUiClick();
    this.modals.close(false);
    this.levelSelect.closeLevels(false);
    this.levelSelect.closeCompleteModal(false);
    this.levelSelect.closeGameOverModal();
    this.game.resume();
    this.game.scenes.switchTo("gameplay", { levelIndex });
    this.storage.saveCampaign(this.gameplayScene.levels.toCampaignSnapshot());
    this.saveCurrentRun();
    this._setMode("playing");
  }

  /**
   * Resume the saved gameplay run from local storage.
   */
  continueGame() {
    const snapshot = this.storage.loadSave();
    if (!snapshot) {
      this.refreshSavedRunState();
      return;
    }
    this.audio.playUiClick();
    this.modals.close(false);
    this.game.resume();
    this.game.scenes.switchTo("gameplay", { snapshot });
    this._setMode("playing");
  }

  /**
   * Pause active flight and open the Pause screen.
   */
  pauseGame() {
    if (this.mode !== "playing") {
      return;
    }
    this.saveCurrentRun();
    this.game.pause();
    this.audio.silenceMovement();
    this.audio.playPauseToggle(true);
    this.pauseMenu.updateSummary(this.latestTelemetry);
    this._setMode("paused");
  }

  /**
   * Resume active flight from the Pause screen.
   */
  resumeGame() {
    if (this.mode !== "paused") {
      return;
    }
    this.modals.close(false);
    this.game.resume();
    this.audio.playPauseToggle(false);
    this._setMode("playing");
  }

  /**
   * Restart the current flight immediately from the Pause screen.
   */
  restartGame() {
    this.audio.playUiClick();
    this.modals.close(false);
    this.levelSelect.closeCompleteModal(false);
    this.levelSelect.closeGameOverModal();
    this.game.resume();
    this.gameplayScene.resetRun();
    this.saveCurrentRun();
    this._setMode("playing");
  }

  /**
   * Save progress and return to the animated Main Menu.
   */
  returnToMainMenu() {
    this.audio.playUiClick();
    this.audio.silenceMovement();
    this.modals.close(false);
    this.levelSelect.closeLevels(false);
    this.levelSelect.closeCompleteModal(false);
    this.levelSelect.closeGameOverModal();
    this.saveCurrentRun();
    this.game.resume();
    this.game.scenes.switchTo("menu");
    this.refreshSavedRunState();
    this._setMode("menu");
  }

  /**
   * Open How to Play or Settings modal cleanly.
   * @param {"howToPlay" | "settings"} modalName
   */
  openModal(modalName) {
    this.audio.playUiClick();
    this.sailHangar.close(false);
    if (this.mode === "paused") {
      this.pauseMenu.setVisible(false);
    }
    this.modals.open(modalName);
  }

  /**
   * Open the Sail Management & Upgrades Hangar modal, pausing active flight.
   */
  openSailHangar() {
    this.audio.playUiClick();
    this.modals.close(false);
    this.missionsModal.close(false);
    this._hangarReturnMode = this.mode;
    if (this.mode === "playing") {
      this.game.pause();
    } else if (this.mode === "paused") {
      this.pauseMenu.setVisible(false);
    }
    this.sailHangar.open();
  }

  /**
   * Close the Sail Hangar modal and restore previous gameplay or pause state.
   */
  closeSailHangar() {
    this.audio.playUiClick();
    this.sailHangar.close(false);
    if (this._hangarReturnMode === "playing") {
      this.game.resume();
    } else if (this._hangarReturnMode === "paused") {
      this.pauseMenu.setVisible(true);
    }
    this._hangarReturnMode = null;
  }

  /**
   * Open the Missions Log modal, pausing active flight.
   */
  openMissionsModal() {
    this.audio.playUiClick();
    this.modals.close(false);
    this.sailHangar.close(false);
    this.missionsModal.close(false);
    this.inventoryModal.close(false);
    this._hangarReturnMode = this.mode;
    if (this.mode === "playing") {
      this.game.pause();
    } else if (this.mode === "paused") {
      this.pauseMenu.setVisible(false);
    }
    this.missionsModal.open();
  }

  /**
   * Close the Missions Log modal and restore previous gameplay or pause state.
   */
  closeMissionsModal() {
    this.audio.playUiClick();
    this.missionsModal.close(false);
    if (this._hangarReturnMode === "playing") {
      this.game.resume();
    } else if (this._hangarReturnMode === "paused") {
      this.pauseMenu.setVisible(true);
    }
    this._hangarReturnMode = null;
  }

  /**
   * Open the Resources & Progression modal, pausing active flight.
   */
  openInventoryModal() {
    this.audio.playUiClick();
    this.modals.close(false);
    this.sailHangar.close(false);
    this.missionsModal.close(false);
    this._hangarReturnMode = this.mode;
    if (this.mode === "playing") {
      this.game.pause();
    } else if (this.mode === "paused") {
      this.pauseMenu.setVisible(false);
    }
    this.inventoryModal.open();
  }

  /**
   * Close the Resources & Progression modal and restore previous state.
   */
  closeInventoryModal() {
    this.audio.playUiClick();
    this.inventoryModal.close(false);
    if (this._hangarReturnMode === "playing") {
      this.game.resume();
    } else if (this._hangarReturnMode === "paused") {
      this.pauseMenu.setVisible(true);
    }
    this._hangarReturnMode = null;
  }

  /**
   * Open the 8-Level Campaign Select modal.
   */
  openLevelsModal() {
    this.audio.playUiClick();
    this.modals.close(false);
    this.sailHangar.close(false);
    this.missionsModal.close(false);
    this.inventoryModal.close(false);
    this._hangarReturnMode = this.mode;
    if (this.mode === "playing") {
      this.game.pause();
    } else if (this.mode === "paused") {
      this.pauseMenu.setVisible(false);
    }
    this.levelSelect.openLevels();
  }

  /**
   * Close the Level Select modal and restore previous state.
   */
  closeLevelsModal() {
    this.audio.playUiClick();
    this.levelSelect.closeLevels(false);
    if (this._hangarReturnMode === "playing") {
      this.game.resume();
    } else if (this._hangarReturnMode === "paused") {
      this.pauseMenu.setVisible(true);
    }
    this._hangarReturnMode = null;
  }

  /**
   * Toggle global audio mute state across all UI controls.
   * @returns {boolean}
   */
  toggleSound() {
    const muted = this.audio.toggleMute();
    this.updateSettings({ muted });
    if (!muted) {
      this.audio.playUiClick();
    }
    return muted;
  }

  /**
   * Update, persist, and propagate settings changes.
   * @param {object} patch
   */
  updateSettings(patch) {
    const next = this.storage.saveSettings({ ...this.settings, ...patch });
    this.applySettings(next);
  }

  /**
   * Reset settings back to defaults.
   * @returns {object}
   */
  resetSettings() {
    const defaults = this.storage.resetSettings();
    this.applySettings(defaults);
    this.audio.playUiClick();
    return defaults;
  }

  /**
   * Apply settings to audio, scenes, HUD, and modals.
   * @param {object} settings
   */
  applySettings(settings) {
    this.settings = { ...settings };
    this.audio.applySettings(this.settings);
    this.game.canvasManager.setMaxDpr(
      this.settings.quality === "balanced" ? 1.25 : 2
    );
    this.menuScene.applySettings?.(this.settings);
    this.gameplayScene.applySettings?.(this.settings);
    this.hud.setTouchControlsMode(this.settings.touchControls);
    this.mainMenu.setMuted(Boolean(this.settings.muted));
    this.hud.setMuted(Boolean(this.settings.muted));
    this.pauseMenu.setMuted(Boolean(this.settings.muted));
    this.modals.syncSettingsUI(this.settings);
    if (this.doc?.documentElement?.dataset) {
      this.doc.documentElement.dataset.reducedMotion = String(
        Boolean(this.settings.reducedMotion)
      );
    }
    this.game.events.emit("settings:changed", this.settings);
  }

  /**
   * Persist current gameplay state for Continue.
   */
  saveCurrentRun() {
    if (this.game.scenes.currentName !== "gameplay") {
      return;
    }
    const snapshot = this.gameplayScene.getSaveSnapshot();
    this.storage.saveRun(snapshot);
  }

  /**
   * Refresh the Main Menu Continue button from storage.
   */
  refreshSavedRunState() {
    this.mainMenu.setSavedRun(this.storage.loadSave());
  }

  /**
   * Clean up subscriptions and DOM listeners.
   */
  destroy() {
    for (const off of this._unsubscribers) {
      off();
    }
    this._unsubscribers = [];

    if (this.win && typeof this.win.removeEventListener === "function") {
      this.win.removeEventListener("keydown", this._onKeyDown);
    }

    this.mainMenu.destroy();
    this.hud.destroy();
    this.pauseMenu.destroy();
    this.modals.destroy();
    this.sailHangar.destroy();
    this.missionsModal.destroy();
    this.inventoryModal.destroy();
    this.levelSelect.destroy();
  }

  _setMode(mode) {
    this.mode = mode;
    this.mainMenu.setVisible(mode === "menu");
    this.hud.setVisible(mode === "playing" || mode === "paused");
    this.pauseMenu.setVisible(mode === "paused");
  }
}
