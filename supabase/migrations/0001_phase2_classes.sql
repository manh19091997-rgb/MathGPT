-- =============================================================
-- MathGPT – Migration 0001 (Giai đoạn 2): Giáo viên, Lớp học,
-- Học sinh, Phiên học sinh.
--
-- Cách chạy: mở Supabase Dashboard → SQL Editor → dán toàn bộ
-- file này → nhấn Run.
--
-- Nguyên tắc bảo mật:
-- * Bật RLS cho MỌI bảng và KHÔNG thêm policy nào: mọi truy cập
--   dữ liệu đều đi qua máy chủ (service role) với bước kiểm tra
--   quyền sở hữu trong mã nguồn. Trình duyệt không đọc trực tiếp.
-- * student_sessions chỉ lưu HASH của token, không lưu token thô.
-- =============================================================

-- ---------- 1. teacher_profiles: hồ sơ giáo viên ----------
create table if not exists public.teacher_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 100),
  created_at timestamptz not null default now()
);

comment on table public.teacher_profiles is
  'Hồ sơ giáo viên; liên kết một-một với tài khoản đăng nhập (auth.users).';

-- ---------- 2. classes: lớp học ----------
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teacher_profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  grade smallint not null check (grade between 6 and 9),
  -- Mã tham gia ngẫu nhiên (do máy chủ sinh, không tuần tự).
  join_code text not null unique check (char_length(join_code) between 6 and 12),
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now()
);

comment on table public.classes is
  'Lớp học do giáo viên tạo; join_code là mã tham gia cho học sinh.';

create index if not exists classes_teacher_id_idx on public.classes (teacher_id);

-- ---------- 3. class_members: học sinh trong lớp ----------
create table if not exists public.class_members (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 100),
  -- Giáo viên có thể vô hiệu hóa học sinh mà không mất lịch sử.
  is_active boolean not null default true,
  joined_at timestamptz not null default now()
);

comment on table public.class_members is
  'Học sinh tham gia lớp bằng mã lớp + tên hiển thị (không cần email).';

create index if not exists class_members_class_id_idx on public.class_members (class_id);

-- Tên hiển thị phải phân biệt được trong cùng lớp (không phân biệt hoa thường).
create unique index if not exists class_members_unique_name_idx
  on public.class_members (class_id, lower(display_name));

-- ---------- 4. student_sessions: phiên truy cập của học sinh ----------
create table if not exists public.student_sessions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.class_members (id) on delete cascade,
  -- Chỉ lưu SHA-256 của token; token thô chỉ nằm trong cookie HttpOnly.
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.student_sessions is
  'Phiên truy cập của học sinh: token ngẫu nhiên, có hạn, thu hồi được.';

create index if not exists student_sessions_member_id_idx
  on public.student_sessions (member_id);

-- ---------- 5. Khóa RLS: chặn truy cập trực tiếp từ trình duyệt ----------
alter table public.teacher_profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.student_sessions enable row level security;
