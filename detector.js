/* detector.js — Face expression features, hand gesture classification, meme classifier with hysteresis */

import { DETECTION_DEFAULTS } from "./config.js";

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

// ── Face expression feature extraction (from blendshapes) ──

export function extractFaceFeatures(blendMap, faceLandmarks) {
  const b = (name) => blendMap[name] ?? 0;

  const squint = 0.5 * (b("eyeSquintLeft") + b("eyeSquintRight")) +
                 0.35 * 0.5 * (b("browDownLeft") + b("browDownRight"));
  const wide = 0.5 * (b("eyeWideLeft") + b("eyeWideRight"));
  const jaw_open = b("jawOpen");
  const smile = 0.5 * (b("mouthSmileLeft") + b("mouthSmileRight"));
  const frown = 0.5 * (b("mouthFrownLeft") + b("mouthFrownRight")) + 0.45 * b("browInnerUp");
  const pucker = 0.85 * b("mouthPucker") + 0.25 * b("mouthFunnel");
  const brow_down = 0.5 * (b("browDownLeft") + b("browDownRight"));
  const brow_up = 0.5 * (b("browOuterUpLeft") + b("browOuterUpRight"));
  const smirk = Math.abs(b("mouthSmileLeft") - b("mouthSmileRight")) +
                0.4 * Math.abs(b("browOuterUpLeft") - b("browOuterUpRight"));

  let head_turn = 0;
  if (faceLandmarks && faceLandmarks.length > 454) {
    const nose = faceLandmarks[1];
    const leftCheek = faceLandmarks[234];
    const rightCheek = faceLandmarks[454];
    const cheekSpan = Math.max(1e-4, Math.abs(rightCheek.x - leftCheek.x));
    const midX = 0.5 * (leftCheek.x + rightCheek.x);
    head_turn = Math.min(1, Math.abs(nose.x - midX) / (0.5 * cheekSpan));
  }

  return {
    squint: clamp01(squint),
    wide: clamp01(wide),
    jaw_open: clamp01(jaw_open),
    smile: clamp01(smile),
    frown: clamp01(frown),
    pucker: clamp01(pucker),
    brow_down: clamp01(brow_down),
    brow_up: clamp01(brow_up),
    smirk: clamp01(smirk),
    head_turn: clamp01(head_turn),
  };
}

// ── Face bounding box ──

export function computeFaceBox(faceLandmarks, w, h) {
  if (!faceLandmarks || faceLandmarks.length === 0) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const pt of faceLandmarks) {
    const px = pt.x * w, py = pt.y * h;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  const bw = Math.max(20, maxX - minX);
  const bh = Math.max(20, maxY - minY);
  return { cx: 0.5 * (minX + maxX), cy: 0.5 * (minY + maxY), width: bw, height: bh };
}

// ── Hand gesture classification ──

export function analyzeHandPose(handLandmarks, mouthPt, chinPt, faceNormWidth = 0.2) {
  if (handLandmarks.length < 21) return null;

  const wrist = handLandmarks[0];
  const pinkyMcp = handLandmarks[17];
  const thumbIp = handLandmarks[3];
  const thumbTip = handLandmarks[4];

  const thumbExt = dist(thumbTip, pinkyMcp) > dist(thumbIp, pinkyMcp) * 1.15;

  const fingerPairs = [[8, 6], [12, 10], [16, 14], [20, 18]];
  const fingersExt = fingerPairs.map(([tip, pip]) =>
    dist(handLandmarks[tip], wrist) > dist(handLandmarks[pip], wrist) * 1.12
  );
  const [indexExt, middleExt, ringExt, pinkyExt] = fingersExt;

  const indexTip = handLandmarks[8];
  const indexMcp = handLandmarks[5];
  const middleTip = handLandmarks[12];
  const scale = Math.max(0.08, faceNormWidth);

  // Shush: index finger on lips
  if (mouthPt && indexExt && !middleExt && !ringExt && !pinkyExt &&
      indexTip.y < indexMcp.y && dist(indexTip, mouthPt) < 0.55 * scale) {
    return "shush";
  }

  // Thinking: hand near chin
  if (chinPt) {
    const nearChin = Math.min(dist(indexTip, chinPt), dist(middleTip, chinPt), dist(thumbTip, chinPt));
    if (nearChin < 0.62 * scale && !(indexExt && middleExt && ringExt && pinkyExt)) {
      return "thinking";
    }
  }

  // Open palm
  if (indexExt && middleExt && ringExt && pinkyExt) return "open_palm";

  // Peace sign
  if (indexExt && middleExt && !ringExt && !pinkyExt) return "peace_sign";

  // Thumbs up
  if (thumbExt && !indexExt && !middleExt && !ringExt && !pinkyExt) {
    if (thumbTip.y < handLandmarks[2].y) return "thumbs_up";
  }

  return null;
}

// ── Meme Classifier with temporal hysteresis ──

export class MemeClassifier {
  constructor(memes, calibrator, {
    sigmaThreshold = DETECTION_DEFAULTS.sigmaThreshold,
    minRawFloor = DETECTION_DEFAULTS.minRawFloor,
    holdFrames = DETECTION_DEFAULTS.holdFrames,
    releaseFrames = DETECTION_DEFAULTS.releaseFrames,
  } = {}) {
    this.priorities = {};
    this.availableIds = new Set();
    for (const m of memes) {
      this.priorities[m.id] = m.priority;
      this.availableIds.add(m.id);
    }
    this.calibrator = calibrator;
    this.sigmaThreshold = sigmaThreshold;
    this.minRawFloor = minRawFloor;
    this.holdFrames = Math.max(1, holdFrames);
    this.releaseFrames = Math.max(1, releaseFrames);

    this.manualMemeId = null;
    this._activeId = null;
    this._candidateId = null;
    this._candidateStreak = 0;
    this._noneStreak = 0;
  }

  setManualOverride(memeId) {
    if (memeId !== null && this.manualMemeId === memeId) {
      this.manualMemeId = null;
    } else {
      this.manualMemeId = memeId;
    }
  }

  evaluateRawPose(handLabels, features, zScores) {
    const candidates = [];
    const add = (id, score) => {
      if (this.availableIds.has(id)) {
        candidates.push([this.priorities[id] || 50, score, id]);
      }
    };

    // Hand gestures
    const openPalms = handLabels.filter(l => l === "open_palm").length;
    if (openPalms >= 2) add("absolute_cinema", 2.0);
    else if (openPalms === 1) add("hand_stop", 1.5);

    for (const lbl of handLabels) {
      if (["shush", "thinking", "peace_sign", "thumbs_up"].includes(lbl)) {
        add(lbl, 1.2);
      }
    }

    // Facial expressions
    const sig = this.sigmaThreshold;
    const floor = this.minRawFloor;

    const wideZ = zScores.wide || 0;
    const jawZ = zScores.jaw_open || 0;
    if ((wideZ > sig * 0.85 && jawZ > sig * 0.85) ||
        ((features.wide || 0) > 0.35 && (features.jaw_open || 0) > 0.32)) {
      add("shocked", wideZ + jawZ);
    }

    const smileZ = zScores.smile || 0;
    if (smileZ > sig && (features.smile || 0) > Math.max(floor, 0.32)) {
      add("laughing", smileZ + 0.5 * jawZ);
    }

    const squintZ = zScores.squint || 0;
    if (squintZ > sig && (features.squint || 0) > Math.max(floor, 0.28)) {
      add("squint", squintZ);
    }

    const frownZ = zScores.frown || 0;
    if (frownZ > sig && (features.frown || 0) > Math.max(floor, 0.24)) {
      add("sad_frown", frownZ);
    }

    const puckerZ = zScores.pucker || 0;
    if (puckerZ > sig && (features.pucker || 0) > Math.max(floor, 0.26)) {
      add("duck_pout", puckerZ);
    }

    const smirkZ = zScores.smirk || 0;
    const turnZ = zScores.head_turn || 0;
    if ((smirkZ > sig && (features.smirk || 0) > 0.22) ||
        (turnZ > sig * 1.1 && (features.head_turn || 0) > 0.42)) {
      add("smirk_side", smirkZ + turnZ);
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    return candidates[0][2];
  }

  update(handLabels, features, faceDetected) {
    if (faceDetected && this.calibrator.isCalibrating) {
      this.calibrator.update(features);
    }

    const zScores = faceDetected ? this.calibrator.zScores(features) : {};
    const rawPose = this.calibrator.isCalibrating
      ? null
      : this.evaluateRawPose(handLabels, features, zScores);

    if (this.manualMemeId !== null) {
      return { rawPose, zScores, activeMemeId: this.manualMemeId };
    }

    if (rawPose === null) {
      this._candidateId = null;
      this._candidateStreak = 0;
      if (this._activeId !== null) {
        this._noneStreak++;
        if (this._noneStreak >= this.releaseFrames) {
          this._activeId = null;
          this._noneStreak = 0;
        }
      }
    } else {
      this._noneStreak = 0;
      if (rawPose === this._activeId) {
        this._candidateId = rawPose;
        this._candidateStreak = this.holdFrames;
      } else if (rawPose === this._candidateId) {
        this._candidateStreak++;
        if (this._candidateStreak >= this.holdFrames) {
          this._activeId = rawPose;
        }
      } else {
        this._candidateId = rawPose;
        this._candidateStreak = 1;
        if (this.holdFrames === 1) this._activeId = rawPose;
      }
    }

    return { rawPose, zScores, activeMemeId: this._activeId };
  }
}
