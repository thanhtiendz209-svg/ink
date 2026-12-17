# Ink Study · Bản web 0.41.2

Ink Study chạy trong trình duyệt và có thể cài dưới dạng ứng dụng web (PWA). Sổ và ghi chú được lưu trong trình duyệt trên thiết bị đang dùng. Đưa mã lên GitHub chỉ cập nhật ứng dụng. Muốn chuyển bài giữa các máy, hãy xuất tệp ghi chú hoặc bản sao lưu.

## Bắt đầu học

- Từ **Thư viện học tập**, chọn sổ rồi chạm thẻ ghi chú. Chọn **Tiếp tục học** để trở lại bài đang mở. Bấm biểu tượng sổ trên thanh công cụ để về thư viện.
- Dùng **⋯** trên sổ hoặc ghi chú để đổi tên hay xóa. Khi xóa sổ, các ghi chú trong sổ được chuyển vào **Thùng rác**. Có thể khôi phục từng ghi chú. Khi xóa sổ cuối cùng, ứng dụng tạo một sổ trống thay thế.
- Thùng rác nằm ở màn hình danh sách sổ. Mỗi ghi chú hiện thời điểm hết hạn sau 7 ngày. Nếu ứng dụng đang đóng, ghi chú quá hạn được dọn khi mở lại. Có thể xóa vĩnh viễn từng mục hoặc dọn sạch sau khi xác nhận.
- Gõ từ khóa có dấu hoặc không dấu để tìm tên sổ, tiêu đề, thẻ hoặc văn bản đã gõ. Chọn **⋯ → Phân loại** để gán môn và chương rồi dùng **Bộ lọc** trong sổ.

## Viết, vẽ và chèn tài liệu

- Mở **+ → Tùy chỉnh thanh công cụ** để đổi 4 màu nhanh và chọn các nút muốn hiện. Bấm **Áp dụng** để ghi nhớ trên trình duyệt. Bấm **Mặc định → Áp dụng** để đặt lại. Các công cụ không đủ chỗ nằm trong **+**.
- Nhấp chuột phải vào một màu nhanh hoặc chọn **Chỉnh bút → Đổi màu**. Chạm màu để dùng ngay.
- Vẽ một nét gần thẳng rồi giữ yên đầu bút 1,5 giây để nắn thẳng. Có thể kéo chỉnh đầu nét trước khi nhấc bút. Nét vẫn dùng loại bút, màu và độ dày đang viết.

- Nút **+** trên thanh công cụ cho phép chèn ảnh và PDF. Trên điện thoại, đây cũng là nơi mở công cụ chữ và Toán. Trong **Hình**, chọn đường nét, hình phẳng hoặc hình không gian. Có thể bật bắt điểm và tự đặt tên đỉnh.
- Trong **Toán → Đồ thị hàm số**, nhập biểu thức sau y = hoặc dùng bàn phím ký hiệu. Bấm **+ Thêm hàm** để so sánh tối đa ba hàm. Dùng dấu chấm thập phân và radian. **AC** xóa nội dung ô đang chọn. **Đặt lại** đưa đồ thị và phạm vi trục về mặc định.
- Với hình 3D, kéo hình để xoay. Mở từng nhóm để chỉnh mặt cắt, khai triển, màu hoặc góc xoay. Hình chèn vào bài là ảnh có thể di chuyển và đổi kích thước.
- Chọn tất cả hoặc một số trang PDF, chẳng hạn `1-5, 8, 10-12`. Sau khi chèn có thể viết ngay. Hai mũi tên chuyển từng trang. Chạm số trang để mở mục lục và xem số trang trong bản gốc.
- Để thêm chỗ viết, chọn **☰ → Chỉnh nền PDF → Chèn / Xóa khoảng**, kéo xuống rồi bấm **Xong**. Các trang trong một lần chèn nằm trên cùng nền liên tục. Gỡ nền áp dụng cho cả nhóm.

## Lưu, xuất và khôi phục

- Trong **☰ → Xuất và chia sẻ**, chọn **Lưu .is** để giữ một bài dạng `.is`. **Chia sẻ ghi chú** tạo tệp `.is` có nền là ảnh các trang đã chọn, giữ nét viết chỉnh sửa được. Có thể xuất PDF, PNG hoặc in.
- Dùng **☰ → Sao lưu và khôi phục** để tải toàn bộ thư viện dạng JSON. Bản sao có thể chứa cả thùng rác và các trang PDF gốc không chọn chèn. Giữ tệp này ở nơi riêng tư.
- Khôi phục mặc định thêm sổ vào thư viện hiện có, có thể tạo bản trùng. Nếu chọn thay thế, ứng dụng yêu cầu xác nhận và tải bản sao hiện tại trước.
- Nếu tab khác vừa lưu, bấm **Tải bản sao** trong cảnh báo trước khi mở lại để tránh mất phần đang sửa.

## Cập nhật và dùng ngoại tuyến

1. Sao lưu JSON và đóng các tab cũ. Đưa nội dung thư mục `vietink/` lên đúng vị trí đang phục vụ trang web, giữ cả `vendor/`, `icons/`, `pdf-assets.js` và `sw.js`. Web tĩnh không cần bước biên dịch.
2. Dùng HTTPS hoặc localhost. Máy chủ cần phục vụ `.mjs` với kiểu `text/javascript` và `.wasm` với kiểu `application/wasm`.
3. Mở lại đúng địa chỉ, trình duyệt và hồ sơ đã dùng. Đợi tải xong bộ nhớ đệm trước khi dùng ngoại tuyến. Không xóa dữ liệu trang web nếu chưa sao lưu.
4. Có thể dùng **Cài ứng dụng** trong trình duyệt hỗ trợ hoặc **Thêm vào màn hình chính** trên điện thoại.

## Kiểm thử

Từ thư mục gốc dự án, cài thư viện bằng `npm install --prefix tests` rồi chạy `npm test --prefix tests`. Đặt biến môi trường `CHROME` trỏ tới Chrome nếu không dùng Chromium của Playwright. Bài thử dùng máy chủ cục bộ và hồ sơ tạm.
