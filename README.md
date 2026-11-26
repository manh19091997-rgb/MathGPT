# MathGPT — Gia sư Toán AI cho học sinh THCS

MathGPT là gia sư Toán AI dành cho học sinh từ lớp 6 đến lớp 9 tại Việt Nam,
hướng dẫn học sinh hiểu bản chất kiến thức và tự giải bài tập.

## Công nghệ

- **Next.js (App Router) + React + TypeScript + Tailwind CSS**
- Giao diện: tông xanh dương – trắng, responsive (PC, tablet, điện thoại)
- API: Next.js Route Handlers (xử lý phía máy chủ)

## Chạy dự án trên máy tính

```bash
npm run dev
```

Sau đó mở trình duyệt tại địa chỉ: http://localhost:3000

## Các lệnh thường dùng

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy website ở chế độ phát triển |
| `npm run build` | Biên dịch để kiểm tra lỗi |
| `npm start` | Chạy bản đã biên dịch |
| `npm run lint` | Kiểm tra chất lượng mã nguồn |

## Cấu hình API key (Giai đoạn 2)

1. Sao chép file `.env.example` thành `.env.local`
2. Điền các giá trị vào file `.env.local`:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
     — xem hướng dẫn từng bước trong `docs/CAI-DAT-SUPABASE.md`
     (miễn phí, không cần thẻ tín dụng)
   - `GEMINI_API_KEY=` (Giai đoạn 5 — để trống cũng được)
3. **Lưu ý:** `.env.local` đã bị chặn trong `.gitignore` — không bao giờ
   đưa file này lên Internet. Không dùng tiền tố `NEXT_PUBLIC_` cho khóa bí mật.
   **Không gửi khóa API trong đoạn chat** — hãy tự điền vào file.

## Trạng thái hiện tại

- ✅ Giai đoạn 0: Kiểm tra dự án, bản sao lưu git
- ✅ Giai đoạn 1: Hai cổng (Giáo viên / Học sinh), toàn bộ giao diện,
  trang làm bài 3 khu vực, trình soạn thảo bài tập
- ✅ Giai đoạn 2 (mã nguồn): Đăng nhập giáo viên, tạo lớp + mã tham gia,
  học sinh tham gia lớp, phiên truy cập an toàn, quản lý học sinh
  (chờ kết nối cơ sở dữ liệu Supabase — xem `docs/CAI-DAT-SUPABASE.md`)
- ⏳ Giai đoạn 3: Tạo và giao bài (có AI tạo bản nháp)
- ⏳ Giai đoạn 3: Tạo và giao bài (có AI tạo bản nháp)
- ⏳ Giai đoạn 4: Học sinh làm bài, lưu tiến độ, nộp bài
- ⏳ Giai đoạn 5: AI gia sư, kiểm chứng toán học
- ⏳ Giai đoạn 6: Báo cáo giáo viên
- ⏳ Giai đoạn 7: Kiểm thử bảo mật, hoàn thiện, triển khai

> Lưu ý: các nút cần cơ sở dữ liệu đang bị vô hiệu hóa rõ ràng trên giao diện
> (ghi "kích hoạt từ Giai đoạn X") — đây KHÔNG phải lỗi.
