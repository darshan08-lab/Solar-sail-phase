/**
 * Controls the space-themed Main Menu screen and its interactive buttons.
 */
export class MainMenuUI {
  /**
   * @param {object} options
   * @param {Document} [options.doc]
   * @param {() => void} options.onPlay
   * @param {() => void} options.onContinue
   * @param {() => void} options.onHowToPlay
   * @param {() => void} options.onSettings
   * @param {() => void} options.onToggleSound
   */
  constructor(options) {
    const doc = options.doc ?? (typeof document !== "undefined" ? document : null);
    this.doc = doc;
    this.root = doc?.getElementById("main-menu") ?? null;
    this.playBtn = doc?.getElementById("btn-play") ?? null;
    this.continueBtn = doc?.getElementById("btn-continue") ?? null;
    this.continueHint = doc?.getElementById("continue-meta") ?? null;
    this.levelsBtn = doc?.getElementById("btn-menu-levels") ?? null;
    this.howToPlayBtn = doc?.getElementById("btn-how-to-play") ?? null;
    this.settingsBtn = doc?.getElementById("btn-settings") ?? null;
    this.soundBtn = doc?.getElementById("btn-menu-sound") ?? null;

    this.callbacks = options;
    this._cleanups = [];
  }

  /**
   * Bind button click handlers.
   */
  init() {
    this._bindClick(this.playBtn, () => this.callbacks.onPlay?.());
    this._bindClick(this.continueBtn, () => {
      if (!this.continueBtn?.disabled) {
        this.callbacks.onContinue?.();
      }
    });
    this._bindClick(this.levelsBtn, () => this.callbacks.onOpenLevels?.());
    this._bindClick(this.howToPlayBtn, () => this.callbacks.onHowToPlay?.());
    this._bindClick(this.settingsBtn, () => this.callbacks.onSettings?.());
    this._bindClick(this.soundBtn, () => this.callbacks.onToggleSound?.());
  }

  /**
   * Show or hide the Main Menu screen.
   * @param {boolean} visible
   */
  setVisible(visible) {
    if (this.root) {
      this.root.hidden = !visible;
    }
  }

  /**
   * Enable or disable Continue based on saved run availability.
   * @param {object | null} savedRun
   */
  setSavedRun(savedRun) {
    const hasSave = Boolean(savedRun);
    if (this.continueBtn) {
      this.continueBtn.disabled = !hasSave;
      this.continueBtn.setAttribute("aria-disabled", String(!hasSave));
    }
    if (this.continueHint) {
      this.continueHint.textContent = hasSave
        ? `${Math.round(savedRun.distanceTravelled).toLocaleString()} km`
        : "No saved flight";
    }
  }

  /**
   * Update the Main Menu sound button label and pressed state.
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
      label.textContent = muted ? "Sound: Off" : "Sound: On";
    } else {
      this.soundBtn.textContent = muted ? "Sound: Off" : "Sound: On";
    }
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
