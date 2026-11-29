/* gif-decoder.js — Decode animated GIFs into pre-composited frame canvases using gifuct-js */

import { parseGIF, decompressFrames } from "https://cdn.jsdelivr.net/npm/gifuct-js@2.1.2/+esm";

/**
 * Decode a GIF ArrayBuffer into an array of { canvas, delayMs } frames.
 * Handles all GIF disposal methods correctly.
 */
export function decodeGif(arrayBuffer) {
  const gif = parseGIF(arrayBuffer);
  const rawFrames = decompressFrames(gif, true);

  if (rawFrames.length === 0) return [];

  const gifW = gif.lsd.width;
  const gifH = gif.lsd.height;

  // Accumulator canvas (maintains composite state across frames)
  const accCanvas = document.createElement("canvas");
  accCanvas.width = gifW;
  accCanvas.height = gifH;
  const accCtx = accCanvas.getContext("2d");

  // Temp canvas for painting each frame's patch
  const patchCanvas = document.createElement("canvas");
  const patchCtx = patchCanvas.getContext("2d");

  const frames = [];
  let prevFrame = null;
  let savedImageData = null;

  for (let i = 0; i < rawFrames.length; i++) {
    const frame = rawFrames[i];

    // Handle disposal of PREVIOUS frame before drawing current
    if (prevFrame) {
      const disposal = prevFrame.disposalType ?? 0;
      if (disposal === 2) {
        // Restore to background (clear previous frame area)
        accCtx.clearRect(prevFrame.dims.left, prevFrame.dims.top, prevFrame.dims.width, prevFrame.dims.height);
      } else if (disposal === 3) {
        // Restore to previous state
        if (savedImageData) {
          accCtx.putImageData(savedImageData, 0, 0);
        }
      }
      // disposal 0 or 1: do nothing (keep previous pixels)
    }

    // Save state before drawing if next frame might need disposal type 3
    if (frame.disposalType === 3) {
      savedImageData = accCtx.getImageData(0, 0, gifW, gifH);
    }

    // Paint current frame's patch
    const { width: pw, height: ph, left, top } = frame.dims;
    patchCanvas.width = pw;
    patchCanvas.height = ph;

    const patchImageData = patchCtx.createImageData(pw, ph);
    patchImageData.data.set(frame.patch);
    patchCtx.putImageData(patchImageData, 0, 0);
    accCtx.drawImage(patchCanvas, left, top);

    // Snapshot the accumulator into a standalone frame canvas
    const frameCanvas = document.createElement("canvas");
    frameCanvas.width = gifW;
    frameCanvas.height = gifH;
    frameCanvas.getContext("2d").drawImage(accCanvas, 0, 0);

    frames.push({
      canvas: frameCanvas,
      delayMs: Math.max(20, (frame.delay || 80)),
    });

    prevFrame = frame;
  }

  return frames;
}

/**
 * Wraps either a static image or decoded GIF frames into a uniform interface.
 */
export class MemeFrames {
  constructor() {
    this.frames = [];     // Array of { source: HTMLCanvasElement|HTMLImageElement, delayMs: number }
    this.totalDurationMs = 0;
    this.isAnimated = false;
  }

  static fromImage(img) {
    const mf = new MemeFrames();
    mf.frames = [{ source: img, delayMs: 1000 }];
    mf.totalDurationMs = 1000;
    mf.isAnimated = false;
    return mf;
  }

  static fromGifFrames(gifFrames) {
    const mf = new MemeFrames();
    mf.frames = gifFrames.map(f => ({ source: f.canvas, delayMs: f.delayMs }));
    mf.totalDurationMs = mf.frames.reduce((sum, f) => sum + f.delayMs, 0);
    mf.isAnimated = mf.frames.length > 1;
    return mf;
  }

  currentFrame(elapsedMs) {
    if (this.frames.length <= 1) return this.frames[0]?.source ?? null;
    const t = elapsedMs % this.totalDurationMs;
    let acc = 0;
    for (const frame of this.frames) {
      acc += frame.delayMs;
      if (t <= acc) return frame.source;
    }
    return this.frames[this.frames.length - 1].source;
  }
}
