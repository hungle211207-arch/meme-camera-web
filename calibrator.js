/* calibrator.js — Neutral-face baseline collector with z-scores, localStorage persistence */

import { DETECTION_DEFAULTS } from "./config.js";

const STORAGE_KEY = "memeCamera_calibration_v1";

export class Calibrator {
  constructor({
    targetFrames = DETECTION_DEFAULTS.autoCalibrateFrames,
    stdFloor = DETECTION_DEFAULTS.stdFloor,
    loadSaved = true,
  } = {}) {
    this.targetFrames = Math.max(10, targetFrames);
    this.stdFloor = stdFloor;
    this.isCalibrating = false;
    this.framesCollected = 0;
    this.calibratedAt = null;
    this._samples = {};
    this.means = {};
    this.stds = {};

    if (loadSaved && this._loadFromStorage()) {
      // Loaded successfully
    } else {
      this.start(this.targetFrames);
    }
  }

  get isReady() {
    return Object.keys(this.means).length > 0 && !this.isCalibrating;
  }

  get progress() {
    if (!this.isCalibrating) return this.isReady ? 1.0 : 0.0;
    return Math.min(1.0, this.framesCollected / this.targetFrames);
  }

  start(targetFrames = null) {
    if (targetFrames !== null) this.targetFrames = Math.max(10, targetFrames);
    this.isCalibrating = true;
    this.framesCollected = 0;
    this._samples = {};
  }

  update(features) {
    if (!this.isCalibrating) return false;

    for (const [key, value] of Object.entries(features)) {
      if (!this._samples[key]) this._samples[key] = [];
      this._samples[key].push(value);
    }

    this.framesCollected++;
    if (this.framesCollected >= this.targetFrames) {
      this._finalize();
      return true;
    }
    return false;
  }

  _finalize() {
    const means = {};
    const stds = {};

    for (const [key, values] of Object.entries(this._samples)) {
      const n = values.length;
      if (n === 0) continue;
      const mean = values.reduce((a, b) => a + b, 0) / n;
      const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / Math.max(1, n - 1);
      means[key] = mean;
      stds[key] = Math.max(this.stdFloor, Math.sqrt(variance));
    }

    this.means = means;
    this.stds = stds;
    this.isCalibrating = false;
    this.calibratedAt = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    this._samples = {};
    this._saveToStorage();
  }

  zScore(name, value) {
    if (Object.keys(this.means).length === 0) {
      return Math.max(0, value / this.stdFloor);
    }
    const mean = this.means[name] ?? 0;
    const std = Math.max(this.stdFloor, this.stds[name] ?? this.stdFloor);
    return Math.max(0, (value - mean) / std);
  }

  zScores(features) {
    const result = {};
    for (const [k, v] of Object.entries(features)) {
      result[k] = this.zScore(k, v);
    }
    return result;
  }

  _saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        calibratedAt: this.calibratedAt,
        framesCollected: this.framesCollected,
        means: this.means,
        stds: this.stds,
      }));
    } catch (e) {
      console.warn("Could not save calibration:", e);
    }
  }

  _loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data.means || Object.keys(data.means).length === 0) return false;

      this.means = {};
      this.stds = {};
      for (const [k, v] of Object.entries(data.means)) {
        this.means[k] = Number(v);
      }
      for (const [k, v] of Object.entries(data.stds)) {
        this.stds[k] = Math.max(this.stdFloor, Number(v));
      }
      this.framesCollected = data.framesCollected || this.targetFrames;
      this.calibratedAt = data.calibratedAt || null;
      this.isCalibrating = false;
      return true;
    } catch (e) {
      return false;
    }
  }

  clearSaved() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
  }
}
