/* config.js — Default detection params + 12 starter meme configs */

export const DETECTION_DEFAULTS = {
  autoCalibrateFrames: 60,
  manualCalibrateFrames: 120,
  holdFrames: 4,
  releaseFrames: 6,
  smoothingAlpha: 0.35,
  sigmaThreshold: 2.6,
  minRawFloor: 0.22,
  stdFloor: 0.045,
};

export const OVERLAY_DEFAULTS = {
  drawFaceBox: true,
  faceBoxColor: "#E6D95A",
  defaultScale: 1.65,
  defaultOffsetY: -0.05,
};

export const CAMERA_DEFAULTS = {
  width: 1280,
  height: 720,
  fps: 30,
  mirror: true,
};

export const STARTER_THEMES = {
  hand_stop:       { bg: "#F0E0D2", badge: "STOP",    caption: "Thôi đủ rồi!",         accent: "#E15541" },
  absolute_cinema: { bg: "#20202A", badge: "CINEMA",  caption: "Tuyệt đối điện ảnh",    accent: "#F0CD50" },
  shush:           { bg: "#E4E8F5", badge: "SHH!",    caption: "Suỵt... im lặng",       accent: "#E15541" },
  thinking:        { bg: "#FCF0C3", badge: "HMMM?",   caption: "Đang suy nghĩ...",       accent: "#E15541" },
  peace_sign:      { bg: "#D7F5E1", badge: "PEACE",   caption: "Chill thôi bro",         accent: "#2DB86B" },
  thumbs_up:       { bg: "#DCF2FF", badge: "OK!",     caption: "Chuẩn không cần chỉnh",  accent: "#3B9CFF" },
  shocked:         { bg: "#FFE1D7", badge: "OMG!!",   caption: "Sốc quá trời!",          accent: "#FF5533" },
  laughing:        { bg: "#FFF6C8", badge: "HAHA",    caption: "Cười xỉu luôn",          accent: "#F0A020" },
  squint:          { bg: "#EBE1F5", badge: "-_-?",    caption: "Nghi ngờ lắm nha",       accent: "#9B6BDF" },
  sad_frown:       { bg: "#D7E1F0", badge: "T_T",     caption: "Tui thần ghê...",        accent: "#5577CC" },
  duck_pout:       { bg: "#FFE1F0", badge: ">3<",     caption: "Hôn đời rồi đó",        accent: "#E5559B" },
  smirk_side:      { bg: "#E6EEE1", badge: "BRUH",    caption: "Side-eye khinh bỉ",      accent: "#6B8F55" },
};

export const DEFAULT_MEMES = [
  { id: "hand_stop",       label: "Thôi đủ rồi (Stop Hand)",   hotkey: "1", priority: 100, scale: 1.8,  offsetY: -0.05, description: "Giơ bàn tay xoè ra phía trước / bên cạnh mặt" },
  { id: "absolute_cinema", label: "Absolute Cinema",            hotkey: "2", priority: 98,  scale: 2.0,  offsetY: -0.05, description: "Giơ cả 2 bàn tay xoè lên cao" },
  { id: "shush",           label: "Suỵt (Shush)",               hotkey: "3", priority: 95,  scale: 1.65, offsetY: -0.02, description: "Đặt ngón trỏ lên môi (suỵt)" },
  { id: "thinking",        label: "Đang suy nghĩ (Thinking)",   hotkey: "4", priority: 90,  scale: 1.65, offsetY: -0.02, description: "Đưa tay lên cằm hoặc má suy nghĩ" },
  { id: "peace_sign",      label: "Peace / Chill",              hotkey: "5", priority: 85,  scale: 1.65, offsetY: -0.05, description: "Giơ 2 ngón tay chữ V" },
  { id: "thumbs_up",       label: "Okela (Thumbs Up)",          hotkey: "6", priority: 82,  scale: 1.65, offsetY: -0.05, description: "Giơ ngón tay cái like" },
  { id: "shocked",         label: "Sốc / Bất ngờ (Shocked)",   hotkey: "7", priority: 70,  scale: 1.7,  offsetY: -0.04, description: "Mở to mắt + há miệng bất ngờ" },
  { id: "laughing",        label: "Cười xỉu (Laughing)",        hotkey: "8", priority: 65,  scale: 1.65, offsetY: -0.04, description: "Cười tươi / há miệng cười lớn" },
  { id: "squint",          label: "Nghi ngờ (Suspicious)",      hotkey: "9", priority: 60,  scale: 1.65, offsetY: -0.04, description: "Nheo mắt + cau mày nghi ngờ" },
  { id: "sad_frown",       label: "Buồn bã (Sad)",              hotkey: "0", priority: 55,  scale: 1.65, offsetY: -0.04, description: "Xụ miệng / nhíu lông mày buồn" },
  { id: "duck_pout",       label: "Bĩu môi / Hôn đời (Pout)",  hotkey: "-", priority: 52,  scale: 1.65, offsetY: -0.04, description: "Chụm môi / bĩu môi" },
  { id: "smirk_side",      label: "Side-eye / Khinh bỉ",        hotkey: "=", priority: 50,  scale: 1.65, offsetY: -0.04, description: "Ngoảnh mặt sang bên + cười nhếch mép" },
];
