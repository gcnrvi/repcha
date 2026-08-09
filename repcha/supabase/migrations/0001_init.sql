-- repcha 1단계 스키마
-- 참고: CLAUDE.md "데이터 모델" 섹션

create extension if not exists pg_trgm;

-- ============================================================
-- companies: DART 전체 기업 목록. 시딩 전용, 일반 사용자는 읽기만.
-- ============================================================
create table companies (
  id uuid primary key default gen_random_uuid(),
  corp_code text not null unique,
  corp_name text not null,
  stock_code text null,
  updated_at timestamptz not null default now()
);

create index companies_corp_name_trgm_idx on companies using gin (corp_name gin_trgm_ops);

alter table companies enable row level security;

create policy "companies are readable by authenticated users"
  on companies for select
  to authenticated
  using (true);

-- insert/update/delete 정책 없음: service role만 쓰기 가능 (RLS를 우회하는 postgres 권한)

-- ============================================================
-- reports: 사용자가 작성 중인 리포트
-- ============================================================
create table reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  company_id uuid not null references companies (id) on delete restrict,
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  public_slug text null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reports_user_id_idx on reports (user_id);
create index reports_company_id_idx on reports (company_id);

alter table reports enable row level security;

create policy "users manage their own reports"
  on reports for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create function set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger reports_set_updated_at
  before update on reports
  for each row
  execute function set_updated_at();

-- ============================================================
-- report_sections: 리포트당 5개 고정 섹션
-- ============================================================
create table report_sections (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports (id) on delete cascade,
  kind text not null check (kind in ('industry', 'company', 'thesis', 'risk', 'valuation')),
  position int not null,
  body text not null default '',
  summary text null,
  unique (report_id, kind)
);

create index report_sections_report_id_idx on report_sections (report_id);

alter table report_sections enable row level security;

create policy "users manage sections of their own reports"
  on report_sections for all
  to authenticated
  using (exists (
    select 1 from reports
    where reports.id = report_sections.report_id
      and reports.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from reports
    where reports.id = report_sections.report_id
      and reports.user_id = auth.uid()
  ));

-- ============================================================
-- evidence_cards: 섹션에 붙는 출처 있는 근거 카드
-- ============================================================
create table evidence_cards (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references report_sections (id) on delete cascade,
  claim text not null,
  source_type text not null check (source_type in ('dart_filing', 'dart_financial', 'web')),
  source_title text not null,
  source_url text not null,
  source_published_at date null,
  numbers jsonb null,
  state text not null default 'pending' check (state in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);

create index evidence_cards_section_id_idx on evidence_cards (section_id);

alter table evidence_cards enable row level security;

create policy "users manage evidence cards of their own reports"
  on evidence_cards for all
  to authenticated
  using (exists (
    select 1 from report_sections
    join reports on reports.id = report_sections.report_id
    where report_sections.id = evidence_cards.section_id
      and reports.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from report_sections
    join reports on reports.id = report_sections.report_id
    where report_sections.id = evidence_cards.section_id
      and reports.user_id = auth.uid()
  ));

-- ============================================================
-- search_cache: NewsAPI/SerpAPI 호출 캐시. service role만 접근.
-- ============================================================
create table search_cache (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  cache_key text not null,
  payload jsonb not null,
  fetched_at timestamptz not null default now(),
  unique (provider, cache_key)
);

alter table search_cache enable row level security;

-- 정책 없음: RLS 활성화 + 정책 0개 = service role 외 전원 접근 거부
