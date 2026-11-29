/* mediapipe.js — Load FaceLandmarker + HandLandmarker with progress & GPU→CPU fallback */

import {
  FilesetResolver,
  FaceLandmarker,
  HandLandmarker,
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs";

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm";
const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch (${res.status}): ${url}`);
  const total = Number(res.headers.get("content-length")) || 0;
  if (!res.body) return new Uint8Array(await res.arrayBuffer());

  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (total > 0) onProgress?.(loaded / total);
  }

  const buffer = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return buffer;
}

async function createWithFallback(createFn, vision, options) {
  try {
    return {
      instance: await createFn(vision, {
        ...options,
        baseOptions: { ...options.baseOptions, delegate: "GPU" },
      }),
      delegate: "GPU",
    };
  } catch (err) {
    console.warn("GPU delegate failed, falling back to CPU:", err);
    return {
      instance: await createFn(vision, {
        ...options,
        baseOptions: { ...options.baseOptions, delegate: "CPU" },
      }),
      delegate: "CPU",
    };
  }
}

export async function initTrackers(onStatus) {
  onStatus?.({ stage: "wasm", progress: 0.05, label: "Đang tải MediaPipe WASM runtime..." });
  const vision = await FilesetResolver.forVisionTasks(WASM_BASE);

  onStatus?.({ stage: "face", progress: 0.15, label: "Đang tải Face Landmarker..." });
  const faceBuffer = await fetchWithProgress(FACE_MODEL_URL, (p) =>
    onStatus?.({ stage: "face", progress: 0.15 + p * 0.35, label: `Face model ${Math.round(p * 100)}%` })
  );

  onStatus?.({ stage: "hand", progress: 0.52, label: "Đang tải Hand Landmarker..." });
  const handBuffer = await fetchWithProgress(HAND_MODEL_URL, (p) =>
    onStatus?.({ stage: "hand", progress: 0.52 + p * 0.3, label: `Hand model ${Math.round(p * 100)}%` })
  );

  onStatus?.({ stage: "compile", progress: 0.85, label: "Đang khởi tạo GPU delegate..." });

  const faceWrap = await createWithFallback(FaceLandmarker.createFromOptions, vision, {
    baseOptions: { modelAssetBuffer: faceBuffer },
    runningMode: "VIDEO",
    numFaces: 1,
    outputFaceBlendshapes: true,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });

  const handWrap = await createWithFallback(HandLandmarker.createFromOptions, vision, {
    baseOptions: { modelAssetBuffer: handBuffer },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });

  onStatus?.({ stage: "done", progress: 1.0, label: "Sẵn sàng!" });

  return {
    faceLandmarker: faceWrap.instance,
    handLandmarker: handWrap.instance,
    delegates: { face: faceWrap.delegate, hand: handWrap.delegate },
  };
}

let _lastTs = -1;

export function detectFrame(trackers, videoEl, mirror) {
  let ts = Math.floor(performance.now());
  if (ts <= _lastTs) ts = _lastTs + 1;
  _lastTs = ts;

  const faceRes = trackers.faceLandmarker.detectForVideo(videoEl, ts);
  const handRes = trackers.handLandmarker.detectForVideo(videoEl, ts);

  const rawFace = faceRes.faceLandmarks?.[0] ?? null;
  const faceLandmarks = rawFace
    ? rawFace.map((pt) => ({ x: mirror ? 1 - pt.x : pt.x, y: pt.y }))
    : null;

  const blendMap = {};
  const categories = faceRes.faceBlendshapes?.[0]?.categories;
  if (categories) {
    for (const c of categories) {
      blendMap[c.categoryName] = c.score;
    }
  }

  const hands = (handRes.landmarks ?? []).map((hand) =>
    hand.map((pt) => ({ x: mirror ? 1 - pt.x : pt.x, y: pt.y }))
  );

  return { faceLandmarks, blendMap, hands };
}
