import { CanvasManager } from "./CanvasManager.js";
import { EventBus } from "./EventBus.js";
import { InputManager } from "./InputManager.js";
import { SceneManager } from "./SceneManager.js";

/**
 * Core game engine orchestrating the requestAnimationFrame loop and shared systems.
 */
export class Game {
  /**
   * @param {object} options
   * @param {HTMLCanvasElement} options.canvas
   * @param {HTMLElement | null} [options.container]
   * @param {number} [options.maxDeltaTime=0.05]
   * @param {(callback: FrameRequestCallback) => number} [options.requestFrame]
   * @param {(id: number) => void} [options.cancelFrame]
   * @param {() => number} [options.now]
   */
  constructor(options) {
    if (!options || !options.canvas) {
      throw new Error("Game requires a canvas element.");
    }

    this.maxDeltaTime = options.maxDeltaTime ?? 0.05;
    this._requestFrame =
      options.requestFrame ??
      ((cb) => window.requestAnimationFrame(cb));
    this._cancelFrame =
      options.cancelFrame ??
      ((id) => window.cancelAnimationFrame(id));
    this._now =
      options.now ??
      (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));

    this.events = new EventBus();
    this.input = new InputManager(options.canvas);
    this.canvasManager = new CanvasManager(options.canvas, {
      container: options.container,
      onResize: (viewport) => {
        this.scenes.resize(viewport);
        this.events.emit("engine:resized", viewport);
      },
    });

    this.scenes = new SceneManager({
      events: this.events,
      input: this.input,
      canvasManager: this.canvasManager,
    });

    this.isRunning = false;
    this.isPaused = false;
    this.elapsedTime = 0;
    this.fps = 0;

    this._rafId = null;
    this._lastTimestamp = 0;
    this._fpsSampleTime = 0;
    this._fpsFrameCount = 0;

    this._tick = (timestamp) => {
      if (!this.isRunning) {
        return;
      }
      this._step(timestamp);
      this._rafId = this._requestFrame(this._tick);
    };

    this._onVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        this._lastTimestamp = this._now();
      }
    };
  }

  /**
   * Register a named scene on the engine's SceneManager.
   * @param {string} name
   * @param {object} scene
   * @returns {Game}
   */
  registerScene(name, scene) {
    this.scenes.register(name, scene);
    return this;
  }

  /**
   * Initialize systems, enter the initial scene, and start the requestAnimationFrame loop.
   * @param {string} initialSceneName
   */
  start(initialSceneName) {
    if (this.isRunning) {
      return;
    }

    this.input.attach();
    const viewport = this.canvasManager.init();
    this.scenes.resize(viewport);

    if (initialSceneName) {
      this.scenes.switchTo(initialSceneName);
    }

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this._onVisibilityChange);
    }

    this.isRunning = true;
    this.isPaused = false;
    this._lastTimestamp = this._now();
    this._fpsSampleTime = 0;
    this._fpsFrameCount = 0;

    this.events.emit("engine:started", { viewport });
    this._rafId = this._requestFrame(this._tick);
  }

  /**
   * Pause simulation updates while still rendering the current frame state.
   */
  pause() {
    if (!this.isRunning || this.isPaused) {
      return;
    }
    this.isPaused = true;
    this.events.emit("engine:paused", { paused: true });
  }

  /**
   * Resume simulation updates after a pause.
   */
  resume() {
    if (!this.isRunning || !this.isPaused) {
      return;
    }
    this.isPaused = false;
    this._lastTimestamp = this._now();
    this.events.emit("engine:paused", { paused: false });
  }

  /**
   * Toggle between paused and running simulation states.
   * @returns {boolean} New paused state.
   */
  togglePause() {
    if (this.isPaused) {
      this.resume();
    } else {
      this.pause();
    }
    return this.isPaused;
  }

  /**
   * Stop the game loop and release attached listeners and scene resources.
   */
  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    if (this._rafId !== null) {
      this._cancelFrame(this._rafId);
      this._rafId = null;
    }

    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this._onVisibilityChange);
    }

    this.input.detach();
    this.canvasManager.destroy();
    this.scenes.destroy();
    this.events.emit("engine:stopped");
  }

  /**
   * Execute a single frame step for update and rendering.
   * @param {number} timestamp
   */
  _step(timestamp) {
    const rawDt = Math.max(0, (timestamp - this._lastTimestamp) / 1000);
    this._lastTimestamp = timestamp;
    const dt = Math.min(rawDt, this.maxDeltaTime);

    this._trackFps(rawDt);

    if (!this.isPaused) {
      this.elapsedTime += dt;
      this.scenes.update(dt, {
        elapsedTime: this.elapsedTime,
        viewport: this.canvasManager.viewport,
        input: this.input,
        events: this.events,
      });
    }

    this.canvasManager.beginFrame();
    this.scenes.render(this.canvasManager.context, this.canvasManager.viewport);
    this.input.endFrame();
  }

  /**
   * Sample frames per second roughly twice per second and broadcast telemetry.
   * @param {number} rawDt
   */
  _trackFps(rawDt) {
    this._fpsSampleTime += rawDt;
    this._fpsFrameCount += 1;

    if (this._fpsSampleTime >= 0.5) {
      this.fps = Math.round(this._fpsFrameCount / this._fpsSampleTime);
      this._fpsSampleTime = 0;
      this._fpsFrameCount = 0;
      this.events.emit("engine:fps", { fps: this.fps });
    }
  }
}
