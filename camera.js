/* camera.js — getUserMedia, device enumeration, facingMode switching */

export class CameraManager {
  constructor() {
    this.stream = null;
    this.videoEl = null;
    this.isFrontFacing = true;
    this._readyResolve = null;
    this._readyPromise = new Promise(r => { this._readyResolve = r; });
  }

  async init(videoEl, { width = 1280, height = 720 } = {}) {
    this.videoEl = videoEl;
    videoEl.setAttribute("autoplay", "");
    videoEl.setAttribute("playsinline", "");
    videoEl.setAttribute("muted", "");
    videoEl.muted = true;

    await this._requestCamera({ width, height, facingMode: "user" });
    this.isFrontFacing = true;
  }

  async _requestCamera({ width, height, facingMode }) {
    // Stop any existing tracks
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }

    const constraints = {
      video: {
        facingMode: facingMode,
        width: { ideal: width },
        height: { ideal: height },
      },
      audio: false,
    };

    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      // Fallback: try without specific constraints
      if (err.name === "OverconstrainedError") {
        this.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } else {
        throw err;
      }
    }

    this.videoEl.srcObject = this.stream;

    return new Promise((resolve, reject) => {
      this.videoEl.onloadedmetadata = () => {
        this.videoEl.play().then(() => {
          this._readyResolve?.();
          this._readyResolve = null;
          resolve();
        }).catch(reject);
      };
      this.videoEl.onerror = () => reject(new Error("Video element error"));
    });
  }

  async flipCamera({ width = 1280, height = 720 } = {}) {
    this.isFrontFacing = !this.isFrontFacing;
    const facingMode = this.isFrontFacing ? "user" : "environment";
    await this._requestCamera({ width, height, facingMode });
    return this.isFrontFacing;
  }

  get ready() { return this._readyPromise; }

  get videoWidth() { return this.videoEl?.videoWidth || 0; }
  get videoHeight() { return this.videoEl?.videoHeight || 0; }

  isReady() {
    return this.videoEl && this.videoEl.readyState >= 2 && this.videoEl.videoWidth > 0;
  }

  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
  }
}

export function getCameraErrorMessage(err) {
  switch (err.name) {
    case "NotAllowedError":
      return "⛔ Bạn đã từ chối quyền truy cập camera. Hãy cho phép camera trong cài đặt trình duyệt rồi tải lại trang.";
    case "NotFoundError":
      return "📷 Không tìm thấy webcam. Hãy kết nối camera rồi tải lại trang.";
    case "NotReadableError":
      return "🔒 Camera đang được ứng dụng khác sử dụng. Hãy tắt ứng dụng khác rồi thử lại.";
    case "OverconstrainedError":
      return "⚠️ Camera không hỗ trợ độ phân giải yêu cầu. Đang thử fallback...";
    default:
      return `❌ Lỗi camera: ${err.message || err.name}`;
  }
}
