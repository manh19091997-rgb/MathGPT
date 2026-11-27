# CHECKLIST TRIỂN KHAI LÊN INTERNET

Tài liệu chuẩn bị cho Giai đoạn 7 – triển khai thật (khi bạn sẵn sàng).
**Không tự ý triển khai khi chưa có sự đồng ý của bạn.**

---

## 1. Chọn nơi chạy website

| Lựa chọn | Ghi chú |
|---|---|
| **Vercel** (khuyến nghị) | Phù hợp Next.js, có gói miễn phí, thao tác đơn giản |
| Railway / Render | Gói miễn phí hoặc rất rẻ |
| VPS (tự quản lý) | Linh hoạt hơn, cần biết quản trị máy chủ |

## 2. Chuẩn bị

- [ ] Dự án đẩy lên GitHub (bản sao lưu trực tuyến)
- [ ] Tạo tài khoản Supabase **Production** riêng (khác bản phát triển)
- [ ] Chạy toàn bộ 6 file migration theo thứ tự 0001 → 0006
- [ ] Nạp đủ số dư tài khoản OpenAI (hoặc đặt giới hạn chi tiêu)

## 3. Cấu hình bí mật trên máy chủ triển khai

Điền các giá trị sau vào phần **Environment Variables** (KHÔNG commit vào git):

```
SUPABASE_URL=...
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4o-mini
```

## 4. Cấu hình Supabase cho production

- [ ] **Authentication → URL Configuration**: thêm URL thật của website vào danh sách cho phép
- [ ] Kiểm tra lại: tắt "Confirm email" (hoặc cấu hình email thật cho giáo viên)
- [ ] Bật **RLS** cho mọi bảng (đã có trong migration — kiểm tra lại)
- [ ] Đặt **giới hạn chi tiêu** cho tài khoản OpenAI

## 5. Kiểm tra sau triển khai

- [ ] Đăng ký / đăng nhập giáo viên hoạt động
- [ ] Tạo lớp → mã lớp → học sinh tham gia bằng điện thoại
- [ ] Làm bài → AI phản hồi → nộp bài
- [ ] Biểu tượng khóa 🔒 hiển thị trên thanh địa chỉ (HTTPS)
- [ ] Không có khóa bí mật nào trong mã JavaScript gửi tới trình duyệt
  (kiểm tra: F12 → Network → không có khóa trong phản hồi)

## 6. Vận hành

- **Sao lưu**: Supabase tự sao lưu hàng ngày (gói Pro) — với gói Free,
  nên xuất dữ liệu định kỳ qua Dashboard → Database → Backup.
- **Theo dõi chi phí AI**: OpenAI Dashboard → Usage → đặt hạn mức.
- **Nhật ký lỗi**: Vercel/Render → Logs (không chứa lời giải riêng tư của học sinh).
