/* ui.js — HUD overlay, meme gallery, keyboard shortcuts, Meet guide modal */

import { DEFAULT_MEMES, DETECTION_DEFAULTS } from "./config.js";

export class UIManager {
  constructor() {
    this.hudEl = document.getElementById("hud-overlay");
    this.galleryEl = document.getElementById("meme-gallery");
    this.loadingEl = document.getElementById("loading-screen");
    this.loadingLabel = document.getElementById("loading-label");
    this.loadingBar = document.getElementById("loading-bar-fill");
    this.statusEl = document.getElementById("status-bar");
    this.meetModalEl = document.getElementById("meet-modal");
    this.showHud = true;
    this._memeCards = {};
    this._activeHighlight = null;
  }

  // ── Loading Screen ──

  updateLoading(progress, label) {
    if (this.loadingBar) this.loadingBar.style.width = `${Math.round(progress * 100)}%`;
    if (this.loadingLabel) this.loadingLabel.textContent = label;
  }

  hideLoading() {
    if (this.loadingEl) this.loadingEl.classList.add("hidden");
  }

  showError(message) {
    if (this.loadingLabel) {
      this.loadingLabel.textContent = message;
      this.loadingLabel.style.color = "#FF6B6B";
    }
  }

  // ── HUD ──

  toggleHud() {
    this.showHud = !this.showHud;
    if (this.hudEl) this.hudEl.classList.toggle("hidden", !this.showHud);
    return this.showHud;
  }

  updateHud(data) {
    if (!this.hudEl || !this.showHud) return;

    const { rawPose, activeMemeId, manualOverride, handsCount, handLabels, features, zScores,
            fpsActual, faceDetected, calibrator, mirror } = data;

    const rawLabel = rawPose || "neutral";
    const activeLabel = activeMemeId || "none";
    const modeTag = manualOverride ? " [TEST]" : "";
    const handsStr = handLabels?.length ? handLabels.join(",") : "-";

    let html = `<span class="hud-line">raw: ${rawLabel}  active: ${activeLabel}${modeTag}  hands: ${handsCount} (${handsStr})  fps: ${fpsActual.toFixed(1)}</span>`;

    if (faceDetected && features) {
      const f = features;
      const z = zScores || {};
      html += `<span class="hud-line">squint ${f.squint?.toFixed(2)} (${(z.squint||0).toFixed(1)}σ)  wide ${f.wide?.toFixed(2)} (${(z.wide||0).toFixed(1)}σ)  jaw ${f.jaw_open?.toFixed(2)} (${(z.jaw_open||0).toFixed(1)}σ)  smile ${f.smile?.toFixed(2)} (${(z.smile||0).toFixed(1)}σ)</span>`;
      html += `<span class="hud-line">frown ${f.frown?.toFixed(2)} (${(z.frown||0).toFixed(1)}σ)  pucker ${f.pucker?.toFixed(2)} (${(z.pucker||0).toFixed(1)}σ)  smirk ${f.smirk?.toFixed(2)} (${(z.smirk||0).toFixed(1)}σ)  turn ${f.head_turn?.toFixed(2)}</span>`;
    } else {
      html += `<span class="hud-line hud-warn">face: NOT DETECTED (nhìn thẳng vào camera)</span>`;
    }

    if (calibrator?.isCalibrating) {
      const pct = Math.round(calibrator.progress * 100);
      html += `<span class="hud-line hud-cal">CALIBRATING... ${calibrator.framesCollected}/${calibrator.targetFrames} (${pct}%) — Giữ mặt bình thường!</span>`;
    } else {
      const ts = calibrator?.calibratedAt || "auto";
      html += `<span class="hud-line">cal=${ts} (σ = sigma above your neutral)</span>`;
    }

    html += `<span class="hud-line hud-keys">q/ESC quit | d HUD | c cal | m mirror | b box | 1-9,0,-,= test | [ ] cycle | Space clear</span>`;

    this.hudEl.innerHTML = html;
  }

  // ── Status Bar ──

  updateStatus(text) {
    if (this.statusEl) this.statusEl.textContent = text;
  }

  // ── Meme Gallery ──

  buildGallery(memeStore, onMemeClick, onMemeReplace) {
    if (!this.galleryEl) return;
    this.galleryEl.innerHTML = "";

    for (const meme of memeStore.configs) {
      const card = document.createElement("div");
      card.className = "meme-card";
      card.dataset.memeId = meme.id;
      card.title = `${meme.label}\n${meme.description}\nPhím: ${meme.hotkey}`;

      // Thumbnail
      const thumb = document.createElement("canvas");
      thumb.className = "meme-thumb";
      thumb.width = 80;
      thumb.height = 80;
      const frames = memeStore.getMemeFrames(meme.id);
      if (frames) {
        const src = frames.currentFrame(0);
        if (src) {
          const tCtx = thumb.getContext("2d");
          tCtx.drawImage(src, 0, 0, 80, 80);
        }
      }
      card.appendChild(thumb);

      // Label
      const lbl = document.createElement("span");
      lbl.className = "meme-label";
      lbl.textContent = meme.hotkey;
      card.appendChild(lbl);

      // Click to toggle manual override
      card.addEventListener("click", () => onMemeClick(meme.id));

      // Drag-drop to replace
      card.addEventListener("dragover", (e) => { e.preventDefault(); card.classList.add("drag-over"); });
      card.addEventListener("dragleave", () => card.classList.remove("drag-over"));
      card.addEventListener("drop", (e) => {
        e.preventDefault();
        card.classList.remove("drag-over");
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith("image/")) {
          onMemeReplace(meme.id, file, thumb);
        }
      });

      this.galleryEl.appendChild(card);
      this._memeCards[meme.id] = card;
    }
  }

  highlightMeme(memeId) {
    // Remove previous highlight
    if (this._activeHighlight && this._memeCards[this._activeHighlight]) {
      this._memeCards[this._activeHighlight].classList.remove("active");
    }
    // Add new highlight
    if (memeId && this._memeCards[memeId]) {
      this._memeCards[memeId].classList.add("active");
    }
    this._activeHighlight = memeId;
  }

  updateThumbnail(memeId, memeStore) {
    const card = this._memeCards[memeId];
    if (!card) return;
    const thumb = card.querySelector(".meme-thumb");
    if (!thumb) return;
    const frames = memeStore.getMemeFrames(memeId);
    if (frames) {
      const src = frames.currentFrame(0);
      if (src) {
        const tCtx = thumb.getContext("2d");
        tCtx.clearRect(0, 0, 80, 80);
        tCtx.drawImage(src, 0, 0, 80, 80);
      }
    }
  }

  // ── Meet Guide Modal ──

  toggleMeetModal() {
    if (this.meetModalEl) this.meetModalEl.classList.toggle("hidden");
  }

  // ── Keyboard Handler Setup ──

  setupKeyboard(callbacks) {
    document.addEventListener("keydown", (e) => {
      // Ignore when typing in inputs
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT") return;

      const key = e.key.toLowerCase();

      switch (key) {
        case "d": callbacks.toggleHud?.(); break;
        case "c": callbacks.calibrate?.(); break;
        case "m": callbacks.toggleMirror?.(); break;
        case "b": callbacks.toggleBox?.(); break;
        case " ": e.preventDefault(); callbacks.clearOverride?.(); break;
        case "[": callbacks.cyclePrev?.(); break;
        case "]": callbacks.cycleNext?.(); break;
        case "escape":
        case "q": callbacks.quit?.(); break;
        default:
          // Check meme hotkeys (1-9, 0, -, =)
          if (callbacks.hotkeyPress) callbacks.hotkeyPress(e.key);
          break;
      }
    });
  }
}
