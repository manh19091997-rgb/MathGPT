create table if not exists public.keep_alive_log (
  run_date date primary key,
  ran_at timestamptz not null default now()
);

alter table public.keep_alive_log enable row level security;
