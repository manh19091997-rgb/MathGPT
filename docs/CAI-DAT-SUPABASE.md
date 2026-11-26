# HƯỚNG DẪN CÀI ĐẶT CƠ SỞ DỮ LIỆU SUPABASE (Giai đoạn 2)

Tài liệu này hướng dẫn từng bước để kết nối MathGPT với cơ sở dữ
liệu Supabase. **Toàn bộ miễn phí** — không cần thẻ tín dụng.

> ⚠️ **Quan trọng về bảo mật:** KHÔNG gửi khóa API trong đoạn chat.
> Bạn tự điền khóa vào file `.env.local` trên máy tính theo hướng
> dẫn bên dưới.

---

## Bước 1. Tạo tài khoản Supabase (miễn phí)

1. Mở trình duyệt, vào địa chỉ: **https://supabase.com**
2. Bấm nút **Start your project** (hoặc Sign up).
3. Đăng ký bằng tài khoản **Google** hoặc **GitHub** (đơn giản nhất),
   hoặc dùng email.
4. Xác nhận email nếu Supabase yêu cầu.

## Bước 2. Tạo dự án mới

1. Sau khi đăng nhập, bấm **New project**.
2. Điền các thông tin:
   - **Name:** `mathgpt` (đặt gì cũng được)
   - **Database Password:** đặt một mật khẩu mạnh và **ghi ra giấy**
     (không cần dùng lại trong dự án này, nhưng nên lưu).
   - **Region:** chọn **Southeast Asia (Singapore)** — gần Việt Nam
     nhất, cho tốc độ tốt.
3. Bấm **Create new project** và chờ khoảng 1–2 phút.

## Bước 3. Tạo các bảng dữ liệu

1. Trong dự án vừa tạo, nhìn menu bên trái, bấm biểu tượng
   **SQL Editor** (hình hộp thoại).
2. Mở file `supabase/migrations/0001_phase2_classes.sql` trong thư
   mục dự án MathGPT trên máy tính (dùng Notepad), **chọn toàn bộ**
   nội dung (Ctrl+A), **sao chép** (Ctrl+C).
3. Dán (Ctrl+V) vào khung SQL Editor trên Supabase.
4. Bấm nút **Run** (hoặc Ctrl+Enter).
5. Thông báo **"Success. No rows returned"** nghĩa là thành công.
6. **Lặp lại** các bước 2–5 với file
   `supabase/migrations/0002_grants.sql` (cấp quyền thao tác bảng —
   **bắt buộc**, thiếu bước này hệ thống sẽ báo lỗi "permission denied").

## Bước 4. Tắt xác nhận email (để đăng nhập ngay được)

1. Menu bên trái → **Authentication** → **Sign In / Providers**.
2. Bấm mục **Email**.
3. Tắt (OFF) công tắc **Confirm email**.
4. Bấm **Save**.

> Việc này giúp giáo viên đăng ký xong là đăng nhập được ngay,
> không phải kiểm tra hộp thư.

## Bước 5. Lấy 3 khóa API

1. Menu bên trái → **Project Settings** (biểu tượng bánh răng) →
   mục **API** (hoặc "Data API").
2. Ghi lại 3 giá trị sau:
   - **Project URL** — ví dụ: `https://abcdefgh.supabase.co`
   - **anon public** key — chuỗi rất dài bắt đầu bằng `eyJ...`
   - **service_role** key — chuỗi rất dài bắt đầu bằng `eyJ...`
     (bên dưới nút Reveal).

## Bước 6. Điền khóa vào file .env.local

1. Trong thư mục dự án MathGPT trên máy tính, tìm file `.env.example`.
2. **Sao chép** file này và **đổi tên** bản sao thành `.env.local`
   (Windows có thể ẩn phần mở rộng — tên file cần đúng là `.env.local`).
3. Mở `.env.local` bằng Notepad, điền 3 giá trị vừa lấy:

   ```
   SUPABASE_URL=https://abcdefgh.supabase.co
   SUPABASE_ANON_KEY=eyJhbGci...(dán khóa anon vào)
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...(dán khóa service_role vào)
   ```

4. **Lưu file.** Tuyệt đối không gửi file này cho ai.

## Bước 7. Khởi động lại website

1. Quay lại cửa sổ terminal đang chạy MathGPT.
2. Nhấn `Ctrl + C` để dừng, sau đó gõ `npm run dev` và Enter.
3. Mở trình duyệt tại `http://localhost:3000`.

---

## Kiểm tra thành công

1. Vào **http://localhost:3000/login** → bấm **"Đăng ký"** và tạo
   tài khoản giáo viên.
2. Đăng nhập → vào **Lớp học** → **Tạo lớp mới**.
3. Trang lớp hiện **mã tham gia** — sao chép mã này.
4. Mở tab trình duyệt khác (hoặc điện thoại cùng mạng Wi-Fi) vào
   **/join**, nhập mã lớp và tên học sinh → tham gia thành công.

Nếu có lỗi, hãy báo lại **dòng thông báo lỗi hiển thị** để tôi hỗ trợ.

---

## Ghi chú

- **service_role key** là khóa tối mật: chỉ nằm trong `.env.local`
  phía máy chủ, không bao giờ xuất hiện trong trình duyệt.
- Toàn bộ dữ liệu được truy cập qua máy chủ kèm kiểm tra quyền sở
  hữu; cơ sở dữ liệu chặn mọi truy cập trực tiếp từ trình duyệt (RLS).
- Khi triển khai lên Internet (Giai đoạn 7), các khóa này được đặt
  trong phần cấu hình bí mật của máy chủ — không cần thay đổi mã.
