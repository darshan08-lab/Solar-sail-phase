/**
 * Coordinates the How to Play and Settings modals and binds persisted controls.
 */
export class ModalManager {
  /**
   * @param {object} options
   * @param {Document} [options.doc]
   * @param {object} options.initialSettings
   * @param {(patch: object) => void} options.onSettingsChange
   * @param {() => object} options.onResetSettings
   * @param {(modalName: string | null) => void} [options.onModalChange]
   */
  constructor(options) {
    const doc = options.doc ?? (typeof document !== "undefined" ? document : null);
    this.doc = doc;
    this.callbacks = options;
    this.settings = { ...options.initialSettings };
    this.activeModal = null;

    this.howToPlayModal = doc?.getElementById("how-to-play-modal") ?? null;
    this.closeHowToPlayBtn = doc?.getElementById("btn-close-how-to-play") ?? null;

    this.settingsModal = doc?.getElementById("settings-modal") ?? null;
    this.closeSettingsBtn = doc?.getElementById("btn-close-settings") ?? null;
    this.resetSettingsBtn = doc?.getElementById("btn-reset-settings") ?? null;

    this.masterSlider = doc?.getElementById("setting-master-volume") ?? null;
    this.masterValueEl = doc?.getElementById("setting-master-value") ?? null;
    this.musicSlider = doc?.getElementById("setting-music-volume") ?? null;
    this.musicValueEl = doc?.getElementById("setting-music-value") ?? null;
    this.sfxSlider = doc?.getElementById("setting-sfx-volume") ?? null;
    this.sfxValueEl = doc?.getElementById("setting-sfx-value") ?? null;
    this.mutedToggle = doc?.getElementById("setting-muted") ?? null;
    this.qualitySelect = doc?.getElementById("setting-quality") ?? null;
    this.reducedMotionToggle = doc?.getElementById("setting-reduced-motion") ?? null;
    this.touchControlsSelect = doc?.getElementById("setting-touch-controls") ?? null;

    this._cleanups = [];
  }

  /**
   * Bind modal close controls and live settings input events.
   */
  init() {
    this.syncSettingsUI(this.settings);

    this._bindEvent(this.closeHowToPlayBtn, "click", () => this.close());
    this._bindEvent(this.closeSettingsBtn, "click", () => this.close());
    this._bindEvent(this.resetSettingsBtn, "click", () => {
      const defaults = this.callbacks.onResetSettings?.();
      if (defaults) {
        this.syncSettingsUI(defaults);
      }
    });

    this._bindBackdropClose(this.howToPlayModal);
    this._bindBackdropClose(this.settingsModal);

    this._bindRange(this.masterSlider, "masterVolume");
    this._bindRange(this.musicSlider, "musicVolume");
    this._bindRange(this.sfxSlider, "sfxVolume");

    this._bindEvent(this.mutedToggle, "change", () => {
      this._emitPatch({ muted: Boolean(this.mutedToggle.checked) });
    });
    this._bindEvent(this.qualitySelect, "change", () => {
      this._emitPatch({ quality: this.qualitySelect.value });
    });
    this._bindEvent(this.reducedMotionToggle, "change", () => {
      this._emitPatch({ reducedMotion: Boolean(this.reducedMotionToggle.checked) });
    });
    this._bindEvent(this.touchControlsSelect, "change", () => {
      this._emitPatch({ touchControls: this.touchControlsSelect.value });
    });
  }

  /**
   * Open either "howToPlay" or "settings".
   * @param {"howToPlay" | "settings"} modalName
   */
  open(modalName) {
    this.close(false);
    this.activeModal = modalName;
    if (modalName === "howToPlay" && this.howToPlayModal) {
      this.howToPlayModal.hidden = false;
    } else if (modalName === "settings" && this.settingsModal) {
      this.settingsModal.hidden = false;
    }
    this.callbacks.onModalChange?.(this.activeModal);
  }

  /**
   * Close whichever modal is currently open.
   * @param {boolean} [notify=true]
   */
  close(notify = true) {
    const wasOpen = this.activeModal !== null;
    this.activeModal = null;
    if (this.howToPlayModal) {
      this.howToPlayModal.hidden = true;
    }
    if (this.settingsModal) {
      this.settingsModal.hidden = true;
    }
    if (notify && wasOpen) {
      this.callbacks.onModalChange?.(null);
    }
  }

  /**
   * Check whether any modal is currently open.
   * @returns {boolean}
   */
  isOpen() {
    return this.activeModal !== null;
  }

  /**
   * Synchronize Settings form controls to match a settings object.
   * @param {object} nextSettings
   */
  syncSettingsUI(nextSettings) {
    this.settings = { ...this.settings, ...nextSettings };
    this._setSliderValue(this.masterSlider, this.masterValueEl, this.settings.masterVolume);
    this._setSliderValue(this.musicSlider, this.musicValueEl, this.settings.musicVolume);
    this._setSliderValue(this.sfxSlider, this.sfxValueEl, this.settings.sfxVolume);

    if (this.mutedToggle) {
      this.mutedToggle.checked = Boolean(this.settings.muted);
    }
    if (this.qualitySelect) {
      this.qualitySelect.value = this.settings.quality ?? "high";
    }
    if (this.reducedMotionToggle) {
      this.reducedMotionToggle.checked = Boolean(this.settings.reducedMotion);
    }
    if (this.touchControlsSelect) {
      this.touchControlsSelect.value = this.settings.touchControls ?? "auto";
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

  _emitPatch(patch) {
    this.settings = { ...this.settings, ...patch };
    this.syncSettingsUI(this.settings);
    this.callbacks.onSettingsChange?.(patch);
  }

  _setSliderValue(slider, labelEl, ratio) {
    const pct = Math.round(Number(ratio ?? 0) * 100);
    if (slider) {
      slider.value = String(pct);
    }
    if (labelEl) {
      labelEl.textContent = `${pct}%`;
    }
  }

  _bindRange(slider, key) {
    this._bindEvent(slider, "input", () => {
      const value = Math.max(0, Math.min(100, Number(slider.value))) / 100;
      this._emitPatch({ [key]: value });
    });
  }

  _bindBackdropClose(modalEl) {
    this._bindEvent(modalEl, "click", (event) => {
      if (event.target === modalEl) {
        this.close();
      }
    });
  }

  _bindEvent(el, type, handler) {
    if (!el || typeof el.addEventListener !== "function") {
      return;
    }
    el.addEventListener(type, handler);
    this._cleanups.push(() => el.removeEventListener?.(type, handler));
  }
}
