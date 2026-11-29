/* app.js — Main bootstrapper, model loading, rAF loop, FPS pacing */

import { CAMERA_DEFAULTS, DETECTION_DEFAULTS } from "./config.js";
import { CameraManager, getCameraErrorMessage } from "./camera.js";
import { Calibrator } from "./calibrator.js";
import { initTrackers, detectFrame } from "./mediapipe.js";
import { extractFaceFeatures, computeFaceBox, analyzeHandPose, MemeClassifier } from "./detector.js";
import { MemeStore } from "./meme-store.js";
import { Renderer } from "./renderer.js";
import { UIManager } from "./ui.js";

// ── App State ──
let mirror = CAMERA_DEFAULTS.mirror;
let running = true;
let cycleIndex = -1;
let fpsEma = 30;
let prevFrameTime = 0;

// ── Modules ──
const camera = new CameraManager();
const ui = new UIManager();
const memeStore = new MemeStore();
let calibrator, classifier, renderer, trackers;

// ── Clean Mode (for Google Meet tab sharing) ──
const urlParams = new URLSearchParams(window.location.search);
const isCleanMode = urlParams.has("clean");

async function main() {
  const videoEl = document.getElementById("camera-video");
  const canvas = document.getElementById("output-canvas");

  if (isCleanMode) {
    document.body.classList.add("clean-mode");
  }

  try {
    // 1. Load MediaPipe models with progress
    ui.updateLoading(0.05, "Đang khởi tạo...");
    trackers = await initTrackers((status) => {
      ui.updateLoading(status.progress, status.label);
    });

    // 2. Initialize camera
    ui.updateLoading(0.95, "Đang mở camera...");
    await camera.init(videoEl, { width: CAMERA_DEFAULTS.width, height: CAMERA_DEFAULTS.height });

    // 3. Initialize meme store
    ui.updateLoading(0.97, "Đang tạo meme...");
    await memeStore.init();

    // 4. Initialize calibrator & classifier
    calibrator = new Calibrator({
      targetFrames: DETECTION_DEFAULTS.autoCalibrateFrames,
      loadSaved: true,
    });
    classifier = new MemeClassifier(memeStore.configs, calibrator);

    // 5. Initialize renderer
    renderer = new Renderer(canvas);

    // 6. Build UI
    if (!isCleanMode) {
      ui.buildGallery(memeStore, handleMemeClick, handleMemeReplace);
      ui.setupKeyboard({
        toggleHud: () => ui.toggleHud(),
        calibrate: () => {
          classifier.setManualOverride(null);
          calibrator.start(DETECTION_DEFAULTS.manualCalibrateFrames);
        },
        toggleMirror: () => { mirror = !mirror; },
        toggleBox: () => { renderer.drawFaceBox = !renderer.drawFaceBox; },
        clearOverride: () => { classifier.setManualOverride(null); cycleIndex = -1; },
        cyclePrev: () => cycleMeme(-1),
        cycleNext: () => cycleMeme(1),
        quit: () => { running = false; },
        hotkeyPress: (key) => {
          const meme = memeStore.getByHotkey(key);
          if (meme) classifier.setManualOverride(meme.id);
        },
      });
    }

    // 7. Hide loading, start loop
    ui.hideLoading();
    prevFrameTime = performance.now();
    requestAnimationFrame(loop);

  } catch (err) {
    console.error("Meme Camera initialization failed:", err);
    if (err.name && (err.name.includes("NotAllowed") || err.name.includes("NotFound") || err.name.includes("NotReadable"))) {
      ui.showError(getCameraErrorMessage(err));
    } else {
      ui.showError(`❌ Lỗi khởi tạo: ${err.message}`);
    }
  }
}

function loop(now) {
  if (!running) {
    camera.stop();
    return;
  }
  requestAnimationFrame(loop);

  if (!camera.isReady()) return;

  // FPS calculation
  const dt = Math.max(1, now - prevFrameTime);
  prevFrameTime = now;
  fpsEma = 0.9 * fpsEma + 0.1 * (1000 / dt);

  const videoEl = camera.videoEl;
  const vw = camera.videoWidth;
  const vh = camera.videoHeight;

  renderer.resize(vw, vh);

  // MediaPipe detection
  const { faceLandmarks, blendMap, hands } = detectFrame(trackers, videoEl, mirror);

  const faceDetected = !!faceLandmarks;
  const features = faceDetected ? extractFaceFeatures(blendMap, faceLandmarks) : {};
  const faceBox = faceDetected ? computeFaceBox(faceLandmarks, vw, vh) : null;

  // Hand gesture analysis
  let mouthPt = null, chinPt = null, faceNormWidth = 0.2;
  if (faceLandmarks && faceLandmarks.length > 454) {
    mouthPt = {
      x: 0.5 * (faceLandmarks[13].x + faceLandmarks[14].x),
      y: 0.5 * (faceLandmarks[13].y + faceLandmarks[14].y),
    };
    chinPt = faceLandmarks[152];
    if (faceBox && vw > 0) faceNormWidth = faceBox.width / vw;
  }

  const handLabels = hands.map(hand => {
    const label = analyzeHandPose(hand, mouthPt, chinPt, faceNormWidth);
    return label || "hand_other";
  });

  // Classification
  const { rawPose, zScores, activeMemeId } = classifier.update(handLabels, features, faceDetected);

  // Render: camera → meme → tracking box
  renderer.render(videoEl, mirror, activeMemeId, faceBox, memeStore);

  // Update UI
  if (!isCleanMode) {
    ui.updateHud({
      rawPose, activeMemeId,
      manualOverride: classifier.manualMemeId !== null,
      handsCount: hands.length,
      handLabels,
      features, zScores,
      fpsActual: fpsEma,
      faceDetected,
      calibrator,
      mirror,
    });
    ui.highlightMeme(activeMemeId);
  }
}

function handleMemeClick(memeId) {
  classifier.setManualOverride(memeId);
}

async function handleMemeReplace(memeId, file, thumbEl) {
  try {
    await memeStore.replaceMeme(memeId, file);
    ui.updateThumbnail(memeId, memeStore);
    ui.updateStatus(`✅ Đã thay meme "${memeId}" bằng ${file.name}`);
  } catch (e) {
    ui.updateStatus(`❌ Lỗi thay meme: ${e.message}`);
  }
}

function cycleMeme(step) {
  const memes = memeStore.configs;
  if (memes.length === 0) return;
  cycleIndex = ((cycleIndex + step) % memes.length + memes.length) % memes.length;
  classifier.manualMemeId = memes[cycleIndex].id;
}

// ── Meet Guide ──
document.getElementById("btn-meet-guide")?.addEventListener("click", () => ui.toggleMeetModal());
document.getElementById("btn-close-meet")?.addEventListener("click", () => ui.toggleMeetModal());

// ── Camera Flip (mobile) ──
document.getElementById("btn-flip-cam")?.addEventListener("click", async () => {
  try {
    const isFront = await camera.flipCamera();
    mirror = isFront;
    ui.updateStatus(isFront ? "📷 Camera trước" : "📷 Camera sau");
  } catch (e) {
    ui.updateStatus(`❌ ${e.message}`);
  }
});

// ── Clean / Stream Mode button ──
document.getElementById("btn-clean-mode")?.addEventListener("click", () => {
  window.open(window.location.href.split("?")[0] + "?clean=1", "MemeCamera_Clean",
    "width=1280,height=720,menubar=no,toolbar=no,location=no,status=no");
});

// ── Cleanup ──
window.addEventListener("pagehide", () => {
  running = false;
  camera.stop();
  trackers?.faceLandmarker?.close();
  trackers?.handLandmarker?.close();
});

// ── Start ──
main();
