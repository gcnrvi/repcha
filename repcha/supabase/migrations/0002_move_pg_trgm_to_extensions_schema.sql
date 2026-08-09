-- pg_trgm을 public 스키마 밖으로 이동 (Supabase 보안 린터 권장사항)

create schema if not exists extensions;
alter extension pg_trgm set schema extensions;

drop index if exists public.companies_corp_name_trgm_idx;
create index companies_corp_name_trgm_idx on public.companies using gin (corp_name extensions.gin_trgm_ops);
