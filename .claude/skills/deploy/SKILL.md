---
name: deploy
description: Commit, push, mở pull request vào master và merge. Chỉ chạy khi người dùng gõ /deploy.
disable-model-invocation: true
---

# /deploy

Người dùng gõ `/deploy` là đã đồng ý commit, push, mở PR và merge. Không hỏi lại, trừ khi gặp một điều kiện dừng bên dưới.

Nhánh đích là nhánh mặc định của repo: `gh repo view --json defaultBranchRef -q .defaultBranchRef.name` (hiện là `master`).

## Các bước

1. `git status` và `git fetch origin`. Nếu đang đứng ở nhánh đích, chuyển sang `dev` trước khi commit.
2. Chạy `npm test`, `npm run lint`, `npm run build`. Có lỗi thì dừng và báo.
3. Nếu có thay đổi: stage từng file thuộc về công việc (không dùng `git add -A`). Không stage `.env*`, `supabase/.temp/`, `.claude/launch.json` hay file chứa khoá bí mật. Commit message tiếng Việt theo kiểu `feat(scope): ...` như lịch sử repo.
4. Nếu có file mới hoặc sửa trong `supabase/migrations/`, xác nhận migration đã chạy theo `AGENTS.md` trước khi merge.
5. `git push -u origin HEAD`.
6. Nếu chưa có PR đang mở cho nhánh này thì `gh pr create --base <nhánh đích>`. Tiêu đề và mô tả tóm tắt toàn bộ commit trong `origin/<nhánh đích>..HEAD`.
7. `gh pr checks --watch` nếu repo có CI.
8. `gh pr merge --merge`. Không xoá nhánh `dev`.
9. Báo link PR và commit merge.

## Điều kiện dừng

Dừng và báo cho người dùng, không tự xử lý:

- Test, lint, build hoặc CI đỏ.
- Có conflict, hoặc push bị từ chối.
- Không có gì mới so với nhánh đích.
- Branch protection chặn merge.
- Có thay đổi trông như của phiên làm việc khác (xem `AGENTS.md`).

Không bao giờ dùng `--force`, `--admin` hay `--no-verify`.
