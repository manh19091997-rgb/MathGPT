# MathGPT — Gia sư Toán AI cho học sinh THCS

MathGPT là gia sư Toán AI dành cho học sinh từ lớp 6 đến lớp 9 tại Việt Nam,
hướng dẫn học sinh hiểu bản chất kiến thức và tự giải bài tập.

## Công nghệ.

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
| `npm run test` | Chạy kiểm thử đơn vị (toán học, kiểm tra dữ liệu) |
| `npm run test:e2e` | Chạy kiểm thử toàn luồng (cần `npm run dev` đang chạy) |

## Cấu hình API key (Giai đoạn 2)

1. Sao chép file `.env.example` thành `.env.local`
2. Điền các giá trị vào file `.env.local`:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
     — xem hướng dẫn từng bước trong `docs/CAI-DAT-SUPABASE.md`
     (miễn phí, không cần thẻ tín dụng)
   - `OPENAI_API_KEY`, `OPENAI_MODEL` (Giai đoạn 5 — AI gia sư;
     nếu để trống, hệ thống vẫn chạy bằng kiểm chứng toán học)
3. **Lưu ý:** `.env.local` đã bị chặn trong `.gitignore` — không bao giờ
   đưa file này lên Internet. Không dùng tiền tố `NEXT_PUBLIC_` cho khóa bí mật.
   **Không gửi khóa API trong đoạn chat** — hãy tự điền vào file.

## Trạng thái hiện tại

- ✅ Giai đoạn 0–6 hoàn tất:
  - Hai cổng (Giáo viên / Học sinh), lớp học + mã tham gia, phiên an toàn
  - Tạo/giao bài tập, gợi ý 4 cấp, đáp án bảo vệ máy chủ
  - Học sinh làm bài từng bước, lưu tiến độ, nộp bài
  - **AI gia sư (OpenAI)**: phân tích bước, phát hiện lỗi, câu hỏi dẫn dắt
  - **MathVerificationService**: kiểm chứng toán học không dùng eval
  - Báo cáo giáo viên, chấm điểm chính thức, hồ sơ học sinh
- ✅ Giai đoạn 7: kiểm thử tự động (Vitest + Playwright), tài liệu
- ✅ Giai đoạn 8: đọc ảnh bài tập + lời giải bằng AI thị giác,
  AI tạo lời giải tự động, hiển thị công thức toán học (KaTeX)
- 📖 Hướng dẫn sử dụng: `docs/HUONG-DAN-SU-DUNG.md`
- 📖 Triển khai Internet: `docs/TRIEN-KHAI.md`
