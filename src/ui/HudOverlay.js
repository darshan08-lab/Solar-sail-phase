/**
 * Minimal HUD controller wired to engine EventBus telemetry and pause controls.
 */
export class HudOverlay {
  /**
   * @param {object} options
   * @param {import("../engine/Game.js").Game} options.game
   * @param {Document} [options.doc]
   * @param {Window | null} [options.win]
   */
  constructor({
    game,
    doc = typeof document !== "undefined" ? document : null,
    win = typeof window !== "undefined" ? window : null,
  }) {
    this.game = game;
    this.doc = doc;
    this.win = win;

    this.telemetryPanel = doc?.getElementById("telemetry-panel") ?? null;
    this.fpsValue = doc?.getElementById("telemetry-fps") ?? null;
    this.viewportValue = doc?.getElementById("telemetry-viewport") ?? null;
    this.dprValue = doc?.getElementById("telemetry-dpr") ?? null;
    this.stateValue = doc?.getElementById("telemetry-state") ?? null;
    this.pauseBanner = doc?.getElementById("pause-banner") ?? null;
    this.telemetryBtn = doc?.getElementById("toggle-telemetry-btn") ?? null;
    this.pauseBtn = doc?.getElementById("toggle-pause-btn") ?? null;

    this._unsubscribers = [];
    this._onKeyDown = (event) => {
      if (event.repeat) {
        return;
      }
      if (event.code === "KeyH") {
        this.toggleTelemetry();
      } else if (event.code === "KeyP" || event.code === "Escape") {
        this.game.togglePause();
      }
    };
  }

  /**
   * Bind DOM controls, keyboard shortcuts, and engine events.
   */
  init() {
    if (this.telemetryBtn) {
      this.telemetryBtn.addEventListener("click", () => this.toggleTelemetry());
    }
    if (this.pauseBtn) {
      this.pauseBtn.addEventListener("click", () => this.game.togglePause());
    }

    if (this.win && typeof this.win.addEventListener === "function") {
      this.win.addEventListener("keydown", this._onKeyDown);
    }

    const { events } = this.game;
    this._unsubscribers.push(
      events.on("engine:fps", ({ fps }) => {
        if (this.fpsValue) {
          this.fpsValue.textContent = String(fps);
        }
      }),
      events.on("engine:resized", (viewport) => this._updateViewportInfo(viewport)),
      events.on("engine:started", ({ viewport }) => this._updateViewportInfo(viewport)),
      events.on("engine:paused", ({ paused }) => this._updatePauseState(paused))
    );
  }

  /**
   * Toggle visibility of the optional diagnostic telemetry panel.
   */
  toggleTelemetry() {
    if (!this.telemetryPanel) {
      return;
    }
    this.telemetryPanel.hidden = !this.telemetryPanel.hidden;
  }

  /**
   * Clean up event subscriptions and listeners.
   */
  destroy() {
    for (const unsubscribe of this._unsubscribers) {
      unsubscribe();
    }
    this._unsubscribers = [];

    if (this.win && typeof this.win.removeEventListener === "function") {
      this.win.removeEventListener("keydown", this._onKeyDown);
    }
  }

  /**
   * Update viewport dimension and DPR readouts.
   * @param {{ width: number, height: number, dpr: number }} viewport
   */
  _updateViewportInfo(viewport) {
    if (!viewport) {
      return;
    }
    if (this.viewportValue) {
      this.viewportValue.textContent = `${viewport.width}x${viewport.height}`;
    }
    if (this.dprValue) {
      this.dprValue.textContent = viewport.dpr.toFixed(2);
    }
  }

  /**
   * Reflect pause state in the HUD button, telemetry readout, and pause banner.
   * @param {boolean} paused
   */
  _updatePauseState(paused) {
    if (this.pauseBanner) {
      this.pauseBanner.hidden = !paused;
    }
    if (this.pauseBtn) {
      this.pauseBtn.textContent = paused ? "Resume" : "Pause";
    }
    if (this.stateValue) {
      this.stateValue.textContent = paused ? "Paused" : "Running";
    }
  }
}
