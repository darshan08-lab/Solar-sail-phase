import { clamp } from "../utils/math.js";
import { DEFAULT_SETTINGS } from "./StorageManager.js";

/**
 * Procedural Web Audio controller for space ambience, movement hum,
 * sail deployment, collisions, mission fanfares, and UI feedback.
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
    this._movementNodes = null;
    this._unlockCleanups = [];
  }

  /**
   * Attach one-time user gesture listeners (iOS/Android/macOS/Windows autoplay unlock).
   * @param {EventTarget | null} [target]
   */
  attachUnlockListeners(
    target = typeof window !== "undefined" ? window : null
  ) {
    if (!target || typeof target.addEventListener !== "function") {
      return;
    }
    const events = ["pointerdown", "touchstart", "keydown"];
    const onGesture = () => {
      if (this.unlock()) {
        this._detachUnlockListeners();
      }
    };
    for (const type of events) {
      target.addEventListener(type, onGesture, { passive: true });
      this._unlockCleanups.push(() =>
        target.removeEventListener?.(type, onGesture)
      );
    }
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
      this.silenceMovement();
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
   * Start gentle ambient deep-space pad oscillators with slow filter modulation.
   */
  startAmbient() {
    if (!this.ctx || this._ambientRunning || this.settings.muted) {
      return;
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;
    filter.connect(this.musicGain);

    const freqs = [65.41, 98.0, 130.81, 196.0];
    const oscs = freqs.map((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = index % 2 === 1 ? "triangle" : "sine";
      osc.frequency.value = freq;
      gain.gain.value = index === 0 ? 0.14 : index === 3 ? 0.035 : 0.06;
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      return { osc, gain };
    });

    // Subtle slow LFO modulating ambient filter brightness.
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this._ambientNodes = { filter, oscs, lfo, lfoGain };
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
    try {
      this._ambientNodes.lfo?.stop();
      this._ambientNodes.lfo?.disconnect();
      this._ambientNodes.lfoGain?.disconnect();
    } catch {
      // Ignore already-stopped LFO.
    }
    this._ambientNodes.filter.disconnect();
    this._ambientNodes = null;
    this._ambientRunning = false;
  }

  /**
   * Modulate continuous ship movement & solar wind rush audio from flight telemetry.
   * @param {number} speed
   * @param {boolean} isBoosting
   * @param {number} sailEfficiency
   */
  updateMovementAudio(speed, isBoosting, sailEfficiency) {
    if (this.settings.muted || !this.ctx || !this.sfxGain) {
      this.silenceMovement();
      return;
    }

    if (!this._movementNodes) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 95;
      filter.type = "lowpass";
      filter.frequency.value = 260;
      gain.gain.value = 0;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start();

      this._movementNodes = { osc, filter, gain };
    }

    const now = this.ctx.currentTime;
    const speedFactor = clamp(speed / 180, 0, 1);
    const targetGain =
      speedFactor * (0.04 + sailEfficiency * 0.04) + (isBoosting ? 0.05 : 0);
    const targetFreq = 86 + speedFactor * 92 + (isBoosting ? 42 : 0);

    this._movementNodes.gain.gain.setTargetAtTime(targetGain, now, 0.08);
    this._movementNodes.osc.frequency.setTargetAtTime(targetFreq, now, 0.08);
  }

  /**
   * Fade ship movement hum to silence (used on pause, menu, or mute).
   */
  silenceMovement() {
    if (!this._movementNodes || !this.ctx) {
      return;
    }
    this._movementNodes.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }

  /**
   * Play a crisp UI button click tone.
   */
  playUiClick() {
    this._playTone({ freq: 540, endFreq: 720, duration: 0.065, gain: 0.16, type: "sine" });
  }

  /**
   * Play sail deployment (unfurl) or folding (stowing) sound cue.
   * @param {boolean} deployed
   */
  playSailDeploy(deployed) {
    this._playTone({
      freq: deployed ? 260 : 520,
      endFreq: deployed ? 640 : 210,
      duration: 0.19,
      gain: 0.18,
      type: "triangle",
    });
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
   * Play an ascending chime when an objective or checkpoint is reached.
   */
  playObjectiveComplete() {
    this._playTone({ freq: 523.25, endFreq: 783.99, duration: 0.24, gain: 0.2, type: "triangle" });
  }

  /**
   * Play a multi-note celebratory arpeggio when completing a mission or level.
   */
  playMissionComplete() {
    if (this.settings.muted || !this.unlock() || !this.ctx || !this.sfxGain) {
      return;
    }
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._playToneAt(this.ctx.currentTime + idx * 0.065, {
        freq,
        endFreq: freq * 1.02,
        duration: 0.2,
        gain: 0.15,
        type: "triangle",
      });
    });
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
    this._detachUnlockListeners();
    this.stopAmbient();
    if (this._movementNodes) {
      try {
        this._movementNodes.osc.stop();
        this._movementNodes.osc.disconnect();
        this._movementNodes.filter.disconnect();
        this._movementNodes.gain.disconnect();
      } catch {
        // Ignore already-stopped nodes.
      }
      this._movementNodes = null;
    }
    if (this.ctx && typeof this.ctx.close === "function") {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }

  _playTone(config) {
    if (this.settings.muted || !this.unlock() || !this.ctx || !this.sfxGain) {
      return;
    }
    this._playToneAt(this.ctx.currentTime, config);
  }

  _playToneAt(startTime, { freq, endFreq, duration, gain, type }) {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, endFreq),
      startTime + duration
    );

    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(env);
    env.connect(this.sfxGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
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

  _detachUnlockListeners() {
    for (const off of this._unlockCleanups) {
      off();
    }
    this._unlockCleanups = [];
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
