# repcha — 기업분석 리포트 자동화

**서비스명**: REPCHA (Report + 가챠). 근거 카드를 하나씩 뽑아 컨펌하는 흐름이 가챠에서 카드를 뽑는 경험과 닮았다는 데서 착안.

## Context

투자 리포트를 직접 작성해본 경험에서 출발한다. 산업 분석 → 기업 분석 → 투자·리스크 포인트 → 밸류에이션의 전 과정에서, 실제 시간을 잡아먹는 것은 **글쓰기가 아니라 정보를 찾고 확인하고 검증하는 일**이었다. 동시에 그렇게 완성된 리포트는 밀도가 너무 높아 개인 투자자가 결론만 얻기에도 시간이 걸린다.

따라서 이 서비스는 두 방향을 가진다.

- **작성자 지원**: 최신 데이터(DART 공시·재무 + 웹/뉴스)를 끌어와 **출처가 붙은 근거 카드**로 만들고, 작성자가 컨펌한 것만 리포트에 반영한다.
- **소비자 지원**: 완성된 리포트를 발행하면 공개 링크에서 **섹션별 요약 → 드릴다운** 구조로 개인 투자자가 결론부터 읽는다.

두 방향 모두 **"긴 원문을 근거를 잃지 않고 압축한다"** 는 같은 엔진을 쓴다. 다만 한 번에 다 만들지 않는다. 이번 프로젝트에서는 **1단계는 작성자 지원만** 구현하고, 소비자 뷰는 2단계로 미룬다. 아키텍처와 테이블은 전체를 기준으로 미리 잡되, 코드는 1단계 범위만 쓴다.

### 확정된 결정

| 항목     | 결정                                                        |
| ------ | --------------------------------------------------------- |
| 스택     | Next.js + Supabase + Gemini API + Vercel                  |
| 데이터 소스 | DART 오픈API(공시 목록 + 주요계정 재무) + NewsAPI(뉴스) + SerpAPI(웹 검색) |
| 인증     | 1단계부터 Supabase Auth + RLS                                 |
| 리포트 구조 | 5섹션 고정, **섹션 지정 후 수집**                                    |
| 소비자 요약 | 섹션별 요약 + 드릴다운 (2단계)                                       |
| 공유     | 발행 → 공개 링크 (2단계)                                          |
| API 키  | DART / Gemini / NewsAPI / SerpAPI 전부 보유                   |

### 환각 방지 3원칙

1. **출처 없는 근거는 저장 불가** — `evidence_cards.source_url`을 `NOT NULL`로. URL은 항상 소스 어댑터(코드)가 준 값만 쓴다. AI는 URL을 생성할 수 없고, 자기가 받은 근거의 **인덱스만** 지목한다.
2. **숫자는 AI가 쓰지 않는다** — 매출·영업이익·증감률은 `lib/metrics/`에서 코드로 계산해 `numbers` JSONB에 넣는다. AI는 그 숫자에 대한 *해석*만 쓴다. 추가로 후처리 검증: AI가 낸 `claim` 문장에서 숫자 토큰을 정규식으로 추출해 **원자료 텍스트에 그 문자열이 없으면 카드를 폐기**한다.
3. **카드 단위 컨펌 토글** — 생성된 카드는 기본 `pending`. 작성자가 출처를 확인하고 `accepted`로 바꾼 것만 섹션 본문에 노출된다.

---

## 아키텍처

데이터가 한 방향으로만 흐르게 한다. **AI는 반드시 소스 어댑터 뒤에 온다.** AI가 외부에서 직접 정보를 가져오는 경로는 만들지 않는다.

```
[소스 어댑터]  →  [원자료 + URL]  →  [Gemini]  →  [검증 필터]  →  [pending 카드]  →  [사용자 컨펌]  →  [리포트]
 dart.ts                              요약만          숫자/출처
 serp.ts                              (URL 생성 X)     대조
```

```
app/
  page.tsx                      로그인 / 내 리포트 목록
  auth/callback/route.ts        Supabase Auth 콜백
  companies/page.tsx            기업 검색 → 리포트 생성
  reports/[id]/page.tsx         리포트 편집 (5섹션)
  api/collect/route.ts          POST { sectionId } → 카드 생성
  api/cards/[id]/route.ts       PATCH { state } → 승인/거절
lib/
  supabase/{client,server}.ts
  sources/dart.ts               corpCode / list.json / fnlttSinglAcnt.json
  sources/news.ts               NewsAPI 뉴스 수집 (+ DB 캐싱)
  sources/serp.ts               SerpAPI 웹 검색 (+ DB 캐싱)
  ai/gemini.ts                  Gemini 클라이언트 (structured output)
  ai/cards.ts                   섹션별 프롬프트 + 응답 스키마 + 검증 필터
  metrics/finance.ts            YoY, 영업이익률 등 코드 계산
  sections.ts                   SECTION_KINDS + 섹션별 수집 전략 매핑
scripts/seed-companies.ts       DART 전체 기업 목록 1회 적재
supabase/migrations/0001_init.sql
```

### 외부 API 사용 지점 (정확한 엔드포인트)

**DART 오픈API** (`opendart.fss.or.kr`, 무료, 일 20,000회)

- `GET /api/corpCode.xml` — zip 안에 `CORPCODE.xml`. 기업명↔`corp_code`(8자리)↔`stock_code`(6자리). **매 요청마다 받지 않고 `companies` 테이블에 1회 시딩**한다.
- `GET /api/list.json?corp_code=&bgn_de=&end_de=` — 공시 목록. `report_nm`, `rcept_no`, `rcept_dt`, `flr_nm`.
  - 공시 원문 링크: `https://dart.fss.or.kr/dsaf001/main.do?rcpNo={rcept_no}` → 이게 카드의 `source_url`.
- `GET /api/fnlttSinglAcnt.json?corp_code=&bsns_year=&reprt_code=` — 주요계정(매출액/영업이익/당기순이익/자산/부채/자본). `reprt_code`: `11013`(1Q) `11012`(반기) `11014`(3Q) `11011`(사업보고서). 응답에 `rcept_no`가 포함되므로 재무 카드도 원문 링크를 붙일 수 있다.
  - 제약: 상장법인 + 2015년 이후. 비상장/구간 밖은 UI에서 "데이터 없음"으로 처리.

**NewsAPI** (무료 월 250회, 뉴스 특화)

- `GET https://newsapi.org/v2/everything?q=&language=ko` — `title`, `url`, `publishedAt`, `source.name`, `description`.
- 최근 3개월 업계/기업 뉴스 수집용. `search_cache`에 저장해 중복 호출 방지.
- 응답이 간단하고 한국어 지원 우수.

**SerpAPI** (무료 월 100회, 웹 검색 전문)

- `GET https://serpapi.com/search.json?engine=google&q=&hl=ko&gl=kr` — `title`, `link`, `date`, `source`, `snippet`.
- NewsAPI로 못 잡는 산업 동향, 시황 분석, 공식 발표 등 웹 페이지 검색. 
- **모든 호출을 `search_cache` 테이블에 저장**하고 정규화된 쿼리로 먼저 조회한다. 개발 중 같은 검색을 반복해도 쿼터를 태우지 않는다.
- 스니펫만 오므로 기사 본문 깊이는 얕다 → 3단계에서 URL 본문 fetch로 보강.

**하이브리드 전략**: 섹션별로 뉴스/웹을 구분 — 뉴스 쿼리는 NewsAPI(더 많은 할당량), 특정 키워드 웹 검색은 SerpAPI(정확도).

**Gemini** (`gemini-2.5-flash`, `@google/genai`)

- `responseMimeType: "application/json"` + `responseSchema`로 구조화 출력을 강제한다. 카드마다 `evidence_index`(입력 근거 배열의 인덱스)를 반드시 내게 해서, 서버가 그 인덱스로 URL을 붙인다. **모델이 URL 문자열을 내는 경로가 없다.**

---

## 데이터 모델 (`supabase/migrations/0001_init.sql`)

전체 로드맵 기준으로 한 번에 잡는다. 2단계 이후에 쓸 컬럼(`public_slug`, `summary`)도 지금 만들어 두어 마이그레이션 재작업을 없앤다.

```sql
-- DART 전체 기업 목록. 시딩 전용, 일반 사용자는 읽기만.
companies (
  id uuid pk, corp_code text unique, corp_name text,
  stock_code text null, updated_at timestamptz
)
-- corp_name 에 pg_trgm GIN 인덱스 (기업명 부분검색용)

reports (
  id uuid pk, user_id uuid → auth.users, company_id uuid → companies,
  title text, status text default 'draft',   -- draft | published
  public_slug text unique null,              -- 2단계 발행용
  created_at, updated_at
)

report_sections (
  id uuid pk, report_id uuid → reports,
  kind text,        -- industry | company | thesis | risk | valuation
  position int,
  body text default '',   -- 작성자가 직접 쓰는 마크다운
  summary text null,      -- 3단계 소비자용 섹션 요약
  unique (report_id, kind)
)

evidence_cards (
  id uuid pk, section_id uuid → report_sections,
  claim text not null,
  source_type text,          -- dart_filing | dart_financial | web
  source_title text,
  source_url text NOT NULL,  -- ★ 원칙 1을 DB 제약으로 강제
  source_published_at date null,
  numbers jsonb null,        -- ★ 원칙 2: 코드가 계산한 값만
  state text default 'pending',  -- ★ 원칙 3: pending | accepted | rejected
  created_at
)

search_cache (
  id uuid pk, provider text, cache_key text, payload jsonb, fetched_at,
  unique (provider, cache_key)
)
```

**RLS**: `reports`는 `user_id = auth.uid()`. `report_sections`/`evidence_cards`는 부모 `reports`로 조인해 소유권 확인. `companies`는 인증 사용자 전체 읽기 허용, 쓰기는 service role만. `search_cache`는 service role만.

**설계 이유** (템플릿 5번용): 리포트 본문(`body`)과 근거(`evidence_cards`)를 분리한 게 핵심이다. 근거는 출처·상태·숫자를 가진 독립 레코드여야 컨펌 토글과 출처 추적이 가능하고, 본문은 작성자의 글로 남는다. 한 테이블에 텍스트로 합치면 이 둘이 섞여 검증이 불가능해진다.

---

## 섹션별 수집 전략 (`lib/sections.ts`)

"섹션 지정 후 수집"의 실체. 섹션마다 **어떤 소스를 쓰고 어떤 관점으로 요약하는지**가 다르다.

| 섹션 | 소스 | 수집 관점 |
| --- | --- | --- |
| `industry` 산업 분석 | SerpAPI | 최근 3개월 산업 동향·정책·전방 수요 |
| `company` 기업 분석 | DART 공시 목록 + SerpAPI | 사업 구조, 최근 공시 이벤트 |
| `thesis` 투자 포인트 | SerpAPI + DART 공시 목록 | 성장 동인, 수주·계약 |
| `risk` 리스크 | SerpAPI + DART 공시 목록 | 실적 하회, 환율·원가, 계약 변경 |
| `valuation` 밸류에이션 | DART 주요계정 | **숫자 카드만** — 재무 추이 + 코드 계산 지표 |

`valuation`은 1단계에서 AI 요약 없이 숫자 카드만 만든다. PER/PBR·피어 비교는 주가 데이터가 필요하고 DART에 없으므로 4단계로 미룬다. (섹션 자체는 지금 존재하고 작성자가 직접 쓸 수 있다.)

---

## 1단계 작업 순서

각 단계가 끝날 때마다 화면에서 확인 가능한 상태를 유지한다.

1. **셋업** — `create-next-app` (TS, App Router, Tailwind). Supabase 프로젝트 생성. `.env.local`에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DART_API_KEY`, `GEMINI_API_KEY`, `SERPAPI_KEY`.
2. **마이그레이션** — `0001_init.sql` 작성 후 적용. 테이블 + 인덱스 + RLS 정책.
3. **Auth** — 이메일 매직링크. `app/page.tsx`(로그인/리포트 목록), `auth/callback/route.ts`.
4. **기업 시딩** — `scripts/seed-companies.ts`로 `corpCode.xml` 다운로드 → unzip → XML 파싱 → `companies` upsert (service role).
5. **기업 검색 → 리포트 생성** — `companies/page.tsx`. 기업 선택 시 `reports` 1행 + `report_sections` 5행을 함께 생성.
6. **리포트 편집 화면** — `reports/[id]/page.tsx`. 5섹션 아코디언. 각 섹션에 마크다운 textarea(자동 저장) + "근거 수집" 버튼 + 카드 목록.
7. **소스 어댑터** — `lib/sources/dart.ts`, `lib/sources/serp.ts`. AI 없이 순수 fetch + 정규화. `serp.ts`는 `search_cache`를 먼저 조회.
8. **카드 생성 파이프라인** — `api/collect/route.ts`: 섹션 kind → 소스 호출 → 원자료 배열 구성 → `lib/ai/cards.ts`로 Gemini structured output → **검증 필터**(출처 인덱스 유효성 + 숫자 대조) → `pending` 카드 insert. `valuation`은 AI를 건너뛰고 `lib/metrics/finance.ts` 결과를 바로 카드로.
9. **컨펌 UI** — 카드별 승인/거절 토글(`api/cards/[id]`). 승인된 카드만 섹션 본문 아래 "채택된 근거"로 표시. 출처 링크는 새 탭.
10. **배포** — Vercel 연결, 환경변수 등록, Supabase Auth redirect URL에 배포 도메인 추가.

---

## 이후 로드맵 (지금 구현하지 않음)

- **2단계** — 발행 + 공개 링크(`public_slug`), 소비자 뷰: 섹션별 요약 → 드릴다운. RLS에 `status = 'published'` 공개 읽기 정책 추가. **+ 캐시 TTL 추가**: `search_cache.fetched_at`을 확인해 24시간 이상 된 캐시는 새로 갱신하도록.
- **3단계** — DART 공시 원문(`document.xml`) 파싱: zip 해제 → XML → 섹션 추출 → 청킹. 기사 URL 본문 fetch로 SerpAPI 스니펫 보강.
- **4단계** — 밸류에이션: 주가 연동, PER/PBR 산출, 피어 비교.

### 검색 API 전환 가능성

현재 `lib/sources/serp.ts`는 SerpAPI를 호출합니다. **다른 API로 바꾸려면:**

응답 포맷이 같은 경우 (Google Custom Search, NewsAPI 등):
- `serp.ts` 파일의 호출 부분만 수정 → 매핑 로직은 그대로 사용 가능

응답 포맷이 다른 경우 (Bing Search 등):
- `serp.ts` 내 응답 매핑 로직도 함께 수정 필요
- `title`, `link`, `date`, `source`, `snippet` 필드를 새 API 응답에서 추출하는 부분

1단계에서는 SerpAPI로 진행하고, 필요하면 2~3단계에서 전환을 검토.

---

## 검증

표준 테스트 케이스는 **한국항공우주(KAI)** 로 한다. 이미 직접 쓴 리포트가 있어 AI 결과의 사실성을 눈으로 대조할 수 있다.

1. **시딩** — `select count(*) from companies` 가 10만 건 내외. `corp_name ilike '%한국항공우주%'` 로 `corp_code`·`stock_code`(047810) 확인.
2. **소스 어댑터 단독** — 스크립트로 `dart.ts`의 공시 목록·주요계정을 KAI로 호출해 JSON을 눈으로 확인. `serp.ts`를 2회 연속 호출해 두 번째가 캐시에서 오는지(SerpAPI 쿼터 미소모) 확인.
3. **인증/RLS** — 계정 A로 리포트 생성 후, 계정 B로 그 리포트 URL에 접근해 차단되는지 확인.
4. **원칙 1** — 생성된 카드 전체에 `source_url`이 있고, 링크를 눌러 실제 DART 공시/기사가 열리는지. `source_url`을 비운 insert를 직접 시도해 DB가 거부하는지.
5. **원칙 2** — 프롬프트를 일시적으로 느슨하게 해서 AI가 숫자를 쓰게 만든 뒤, 검증 필터가 원자료에 없는 숫자를 가진 카드를 폐기하는지 로그로 확인. 되돌린다.
6. **원칙 3** — 수집 직후 카드가 전부 `pending`이고 섹션 본문에 노출되지 않는지. 승인하면 나타나고, 거절하면 사라지는지.
7. **품질 대조** — `risk` 섹션을 KAI로 수집해서, 나온 카드들이 실제 리포트의 리스크 포인트(1Q26 영업이익 컨센서스 하회, 예정원가 조정, 환율)와 겹치는지 확인. 겹치면 프롬프트가 작동하는 것이고, 안 겹치면 섹션별 관점 문구를 조정한다.
8. **배포** — Vercel URL에서 로그인 → 기업 검색 → 리포트 생성 → 수집 → 컨펌 전체 플로우를 다시 1회 통과.
