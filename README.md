# Meme Camera Web 🎭📷

Phiên bản Web App của **Meme Camera** — chạy hoàn toàn trên trình duyệt (Chrome, Safari, Edge trên Windows, macOS, iPhone/iPad), không cần cài đặt Python.

## Tính năng
- Nhận diện biểu cảm khuôn mặt & cử chỉ tay theo thời gian thực bằng MediaPipe (`@mediapipe/tasks-vision`).
- Gắn 12 meme mẫu lên mặt như filter (kéo thả ảnh `.png`, `.jpg`, `.webp`, `.gif` động vào ô meme để thay bằng ảnh của bạn).
- Có **Stream Mode** (`?clean=1`) ẩn toàn bộ HUD & sidebar để share tab sang **Google Meet** hoặc đưa vào **OBS Virtual Camera** trên cả Windows và macOS.

---

## Cách chuyển thành Link để gửi cho bạn bè (GitHub Pages — Miễn phí)

1. Tạo một repository mới trên [GitHub](https://github.com/new) (ví dụ: `meme-camera-web`, để chế độ **Public**).
2. Tải toàn bộ file và thư mục bên trong `meme-camera-web` lên repository đó (có thể bấm **uploading an existing file** ngay trên web GitHub rồi kéo thả toàn bộ `index.html`, `styles.css`, `.nojekyll`, và thư mục `js/` vào, sau đó bấm **Commit changes**).
3. Vào tab **Settings** của repository → chọn mục **Pages** ở menu bên trái.
4. Tại mục **Build and deployment**:
   - **Source**: chọn `Deploy from a branch`
   - **Branch**: chọn `main` (thư mục `/ (root)`) → bấm **Save**.
5. Chờ khoảng 1–2 phút rồi F5 lại trang Settings → Pages, bạn sẽ thấy đường link dạng:
   `https://<ten-github-cua-ban>.github.io/meme-camera-web/`
6. Gửi link này cho bạn bè mở trên **macOS (Chrome / Safari)** hoặc điện thoại là chạy được ngay!

---

## Cách dùng trên Google Meet (cho máy bạn bè dùng macOS / Windows)
- **Cách 1 (Nhanh nhất, không cần cài thêm app):**
  1. Mở link Meme Camera → bấm nút **📺 Stream** để mở cửa sổ sạch (không có HUD/bảng điều khiển).
  2. Trong Google Meet, bấm **Present now (Trình bày ngay) → A tab (Một thẻ)** → chọn tab **Meme Camera**.
- **Cách 2 (Hiện trực tiếp vào ô Camera trên Meet):**
  1. Cài **OBS Studio** (có bản miễn phí cho macOS và Windows).
  2. Mở tab Stream (`?clean=1`) trên Chrome/Safari, cấp quyền camera.
  3. Trong OBS, dùng **Window Capture** (hoặc macOS Screen Capture) quay cửa sổ trình duyệt đó → bấm **Start Virtual Camera**.
  4. Trong Google Meet → **Settings (⚙) → Video → Camera** → chọn **OBS Virtual Camera**.
