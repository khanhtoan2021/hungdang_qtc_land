# Cấu hình Supabase cho Kho Nhà Đất

## 1. Tạo bảng và Storage

Trong Supabase Dashboard, mở **SQL Editor**, dán và chạy toàn bộ `supabase/schema.sql`.
Script tạo bảng `listings`, các bảng riêng tư `listing_private` và `customers`, bucket ảnh `listing-images` và các chính sách RLS.

## 2. Quyền truy cập cho bản demo

Không cần tạo tài khoản quản trị. Ứng dụng cho phép khách chưa đăng nhập đọc danh sách và thêm tin nhà mới, kể cả tải ảnh lên bucket. Hãy chạy lại toàn bộ supabase/schema.sql trong SQL Editor để áp dụng policy mới. Vì quyền thêm tin được mở công khai, bất kỳ ai biết địa chỉ website đều có thể gửi tin; không dùng cấu hình này cho dữ liệu nhạy cảm hoặc website cần chống spam.

## 3. Cấu hình ứng dụng

Mở `js/supabase-config.js`, thay `url` và `anonKey` bằng **Project URL** và **anon/publishable key** trong **Project Settings → API**. Key này được phép nằm ở trình duyệt vì RLS kiểm soát quyền. Không đưa `service_role`/secret key vào file HTML hoặc JavaScript.

## 4. Deploy lên Vercel

Đưa toàn bộ thư mục dự án lên GitHub và import repository vào Vercel. Đây là ứng dụng tĩnh nên không cần build command; `vercel.json` đưa đường dẫn gốc `/` về file HTML hiện tại. Giữ nguyên thư mục `js/` và `supabase/` khi deploy.

## Cách lưu dữ liệu

- Thông tin công khai mỗi căn nằm trong `public.listings`; nguồn hàng và ghi chú nội bộ nằm trong `public.listing_private`. Khách chưa đăng nhập chỉ có thể thêm căn mới; sửa/xóa và đổi trạng thái vẫn yêu cầu đăng nhập.
- Ảnh được upload lên bucket `listing-images`, giới hạn 10 MB mỗi ảnh và chấp nhận JPEG, PNG, WebP, GIF.
- Danh sách khách nằm trong `public.customers` và chỉ tài khoản đăng nhập đọc được.
- Khi mở/refresh trang, app tải căn từ Supabase; bộ lọc hiện tại tiếp tục chạy trên trình duyệt. Các căn mẫu cài sẵn trong HTML vẫn được đánh dấu minh họa và không ghi lên database.
- `js/listings-api.js` gom các thao tác đọc/ghi/upload; `js/supabase-client.js` khởi tạo SDK; `js/supabase-config.js` chứa cấu hình public.
