/* meme-store.js — Starter meme generator, drag-drop upload, localStorage persistence */

import { DEFAULT_MEMES, STARTER_THEMES } from "./config.js";
import { MemeFrames, decodeGif } from "./gif-decoder.js";

const MEMES_KEY = "memeCamera_memes_v1";
const MEDIA_KEY = "memeCamera_media_v1";

/**
 * Generate a starter meme card on a 480×480 offscreen canvas.
 */
function generateStarterCard(memeId) {
  const theme = STARTER_THEMES[memeId] || { bg: "#EBEBEB", badge: memeId.toUpperCase().slice(0, 8), caption: memeId, accent: "#E15541" };
  const size = 480;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, size, size);

  // Accent border
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  // Inner rounded rect (glass card)
  const isDark = isColorDark(theme.bg);
  ctx.fillStyle = isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.75)";
  roundRect(ctx, 44, 52, size - 88, size - 184, 28);
  ctx.fill();
  ctx.strokeStyle = isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)";
  ctx.lineWidth = 3;
  roundRect(ctx, 44, 52, size - 88, size - 184, 28);
  ctx.stroke();

  // Big badge text
  ctx.fillStyle = theme.accent;
  ctx.font = "bold 72px 'Segoe UI', 'Inter', 'Arial', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(theme.badge, size / 2, 175);

  // Bottom caption pill
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  roundRect(ctx, 48, size - 114, size - 96, 58, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(40,40,40,0.5)";
  ctx.lineWidth = 2;
  roundRect(ctx, 48, size - 114, size - 96, 58, 16);
  ctx.stroke();

  ctx.fillStyle = "#141419";
  ctx.font = "600 26px 'Segoe UI', 'Inter', 'Arial', sans-serif";
  ctx.fillText(theme.caption, size / 2, size - 85);

  // Hint text
  ctx.fillStyle = isDark ? "rgba(255,255,255,0.5)" : "rgba(30,30,35,0.45)";
  ctx.font = "16px 'Segoe UI', sans-serif";
  ctx.fillText("Kéo thả ảnh meme để thay thế", size / 2, size - 30);

  return canvas;
}

function isColorDark(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r + g + b) < 300;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Load an image from a data URL and return a MemeFrames object.
 */
async function loadMemeFromDataUrl(dataUrl) {
  if (dataUrl.startsWith("data:image/gif")) {
    const resp = await fetch(dataUrl);
    const ab = await resp.arrayBuffer();
    const frames = decodeGif(ab);
    if (frames.length > 0) return MemeFrames.fromGifFrames(frames);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(MemeFrames.fromImage(img));
    img.onerror = reject;
    img.src = dataUrl;
  });
}

/**
 * Read a File as a data URL, downscaling if too large.
 */
async function fileToDataUrl(file, maxDim = 512) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;

      // For GIFs, keep as-is (animated frames would be lost by canvas re-encoding)
      if (file.type === "image/gif") {
        resolve(dataUrl);
        return;
      }

      // For static images, downscale if needed
      const img = new Image();
      img.onload = () => {
        if (img.width <= maxDim && img.height <= maxDim) {
          resolve(dataUrl);
          return;
        }
        const ratio = Math.min(maxDim / img.width, maxDim / img.height);
        const w = Math.round(img.width * ratio);
        const h = Math.round(img.height * ratio);
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL("image/webp", 0.9));
      };
      img.onerror = reject;
      img.src = dataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export class MemeStore {
  constructor() {
    this.configs = [...DEFAULT_MEMES];
    this.assets = {};     // { [memeId]: MemeFrames }
    this.customMedia = {}; // { [memeId]: dataUrl }
    this._activeSince = {};
  }

  async init() {
    // Load any saved custom media
    this._loadCustomMedia();

    // Generate/load all meme assets
    for (const meme of this.configs) {
      if (this.customMedia[meme.id]) {
        try {
          this.assets[meme.id] = await loadMemeFromDataUrl(this.customMedia[meme.id]);
        } catch (e) {
          console.warn(`Failed to load custom meme ${meme.id}:`, e);
          this.assets[meme.id] = MemeFrames.fromImage(generateStarterCard(meme.id));
        }
      } else {
        this.assets[meme.id] = MemeFrames.fromImage(generateStarterCard(meme.id));
      }
    }
  }

  getMemeFrames(memeId) {
    return this.assets[memeId] || null;
  }

  getConfig(memeId) {
    return this.configs.find(m => m.id === memeId) || null;
  }

  getByHotkey(key) {
    return this.configs.find(m => m.hotkey === key) || null;
  }

  /**
   * Replace a meme's image with a user-uploaded file.
   */
  async replaceMeme(memeId, file) {
    const dataUrl = await fileToDataUrl(file);
    this.customMedia[memeId] = dataUrl;
    this.assets[memeId] = await loadMemeFromDataUrl(dataUrl);
    this._saveCustomMedia();
  }

  /**
   * Reset a meme to its starter card.
   */
  resetMeme(memeId) {
    delete this.customMedia[memeId];
    this.assets[memeId] = MemeFrames.fromImage(generateStarterCard(memeId));
    this._saveCustomMedia();
  }

  hasCustomImage(memeId) {
    return !!this.customMedia[memeId];
  }

  trackActiveChange(memeId) {
    if (!this._activeSince[memeId]) {
      this._activeSince[memeId] = performance.now();
    }
  }

  getElapsedMs(memeId) {
    return performance.now() - (this._activeSince[memeId] || performance.now());
  }

  clearActive(memeId) {
    delete this._activeSince[memeId];
  }

  _saveCustomMedia() {
    try {
      localStorage.setItem(MEDIA_KEY, JSON.stringify(this.customMedia));
    } catch (e) {
      console.warn("Storage quota exceeded. Some memes may not persist:", e);
    }
  }

  _loadCustomMedia() {
    try {
      const raw = localStorage.getItem(MEDIA_KEY);
      if (raw) this.customMedia = JSON.parse(raw);
    } catch (e) {
      this.customMedia = {};
    }
  }
}
