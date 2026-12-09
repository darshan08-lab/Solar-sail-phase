import { clamp } from "../utils/math.js";
import { DEFAULT_SETTINGS } from "./StorageManager.js";

/**
 * Procedural Web Audio controller for UI feedback and ambient space soundscape.
 */
export class AudioManager {
  /**
   * @param {object} [options]
   * @param {object} [options.settings]
   * @param {() => AudioContext | null} [options.createContext]
   */
  constructor(options = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...(options.settings ?? {}) };
    this._createContext =
      options.createContext ?? (() => this._defaultContextFactory());

    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this._ambientNodes = null;
    this._ambientRunning = false;
  }

  /**
   * Initialize or resume the Web Audio context after a user gesture.
   * @returns {boolean}
   */
  unlock() {
    if (!this.ctx) {
      this.ctx = this._createContext();
      if (!this.ctx) {
        return false;
      }
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this._syncGains();
    }

    if (this.ctx.state === "suspended" && typeof this.ctx.resume === "function") {
      this.ctx.resume().catch(() => {});
    }

    if (!this._ambientRunning && !this.settings.muted) {
      this.startAmbient();
    }

    return true;
  }

  /**
   * Apply updated audio settings immediately.
   * @param {object} nextSettings
   */
  applySettings(nextSettings) {
    this.settings = { ...this.settings, ...nextSettings };
    this._syncGains();

    if (this.settings.muted) {
      this.stopAmbient();
    } else if (this.ctx && !this._ambientRunning) {
      this.startAmbient();
    }
  }

  /**
   * Toggle mute state and return the updated mute flag.
   * @returns {boolean}
   */
  toggleMute() {
    this.applySettings({ muted: !this.settings.muted });
    return this.settings.muted;
  }

  /**
   * Start gentle ambient deep-space pad oscillators.
   */
  startAmbient() {
    if (!this.ctx || this._ambientRunning || this.settings.muted) {
      return;
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;
    filter.connect(this.musicGain);

    const freqs = [65.41, 98.0, 130.81];
    const oscs = freqs.map((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = index === 1 ? "triangle" : "sine";
      osc.frequency.value = freq;
      gain.gain.value = index === 0 ? 0.14 : 0.06;
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      return { osc, gain };
    });

    this._ambientNodes = { filter, oscs };
    this._ambientRunning = true;
  }

  /**
   * Stop running ambient oscillators cleanly.
   */
  stopAmbient() {
    if (!this._ambientRunning || !this._ambientNodes) {
      return;
    }
    for (const { osc } of this._ambientNodes.oscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already-stopped oscillators.
      }
    }
    this._ambientNodes.filter.disconnect();
    this._ambientNodes = null;
    this._ambientRunning = false;
  }

  /**
   * Play a crisp UI button click tone.
   */
  playUiClick() {
    this._playTone({ freq: 540, endFreq: 720, duration: 0.065, gain: 0.16, type: "sine" });
  }

  /**
   * Play a subtle soft tone for pause/resume transitions.
   * @param {boolean} paused
   */
  playPauseToggle(paused) {
    this._playTone({
      freq: paused ? 420 : 320,
      endFreq: paused ? 260 : 520,
      duration: 0.14,
      gain: 0.18,
      type: "triangle",
    });
  }

  /**
   * Play an ascending chime when a flight objective is reached.
   */
  playObjectiveComplete() {
    this._playTone({ freq: 523.25, endFreq: 783.99, duration: 0.24, gain: 0.2, type: "triangle" });
  }

  /**
   * Play a soft solar-pulse boost cue.
   */
  playPulseBoost() {
    this._playTone({ freq: 240, endFreq: 480, duration: 0.16, gain: 0.15, type: "sine" });
  }

  /**
   * Play a low resonant impact cue on obstacle collision.
   */
  playCollision() {
    this._playTone({ freq: 150, endFreq: 58, duration: 0.22, gain: 0.24, type: "sawtooth" });
  }

  /**
   * Release audio context resources.
   */
  destroy() {
    this.stopAmbient();
    if (this.ctx && typeof this.ctx.close === "function") {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }

  _playTone({ freq, endFreq, duration, gain, type }) {
    if (this.settings.muted || !this.unlock() || !this.ctx || !this.sfxGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(env);
    env.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _syncGains() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : clamp(this.settings.masterVolume, 0, 1);
    const music = clamp(this.settings.musicVolume, 0, 1) * 0.35;
    const sfx = clamp(this.settings.sfxVolume, 0, 1);

    this.masterGain.gain.setTargetAtTime(master, now, 0.02);
    this.musicGain.gain.setTargetAtTime(music, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(sfx, now, 0.02);
  }

  _defaultContextFactory() {
    if (typeof window === "undefined") {
      return null;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    try {
      return new AudioCtx();
    } catch {
      return null;
    }
  }
}
