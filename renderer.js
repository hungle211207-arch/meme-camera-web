/* renderer.js — Canvas 2D compositor: camera feed, EMA face box, meme overlay, face tracking box */

import { OVERLAY_DEFAULTS, DETECTION_DEFAULTS } from "./config.js";

export class Renderer {
  constructor(canvas, {
    smoothingAlpha = DETECTION_DEFAULTS.smoothingAlpha,
    drawFaceBox = OVERLAY_DEFAULTS.drawFaceBox,
    faceBoxColor = OVERLAY_DEFAULTS.faceBoxColor,
  } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.smoothingAlpha = smoothingAlpha;
    this.drawFaceBox = drawFaceBox;
    this.faceBoxColor = faceBoxColor;
    this._smoothedBox = null;
    this._lastMemeId = null;
    this._activeSinceMs = 0;
  }

  /**
   * Resize canvas backing to match video dimensions.
   */
  resize(videoWidth, videoHeight) {
    if (this.canvas.width !== videoWidth || this.canvas.height !== videoHeight) {
      this.canvas.width = videoWidth;
      this.canvas.height = videoHeight;
    }
  }

  /**
   * Draw camera feed with optional mirror flip.
   */
  drawCamera(videoEl, mirror) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.save();
    if (mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, w, h);
    ctx.restore();
  }

  /**
   * Apply EMA smoothing to face bounding box.
   */
  updateFaceBox(faceBox) {
    if (!faceBox) return this._smoothedBox;
    if (!this._smoothedBox) {
      this._smoothedBox = { ...faceBox };
      return this._smoothedBox;
    }

    const a = this.smoothingAlpha;
    this._smoothedBox = {
      cx: a * faceBox.cx + (1 - a) * this._smoothedBox.cx,
      cy: a * faceBox.cy + (1 - a) * this._smoothedBox.cy,
      width: a * faceBox.width + (1 - a) * this._smoothedBox.width,
      height: a * faceBox.height + (1 - a) * this._smoothedBox.height,
    };
    return this._smoothedBox;
  }

  /**
   * Render the active meme overlay onto the canvas.
   */
  drawMemeOverlay(memeId, faceBox, memeStore) {
    if (memeId !== this._lastMemeId) {
      this._lastMemeId = memeId;
      this._activeSinceMs = performance.now();
      if (memeId) memeStore.trackActiveChange(memeId);
    }

    const smoothed = this.updateFaceBox(faceBox);

    if (!memeId) return;

    const memeFrames = memeStore.getMemeFrames(memeId);
    const memeConfig = memeStore.getConfig(memeId);
    if (!memeFrames || !memeConfig) return;

    const elapsedMs = performance.now() - this._activeSinceMs;
    const frameSource = memeFrames.currentFrame(elapsedMs);
    if (!frameSource) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    let cx, cy, baseSize;
    if (smoothed) {
      cx = smoothed.cx;
      cy = smoothed.cy;
      baseSize = Math.max(smoothed.width, smoothed.height);
    } else {
      cx = w * 0.5;
      cy = h * 0.45;
      baseSize = Math.min(w, h) * 0.28;
    }

    const targetSize = Math.max(64, Math.round(baseSize * memeConfig.scale));
    const drawCy = cy + baseSize * memeConfig.offsetY;

    // Fit preserving aspect ratio
    const srcW = frameSource.width || frameSource.naturalWidth || 480;
    const srcH = frameSource.height || frameSource.naturalHeight || 480;
    const ratio = Math.min(targetSize / srcW, targetSize / srcH);
    const drawW = Math.max(8, Math.round(srcW * ratio));
    const drawH = Math.max(8, Math.round(srcH * ratio));

    ctx.drawImage(frameSource, cx - drawW * 0.5, drawCy - drawH * 0.5, drawW, drawH);
  }

  /**
   * Draw the face tracking box.
   */
  drawTrackingBox() {
    if (!this.drawFaceBox || !this._smoothedBox) return;

    const s = this._smoothedBox;
    const ctx = this.ctx;
    ctx.strokeStyle = this.faceBoxColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      s.cx - s.width * 0.52,
      s.cy - s.height * 0.52,
      s.width * 1.04,
      s.height * 1.04,
    );
  }

  /**
   * Full render pass: camera → meme → tracking box.
   */
  render(videoEl, mirror, memeId, faceBox, memeStore) {
    this.drawCamera(videoEl, mirror);
    this.drawMemeOverlay(memeId, faceBox, memeStore);
    this.drawTrackingBox();
  }
}
