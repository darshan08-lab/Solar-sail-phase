/**
 * Controls the Pause & Resume overlay screen and action buttons.
 */
export class PauseMenuUI {
  /**
   * @param {object} options
   * @param {Document} [options.doc]
   * @param {() => void} options.onResume
   * @param {() => void} options.onSettings
   * @param {() => void} options.onHowToPlay
   * @param {() => void} options.onToggleSound
   * @param {() => void} options.onRestart
   * @param {() => void} options.onMainMenu
   */
  constructor(options) {
    const doc = options.doc ?? (typeof document !== "undefined" ? document : null);
    this.doc = doc;
    this.callbacks = options;

    this.root = doc?.getElementById("pause-screen") ?? null;
    this.resumeBtn = doc?.getElementById("btn-resume") ?? null;
    this.hangarBtn = doc?.getElementById("btn-pause-hangar") ?? null;
    this.settingsBtn = doc?.getElementById("btn-pause-settings") ?? null;
    this.howToPlayBtn = doc?.getElementById("btn-pause-how-to-play") ?? null;
    this.soundBtn = doc?.getElementById("btn-pause-sound") ?? null;
    this.restartBtn = doc?.getElementById("btn-restart") ?? null;
    this.mainMenuBtn = doc?.getElementById("btn-main-menu") ?? null;

    this.summaryDistanceEl = doc?.getElementById("pause-summary-distance") ?? null;
    this.summarySpeedEl = doc?.getElementById("pause-summary-speed") ?? null;
    this.summaryObjectiveEl = doc?.getElementById("pause-summary-objective") ?? null;

    this._cleanups = [];
  }

  /**
   * Bind all Pause screen button handlers.
   */
  init() {
    this._bindClick(this.resumeBtn, () => this.callbacks.onResume?.());
    this._bindClick(this.hangarBtn, () => this.callbacks.onOpenHangar?.());
    this._bindClick(this.settingsBtn, () => this.callbacks.onSettings?.());
    this._bindClick(this.howToPlayBtn, () => this.callbacks.onHowToPlay?.());
    this._bindClick(this.soundBtn, () => this.callbacks.onToggleSound?.());
    this._bindClick(this.restartBtn, () => this.callbacks.onRestart?.());
    this._bindClick(this.mainMenuBtn, () => this.callbacks.onMainMenu?.());
  }

  /**
   * Show or hide the Pause overlay screen.
   * @param {boolean} visible
   */
  setVisible(visible) {
    if (this.root) {
      this.root.hidden = !visible;
    }
  }

  /**
   * Update flight summary shown inside the Pause card.
   * @param {object | null} telemetry
   */
  updateSummary(telemetry) {
    if (!telemetry) {
      return;
    }
    if (this.summaryDistanceEl) {
      this.summaryDistanceEl.textContent = `${Math.round(
        telemetry.distanceTravelled ?? 0
      ).toLocaleString()} km`;
    }
    if (this.summarySpeedEl) {
      this.summarySpeedEl.textContent = `${Number(telemetry.shipSpeed ?? 0).toFixed(1)} km/s`;
    }
    if (this.summaryObjectiveEl && telemetry.objectiveTitle) {
      this.summaryObjectiveEl.textContent = telemetry.objectiveTitle;
    }
  }

  /**
   * Reflect current mute status on the Pause screen sound button.
   * @param {boolean} muted
   */
  setMuted(muted) {
    if (!this.soundBtn) {
      return;
    }
    this.soundBtn.setAttribute("aria-pressed", String(muted));
    this.soundBtn.textContent = muted ? "Sound: Muted" : "Sound: On";
  }

  /**
   * Remove bound event listeners.
   */
  destroy() {
    for (const off of this._cleanups) {
      off();
    }
    this._cleanups = [];
  }

  _bindClick(el, handler) {
    if (!el || typeof el.addEventListener !== "function") {
      return;
    }
    el.addEventListener("click", handler);
    this._cleanups.push(() => el.removeEventListener?.("click", handler));
  }
}
