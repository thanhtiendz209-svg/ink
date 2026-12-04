# Ink Study trên Web, Windows & Điện thoại

Ứng dụng ghi chú viết tay, vẽ hình học không gian, chèn PDF tách dòng và học tập đa nền tảng (thuần HTML/CSS/JS + PWA, không cần backend hay build step).

## Tính năng nổi bật
- **Viết & vẽ mượt (60–120Hz)**: Bút bi, bút mực cảm ứng lực nhấn, bút chì, dạ quang; tối ưu bộ nhớ đệm khung hình tĩnh (`sceneCache`) và culling theo vùng nhìn.
- **Hình học phẳng & không gian chuẩn nét khuất**: Hình hộp, hình trụ, hình nón, hình cầu, tứ diện, hình chóp tứ giác, lăng trụ tam giác — **cạnh thấy vẽ nét liền, cạnh khuất vẽ nét đứt rõ ràng** (hỗ trợ tô màu xô).
- **Tùy chỉnh giấy & màu sắc**: Chọn kiểu giấy (Kẻ ngang, Ô ly, Chấm bi, Giấy trắng) cùng bảng màu nền giấy (trắng, kem, bảng xanh, nền tối...) và màu đường kẻ tùy ý.
- **Chèn PDF chọn trang & xóa từng khoảng chèn**: Chọn khoảng trang cần chèn (VD `1-5, 8, 10-12`), kéo tách dòng để lấy chỗ viết và **bấm `✕` để xóa riêng từng khoảng** (hoặc kéo mép để chỉnh lại độ rộng, hỗ trợ Ctrl+Z).
- **Sao lưu & Xuất bản**: Xuất PNG, xuất PDF/In, sao lưu/khôi phục toàn bộ sổ tay dạng `.json`.

## Xuất bản Web & Cài làm App tải về (Windows / Android / iOS)
1. **Chạy cục bộ hoặc đưa lên Web**:
   - Thư mục `vietink/` là web tĩnh hoàn chỉnh — có thể tải trực tiếp lên **GitHub Pages**, **Cloudflare Pages**, **Netlify** hoặc **Vercel** (không cần build).
2. **Cài thành App trên Windows & Điện thoại (PWA)**:
   - **Windows (Edge / Chrome)**: Mở trang web → bấm biểu tượng **Cài đặt ứng dụng** trên thanh địa chỉ (hoặc trong menu ☰ → *Cài App*) → chạy như phần mềm Windows độc lập, hỗ trợ mở khi mất mạng.
   - **Android (Chrome)**: Mở menu `⋮ → Cài đặt ứng dụng / Thêm vào màn hình chính`.
   - **iOS (Safari)**: Mở nút `Chia sẻ → Thêm vào Màn hình chính`.
3. **Đóng gói file cài đặt `.msix` (Windows) / `.apk` (Android)**:
   - Sau khi đưa `vietink/` lên HTTPS, nhập URL vào [PWABuilder](https://www.pwabuilder.com/) để tạo gói cài đặt `.msix` (Windows) và `.apk/.aab` (Android) trực tiếp từ `manifest.webmanifest` và `sw.js` đã cấu hình sẵn.
