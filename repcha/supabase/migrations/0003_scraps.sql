-- scraps: 사용자가 저장한 뉴스/기사/근거 출처 URL 북마크
-- 참고: CLAUDE.md "데이터 모델" 섹션

create table scraps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  url text not null,
  source_label text null,
  created_at timestamptz not null default now(),
  unique (user_id, url)
);

create index scraps_user_id_idx on scraps (user_id);

alter table scraps enable row level security;

create policy "users manage their own scraps"
  on scraps for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
