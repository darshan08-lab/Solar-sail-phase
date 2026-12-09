/**
 * Manages named scenes and coordinates lifecycle hooks across the game loop.
 */
export class SceneManager {
  /**
   * @param {object} [context] Shared engine services passed to scenes.
   */
  constructor(context = {}) {
    this.context = context;
    /** @type {Map<string, object>} */
    this.scenes = new Map();
    this.currentName = null;
    this.currentScene = null;
    this._latestViewport = null;
  }

  /**
   * Register a scene instance under a unique name.
   * @param {string} name
   * @param {object} scene
   * @returns {SceneManager}
   */
  register(name, scene) {
    if (!name || !scene) {
      throw new Error("SceneManager.register requires a name and scene object.");
    }
    this.scenes.set(name, scene);
    return this;
  }

  /**
   * Switch to a registered scene, invoking exit/init/enter/resize hooks.
   * @param {string} name
   * @param {unknown} [transitionData]
   */
  switchTo(name, transitionData) {
    const nextScene = this.scenes.get(name);
    if (!nextScene) {
      throw new Error(`Scene "${name}" is not registered.`);
    }

    if (this.currentScene && typeof this.currentScene.exit === "function") {
      this.currentScene.exit();
    }

    this.currentName = name;
    this.currentScene = nextScene;

    if (!nextScene._initialized && typeof nextScene.init === "function") {
      nextScene.init(this.context);
      nextScene._initialized = true;
    }

    if (typeof nextScene.enter === "function") {
      nextScene.enter(transitionData);
    }

    if (this._latestViewport && typeof nextScene.resize === "function") {
      nextScene.resize(this._latestViewport);
    }
  }

  /**
   * Forward viewport resize events to the active scene.
   * @param {object} viewport
   */
  resize(viewport) {
    this._latestViewport = viewport;
    if (this.currentScene && typeof this.currentScene.resize === "function") {
      this.currentScene.resize(viewport);
    }
  }

  /**
   * Advance the active scene simulation by dt seconds.
   * @param {number} dt
   * @param {object} frameContext
   */
  update(dt, frameContext) {
    if (this.currentScene && typeof this.currentScene.update === "function") {
      this.currentScene.update(dt, frameContext);
    }
  }

  /**
   * Render the active scene onto the 2D canvas context.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} viewport
   */
  render(ctx, viewport) {
    if (this.currentScene && typeof this.currentScene.render === "function") {
      this.currentScene.render(ctx, viewport);
    }
  }

  /**
   * Clean up all registered scenes.
   */
  destroy() {
    if (this.currentScene && typeof this.currentScene.exit === "function") {
      this.currentScene.exit();
    }
    for (const scene of this.scenes.values()) {
      if (typeof scene.destroy === "function") {
        scene.destroy();
      }
    }
    this.scenes.clear();
    this.currentScene = null;
    this.currentName = null;
  }
}
