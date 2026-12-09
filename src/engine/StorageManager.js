const SETTINGS_KEY = "solar_sail_settings_v1";
const SAVE_KEY = "solar_sail_run_save_v1";
const CAMPAIGN_KEY = "solar_sail_campaign_v1";

export const DEFAULT_SETTINGS = Object.freeze({
  masterVolume: 0.75,
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
  quality: "high",
  reducedMotion: false,
  touchControls: "auto",
});

/**
 * Persists user settings and saved run progress with safe memory fallback.
 */
export class StorageManager {
  /**
   * @param {Storage | null} [storage]
   */
  constructor(storage = null) {
    this._storage = storage ?? this._resolveStorage();
    this._memory = new Map();
  }

  /**
   * Load persisted settings merged with defaults.
   * @returns {object}
   */
  loadSettings() {
    const raw = this._getItem(SETTINGS_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  /**
   * Persist settings object.
   * @param {object} settings
   * @returns {object}
   */
  saveSettings(settings) {
    const merged = { ...DEFAULT_SETTINGS, ...settings };
    this._setItem(SETTINGS_KEY, JSON.stringify(merged));
    return merged;
  }

  /**
   * Reset settings back to defaults.
   * @returns {object}
   */
  resetSettings() {
    return this.saveSettings(DEFAULT_SETTINGS);
  }

  /**
   * Check whether a saved gameplay run is available for Continue.
   * @returns {boolean}
   */
  hasSavedRun() {
    return this.loadSave() !== null;
  }

  /**
   * Load the last saved run snapshot, or null if absent/invalid.
   * @returns {object | null}
   */
  loadSave() {
    const raw = this._getItem(SAVE_KEY);
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed.distanceTravelled !== "number" ||
        typeof parsed.sailAngle !== "number"
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  /**
   * Save current gameplay progress for Continue.
   * @param {object} runState
   * @returns {object}
   */
  saveRun(runState) {
    const payload = {
      ...runState,
      updatedAt: Date.now(),
    };
    this._setItem(SAVE_KEY, JSON.stringify(payload));
    return payload;
  }

  /**
   * Delete any saved gameplay run.
   */
  clearSave() {
    this._removeItem(SAVE_KEY);
  }

  /**
   * Load campaign level unlocks and completed level IDs.
   * @returns {{ unlockedLevelIndex: number, completedLevelIds: string[], currentLevelIndex: number }}
   */
  loadCampaign() {
    const raw = this._getItem(CAMPAIGN_KEY);
    if (!raw) {
      return { unlockedLevelIndex: 0, completedLevelIds: [], currentLevelIndex: 0 };
    }
    try {
      const parsed = JSON.parse(raw);
      return {
        unlockedLevelIndex: Math.max(0, Number(parsed.unlockedLevelIndex ?? 0)),
        completedLevelIds: Array.isArray(parsed.completedLevelIds)
          ? parsed.completedLevelIds
          : [],
        currentLevelIndex: Math.max(0, Number(parsed.currentLevelIndex ?? 0)),
      };
    } catch {
      return { unlockedLevelIndex: 0, completedLevelIds: [], currentLevelIndex: 0 };
    }
  }

  /**
   * Persist campaign level unlocks and completion progress.
   * @param {object} campaign
   */
  saveCampaign(campaign) {
    this._setItem(CAMPAIGN_KEY, JSON.stringify(campaign));
  }

  _resolveStorage() {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage;
      }
    } catch {
      // Blocked storage falls back to in-memory map.
    }
    return null;
  }

  _getItem(key) {
    if (this._storage) {
      try {
        return this._storage.getItem(key);
      } catch {
        return this._memory.get(key) ?? null;
      }
    }
    return this._memory.get(key) ?? null;
  }

  _setItem(key, value) {
    this._memory.set(key, value);
    if (this._storage) {
      try {
        this._storage.setItem(key, value);
      } catch {
        // Keep in-memory copy when quota or privacy mode rejects writes.
      }
    }
  }

  _removeItem(key) {
    this._memory.delete(key);
    if (this._storage) {
      try {
        this._storage.removeItem(key);
      } catch {
        // Ignore storage errors.
      }
    }
  }
}
