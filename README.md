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
2. Điền khóa API (ví dụ: `GEMINI_API_KEY=`) vào file `.env.local`
3. **Lưu ý:** `.env.local` đã bị chặn trong `.gitignore` — không bao giờ
   đưa file này lên Internet. Không dùng tiền tố `NEXT_PUBLIC_` cho khóa bí mật.

## Trạng thái hiện tại

- ✅ Giai đoạn 1: Giao diện, cấu trúc dự án, API health
- ⏳ Giai đoạn 2: Tích hợp AI (AI Provider Adapter, API chat, Orchestrator)
- ⏳ Giai đoạn 3: Math Verification Engine (kiểm chứng toán học)
- ⏳ Giai đoạn 4: Hoàn thiện 2 chế độ gia sư
- ⏳ Giai đoạn 5: Tài liệu và triển khai
