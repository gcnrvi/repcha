# repcha — 기업분석 리포트 자동화

**서비스명**: repcha (report + 가챠). 근거 카드를 하나씩 뽑아 컨펌하는 흐름이 가챠에서 카드를 뽑는 경험과 닮았다는 데서 착안.

**이 문서는 세션이 바뀌어도 이어서 작업할 수 있게 진행 상황을 기록한다. 새 세션에서는 "진행 상황"과 "다음 세션에서 이어서 할 일"부터 읽을 것.**

---

## 진행 상황

1단계(작성자 지원) 기능 구현 + 비주얼 디자인 + 배포 전부 완료. 미니프로젝트 제출 자료(문서+스크린샷+코드 zip)까지 준비 완료.

| # | 단계 | 상태 |
| --- | --- | --- |
| 1 | 셋업 (Next.js + Supabase + 패키지) | ✅ |
| 2 | 마이그레이션 (테이블 + RLS) | ✅ |
| 3 | Auth (이메일 매직링크 → 비밀번호+닉네임으로 전환) | ✅ |
| 4 | DART 기업 118,675개 시딩 | ✅ |
| 5 | 기업 검색 → 리포트 생성 | ✅ |
| 6 | 리포트 편집 화면 (좌측 고정 목차 + 연속 스크롤) | ✅ |
| 7 | 소스 어댑터 (DART/NewsAPI/SerpAPI) | ✅ |
| 8 | 카드 생성 파이프라인 (Gemini + 검증 필터) | ✅ |
| 9 | 컨펌 UI (승인/삭제 토글) | ✅ |
| — | 비주얼 디자인 패스 (전 파일) | ✅ |
| — | AI 섹션 본문 초안 생성 | ✅ (프롬프트는 플레이스홀더) |
| — | 홈 화면 (뉴스 배너 + 전역 헤더 + 통계) | ✅ |
| — | 마이페이지 사이드바 + 스크랩 기능 | ✅ |
| — | 서비스 소개 페이지 (`/about`) + 헤더 네비 순서 | ✅ |
| 10 | 배포 (Vercel) | ✅ `https://repcha.vercel.app` 정상 접속 확인 완료 (아래 "배포 진행 기록" 참고). Supabase Auth Redirect URL 등록만 아직 안 함(다음 세션 할 일 참고) |

**Supabase 프로젝트**: `mygxwizqaycbompihkdx` (`report-analysis` 조직, `ap-northeast-2`).

**로컬 개발 서버**: `preview_start({name: "repcha-dev"})` → `cd repcha && npm run dev`. 직접 터미널에선 이 폴더에서 `npm run dev`.

**표준 테스트 케이스**: 한국항공우주(KAI, `corp_code` `00309503`, `stock_code` `047810`). 기존 QA는 전부 이 기업으로 검증됨.

---

## 다음 세션에서 이어서 할 일

1. **Supabase Auth Redirect URL 등록 (아직 안 함)** — Supabase 대시보드 → Authentication → URL Configuration에서 Redirect URL에 `https://repcha.vercel.app/auth/callback`(및 `/auth/reset-password`도) 추가 필요. 이거 없으면 배포 환경에서 회원가입 인증 메일/비밀번호 재설정 링크가 로컬(`localhost`)로 리다이렉트되거나 실패함 — 로컬 개발 중엔 안 드러나는 문제라 놓치기 쉬움.
2. **기존 매직링크 계정 마이그레이션**: 비밀번호 인증으로 전환하면서 기존에 매직링크로 가입된 계정(비밀번호 없음)은 새 로그인 폼으로 들어올 수 없음 — 로그인 화면의 "비밀번호를 잊으셨나요?" 흐름으로 비밀번호를 한 번 설정해야 함.
3. **`bodyFocus` 실제 프롬프트로 교체** — `lib/sections.ts`의 `bodyFocus` 4개 값은 전부 플레이스홀더. 형식이 정해지면 그 값만 교체하면 됨 (파이프라인은 이미 완성).
4. 미니프로젝트 제출 자료는 전부 완료됨 — `../미니프로젝트3_정원하.md`(배포 주소를 문서 맨 위에도 별도로 명시), `../스크린샷/`(7장), 코드까지 합쳐 `../미니프로젝트3_정원하_제출.zip`으로 만들어서 전달함(`node_modules`/`.next`/`.env.local` 제외 확인 완료). 추가로 손볼 내용이 생기면 이 zip만 다시 만들면 됨.

---

## 인증 방식 전환 + 스크랩 기능 (이번 세션에서 추가)

- **로그인/회원가입**: 매직링크 → 이메일+비밀번호로 전환. 회원가입 시 닉네임도 입력받아 `auth.users.raw_user_meta_data.nickname`에 저장(별도 `profiles` 테이블 없음). 이메일 인증(Confirm email)은 그대로 유지 — `signUp` 호출 시 Supabase가 자동으로 인증 메일 발송.
- **비밀번호 재설정**: `login-form.tsx`에 "비밀번호를 잊으셨나요?" 흐름 추가 → `resetPasswordForEmail` → `/auth/callback?next=/auth/reset-password` → `app/auth/reset-password/page.tsx`에서 `updateUser({ password })`. 기존 매직링크 계정을 잠그지 않기 위해 필수로 추가함.
- **홈 화면 로그인 패널**: 닉네임 인사말("{닉네임}님 반갑습니다 👋"), 통계 2종(내 리포트 개수, 스크랩한 뉴스/기사 개수), "마이페이지" 버튼(문구에서 "(내 리포트)" 제거) + `SignOutButton`을 같은 줄에 배치(높이는 같고 너비만 좁게 — `flex-1` vs `shrink-0`).
- **스크랩 기능(신규)**: `scraps` 테이블(`user_id, title, url, source_label`, `unique(user_id, url)`) 추가. 홈 뉴스 배너(`news-banner.tsx`)와 리포트 편집의 근거(`report-editor.tsx`) 양쪽에 스크랩 토글 버튼. API는 `app/api/scraps/route.ts` (POST=추가/DELETE=취소, url 기준). 마이페이지에 스크랩 목록 섹션(`app/mypage/scrap-list.tsx`) 추가. "분석 리포트" 스크랩 카테고리 분리는 보류(현재는 뉴스/기사 스크랩 한 종류만).
- **근거 검토 버그 수정**: "거절"은 `state='rejected'`로 바꾸기만 해서 검토 목록에 회색으로 남아있었음(DB에서 안 지워짐) — 요청대로 "삭제"로 이름을 바꾸고 `DELETE /api/cards/[id]`로 실제 `evidence_cards` 행을 삭제하도록 변경. "카드" 표기는 UI 문구에서 제거("근거 카드 검토" → "근거 검토").
- **마이페이지 사이드바 재구성**: `app/mypage/page.tsx`(서버, 데이터 패칭)가 리포트/스크랩 패널 JSX를 만들어 `mypage-content.tsx`(클라이언트, 탭 상태만 관리)에 슬롯으로 넘기는 구조 — 서버 컴포넌트를 클라이언트 컴포넌트의 children/prop으로 넘기는 패턴. 탭: 내 정보(`profile-form.tsx` — 닉네임 수정은 `supabase.auth.updateUser({ data: { nickname } })`, 비밀번호 변경은 `updateUser({ password })`, 둘 다 현재 세션만으로 가능해 별도 API route 불필요) / 내 리포트 / 스크랩. 로그아웃 버튼은 사이드바 하단으로 이동.
- **리포트 편집 "한눈에 보기" 모달**: `app/reports/[id]/overview-button.tsx` — 헤더 우측 상단 버튼, 클릭 시 페이지 이동 없이 모달을 띄우고 그 시점에 Supabase에서 섹션 body + 채택된(`state='accepted'`) 근거만 다시 조회해서 보고서처럼 쭉 읽는 뷰 + 섹션별 출처 링크를 보여줌. `ReportEditor`의 인메모리 상태를 공유하지 않고 매번 새로 쿼리하는 이유: 사용자가 요청한 게 "저장된 내용"이었고(초안 상태 노출 방지), 편집기 상태를 끌어올리는 것보다 훨씬 단순함.

---

## 서비스 소개 페이지 + 제출 준비 (이번 세션에서 추가)

- **`/about` 서비스 소개 페이지**: 로그아웃 상태로 처음 들어온 사람이 "뭐 하는 서비스인지" 알 방법이 없다는 미니프로젝트 REQ-05("최소한의 사용성") 갭을 메우려고 추가. 헤더(`site-header.tsx`) 네비에 "서비스 소개"를 "리포트 생성"보다 앞에 배치. 로그인 불필요, 정적 페이지.
- **미니프로젝트 요구사항 자가 점검**: REQ-01~05, API 키 하드코딩 여부(`process.env`로만 읽는지 grep 확인), 배포 주소 접속(별도 브라우저 세션 + 모바일 뷰포트로 확인), 빈 입력/AI 실패 시 에러 처리(`api/collect/route.ts`의 `try/catch` + `report-editor.tsx`의 `collectError` 표시)를 코드/실배포 기준으로 전부 확인함.
- **제출용 zip 구성**: `미니프로젝트3_정원하.md` + `스크린샷/`(7장) + `repcha/`(코드, `node_modules`/`.next`/`.env.local` 제외)를 하나의 zip으로 합쳐서 전달. `.env.local`은 보안상 제출물에서도 제외(실제 API 키 값이라 커밋도 안 하고 제출도 안 함 — 필요한 환경변수 이름 목록은 "10단계 배포 진행 기록" 및 아래 표 참고).

---

## 홈 화면 리디자인 (이번 세션에서 추가)

미니프로젝트 제출 이후 디벨롭 단계에서 홈(`/`) 레이아웃을 전면 개편함. 사용자가 참고 이미지(CNBC 뉴스 레이아웃, investing.com 히어로 배너)와 손그림 주석을 보여주고 방향을 정함.

- **로그인 패널 제거 → 헤더로 이동**: 기존에는 홈 화면 우측 1/3에 로그인/마이페이지 패널이 있었는데, 이를 없애고 최상단 로고 줄(`site-header.tsx`) 우측으로 옮김. `SiteHeader`가 (기존엔 정적 서버 컴포넌트였던 것을) `async` 서버 컴포넌트로 바뀌어 직접 유저/카운트를 조회하고, 신규 클라이언트 컴포넌트 `app/auth-controls.tsx`가 로그인 상태 분기를 담당: 로그인 시 닉네임+마이페이지+로그아웃을 인라인으로, 비로그인 시 "로그인" 버튼이 모달(기존 `overview-button.tsx`의 오버레이/Escape-닫기 패턴 재사용)을 열고 그 안에 기존 `LoginForm`을 그대로 삽입. `LoginForm` 자체는 수정 안 함 — 로그인 성공 후 `router.refresh()`가 서버 트리를 다시 그리면서 헤더가 `isLoggedIn=true`로 재마운트되고 모달 상태도 자연히 초기화됨.
- **"내 리포트"/"스크랩" 카운트 → 네비바로 이동**: 로그인 패널에 있던 통계 배지가 네비 바(빨간 줄, `서비스 소개`/`리포트 생성` 옆)로 옮겨감. 로그인 상태일 때만 노출.
- **히어로 배너 신규 추가** (`app/hero-banner.tsx`, 서버 컴포넌트): 홈 최상단에 investing.com 스타일(좌측 카피+CTA, 우측 비주얼) 배너. repcha의 "가챠" 컨셉을 담아 우측에 근거카드 목업 2~3장을 살짝 겹치고 회전시켜 배치(각 카드에 source_type 뱃지 + 클레임 + "승인 ✓" 배지). CTA는 `/companies`로 연결. 배경은 실제 사진을 나중에 붙일 예정이라 지금은 `bg-surface` 기본 배경(흰색/카드 배경 placeholder). 카피(배지 문구/헤드라인/서브텍스트)는 초안.
- **뉴스 배너 → CNBC 스타일 다단 섹션으로 전면 재작성** (`app/news-banner.tsx`): 기존 5초 자동회전 단일 카드 캐러셀을 없애고, 메인 기사 1개(큰 이미지+그라디언트 오버레이) + 보조 기사 2개(썸네일+헤드라인) + "최신 뉴스" 리스트 패널(텍스트만)로 구성된 정적 그리드로 교체. `getHeadlines()`가 최대 10개까지 주는 걸 그대로 씀(메인 1 + 보조 2 + 리스트 최대 6). 로그인 패널이 없어지면서 전체 폭을 다 쓸 수 있게 됨. 스크랩 토글은 메인/보조 기사에만 유지(리스트는 텍스트만, CNBC 참고 이미지와 동일).
- **`app/page.tsx` 대폭 축소**: `reportCount`/`scrapCount`/닉네임 조회 로직 전부 헤더로 이관, 로그인 패널 JSX 전체 제거. 이제 `<HeroBanner/>` + `<NewsBanner/>`만 렌더링.

---

## 홈 화면 후속 수정 (이번 세션에서 추가)

- **히어로 배너 카피 확정**: 임시 배지("근거를 카드로 뽑는 기업분석") 삭제, 메인 헤드라인을 "레포트를 가챠 해보세요!"로 교체.
- **네비바 통계 위치 수정**: "내 리포트"/"스크랩" 카운트가 `서비스 소개`/`리포트 생성`과 같은 줄 좌측에 붙어 있던 걸 `justify-between`으로 나눠서 우측 끝으로 이동.
- **히어로 배너 이미지 적용**: 사용자가 준 이미지 생성 프롬프트로 만든 가챠 머신 일러스트(`public/hero-gacha.png`)를 `hero-banner.tsx` 우측에 `next/image` `fill`+`object-cover object-right`로 적용, 기존 CSS 목업 카드는 제거(이미지 자체가 캡슐 속 서류/차트 아이콘으로 같은 컨셉을 이미 표현함). 이미지는 좌측 1/3이 빈 배경이라 텍스트와 안 겹침.
- **홈 배너 뉴스 소스를 NewsAPI → SerpAPI(Google 뉴스)로 교체**: NewsAPI 무료 플랜은 한국어 기사 인덱싱이 실제로 2~3일씩 지연됨을 라이브 API 호출로 직접 확인함(오늘이 8/10인데 qInTitle 검색도 8/7, q 본문 검색도 8/8이 최신이었음 — 캐시 문제가 아니라 소스 자체의 지연). `lib/sources/serp.ts`에 `getHeadlines()` 신규 추가 — `tbm=nws`(Google 뉴스 탭) + `tbs=qdr:d,sbd:1`(최근 1일, 날짜순 정렬)로 진짜 최신(수십 분~1시간 전) 기사를 가져옴. 썸네일(`thumbnail`)이 있어 이미지도 계속 지원됨. `lib/sources/news.ts`의 `getHeadlines`는 삭제(회사별 뉴스 수집용 `getNews`만 남음). 캐시는 기존과 동일하게 KST 자정 기준 하루 1회(`msSinceKstMidnight`를 `cache.ts`로 옮겨서 `news.ts`/`serp.ts` 양쪽에서 재사용) — SerpAPI 무료 쿼터가 월 100회뿐이라 절약 목적, 소스 자체가 실시간이라 하루 1회 캐시로도 문제(등 8/7 고정)는 해결됨.
- **주의할 점(다음에 참고)**: SerpAPI 쿼터(월 100회)를 이제 홈 배너(하루 1회, ~월 30회)와 리포트 생성 시 근거 수집(`getWebResults`, 리포트당 여러 번 호출)이 같이 나눠 쓰게 됨 — 리포트 생성을 많이 하는 달에는 쿼터 소진 속도를 한번 체크해봐야 함.
- **히어로 배너를 풀블리드로 재구성**: 카드 박스(`rounded-xl border bg-surface`)를 없애고 `-mx-6 sm:-mx-10`로 `main`의 좌우 패딩을 상쇄해 화면 폭 전체를 채우도록 변경(investing.com 참고). 이미지는 작은 우측 박스가 아니라 배너 전체의 `absolute fill` 배경으로 깔고, 높이도 `h-72 sm:h-96`으로 늘림. 텍스트 위에 `bg-gradient-to-r from-paper ...`로 좌측 스크림을 깔아 가독성 확보 — 모바일에서는 이미지가 텍스트 쪽으로 더 많이 번져 보여서 `from-65%`(sm 이상에서는 `from-40%`)로 반응형 조정함.
- **히어로 이미지가 큰 화면에서 원본 해상도(1376x768) 이상으로 늘어나며 흐려지는 문제**: 이미지를 감싸는 wrapper에 `max-w-[1376px] right-0`을 줘서 원본 폭 이상으로는 확대되지 않게 우측에 고정, 남는 좌측 공간은 스크림 그라디언트가 채움. 1920px+ 와이드 화면에서 확인 완료.
- **뉴스 이미지가 흐릿한 문제**: SerpAPI Google 뉴스 탭의 `thumbnail`이 92x92 수준 아이콘이라 큰 박스에 채우면 당연히 흐려짐. `lib/sources/serp.ts`의 `getHeadlines()`에 `fetchOgImage(url)` 추가 — 각 기사 원문 페이지를 직접 fetch해서 `og:image` meta 태그(보통 1000px 이상)를 정규식으로 추출, 실패/타임아웃(4초) 시에만 기존 SerpAPI thumbnail로 폴백. 한국 주요 뉴스 도메인(한경/YTN/머니투데이/연합뉴스TV/이데일리 등) 다수로 직접 curl 테스트해서 확인함. 하루 1회만 fetch(홈 헤드라인 캐시 주기)라 매 요청마다 추가 비용이 드는 건 아님.
- **근거 수집이 조용히 0건으로 끝나는 버그**: 배포(Vercel) 환경에서만 "근거 수집"을 눌러도 카드가 하나도 안 생기는 문제 발생. 원인 추적: (1) API 키/쿼터는 전부 정상(Vercel env 확인, SerpAPI 계정 조회로 쿼터 196/250 남음 확인) (2) AI 없이 DART만 쓰는 밸류에이션 섹션은 정상 동작 → AI 경로(Gemini)만 문제 (3) `api/collect/route.ts`가 `Promise.allSettled`로 카드/본문 생성 실패를 조용히 삼키고 있어서 원인이 로그에 전혀 안 남고 있었음 → 실패 사유를 `console.error`로 남기도록 수정 후 재배포해서 실제 원인 확인: Gemini가 `404 This model models/gemini-2.5-flash is no longer available to new users` 에러를 던지고 있었음(로컬 `.env.local`의 오래된 키는 여전히 되지만 Vercel의 키/계정 기준으로는 신규 사용자 취급돼 막힘). **`lib/ai/gemini.ts`의 `GEMINI_MODEL`을 `gemini-2.5-flash` → `gemini-flash-latest`(Google이 유지하는 최신 stable flash 별칭)로 교체**해서 해결 — 앞으로 모델이 또 sunset되는 걸 하드코딩된 버전명 때문에 다시 겪지 않도록 별칭을 씀. 재현/검증은 Supabase admin API로 임시 테스트 계정을 만들고 배포된 사이트에서 직접 로그인해 근거 수집을 눌러가며 확인함(로컬 dev 서버로는 재현이 안 됨 — 같은 코드라도 로컬 `.env.local` 키는 문제없이 통과했기 때문).
- **`Promise.allSettled` 실패를 삼키는 패턴 주의**: `api/collect/route.ts`처럼 "하나 실패해도 다른 하나는 살린다"는 의도로 `allSettled`를 쓸 때, rejected 사유를 로그로 안 남기면 이번처럼 원인 파악이 매우 어려워짐. 지금은 `console.error`로 남기도록 고쳐뒀음 — 비슷한 패턴을 추가할 때 참고.
- **리포트 삭제 기능 추가**: 마이페이지 "내 리포트" 목록에 삭제 기능이 없던 걸 추가함. `DELETE /api/reports/[id]`(신규, `api/cards/[id]/route.ts`와 동일한 패턴 — RLS가 소유권 검사, 남의 리포트면 0행 삭제→404) + `app/mypage/report-list.tsx`(신규 클라이언트 컴포넌트, `scrap-list.tsx`와 같은 구조로 `mypage/page.tsx`에서 인라인 `<ul>`을 대체). `report_sections`/`evidence_cards`는 FK `on delete cascade`라 리포트 하나만 지우면 섹션·근거까지 자동으로 같이 삭제됨(마이그레이션에서 이미 그렇게 설계돼 있었음, 삭제 API가 없었을 뿐). 스크랩 삭제와 달리 되돌릴 수 없는 데이터(리포트 전체)라 클릭 한 번으로 바로 지워지지 않게 "삭제" 클릭 시 "정말 삭제할까요? [삭제]/[취소]" 인라인 확인 단계를 한 번 거치도록 함.

---

## 10단계 배포 진행 기록

- **GitHub 푸시**: 저장소(`gcnrvi/repcha`, 퍼블릭)에 초기 스캐폴딩 커밋(`f52627e`) 이후 실제 앱 코드가 한 번도 커밋된 적이 없었음 — 여러 세션에 걸쳐 만든 기능이 전부 로컬 워킹 트리에만 있었음. `994a7c1` 커밋으로 전부 커밋+푸시 완료. `.env.local`은 `.gitignore`의 `.env*` 규칙으로 안전하게 제외됨(확인 완료, 실제 키 값은 커밋되지 않음).
- **저장소 구조 주의**: git 루트가 `repcha/`가 아니라 그 상위 폴더(`기업 분석 자동화 프로젝트/`)라서, Vercel 프로젝트 생성 시 **Root Directory를 `repcha`로 지정해야 함**.
- **겪은 문제 — Framework Preset이 Root Directory보다 먼저 고정됨**: 프로젝트를 처음 만들 때 Root Directory를 안 바꾼 채로 진행해서, Vercel이 그 시점에 저장소 루트에는 `package.json`이 없는 걸 보고 Framework Preset을 자동으로 "Other"(정적 사이트 취급)로 잡아버림. 이후 Root Directory만 `repcha`로 고쳐도 Framework Preset은 자동으로 안 바뀌어서, 빌드가 실제 Next.js 빌드 없이 수십 초 만에 "Ready"로 끝나고 배포 도메인 접속 시 Vercel 엣지 레벨 `404: NOT_FOUND`가 뜸(Next.js 자체 404 페이지가 아님 — 라우팅 대상 자체가 없다는 뜻). **Root Directory와 Framework Preset(Settings → Build and Deployment)을 둘 다 확인해야 하고, 세팅을 바꾼 뒤에는 반드시 수동으로 Redeploy(Use existing Build Cache 해제)해야 반영됨** — 설정만 바꾼다고 기존 배포가 다시 빌드되지 않음.
- **결과**: Root Directory + Framework Preset 수정 후 재배포 → `https://repcha.vercel.app` 정상 접속 확인 완료(별도 브라우저 세션, 모바일 뷰포트까지 확인). **남은 것은 Supabase Auth Redirect URL 등록뿐** (다음 세션 할 일 1번 참고).

---

## 실제로 만들면서 계획과 달라진 것들 (재발 방지용 — 이미 반영됨, 재작업 불필요)

- **Next.js 16은 `middleware.ts`가 아니라 `proxy.ts`다.** 파일명/export 함수명만 다르고 API는 동일.
- **DART `corpCode.xml`은 `new XMLParser({ parseTagValue: false })`로 파싱해야 한다** — 안 그러면 `fast-xml-parser`가 `corp_code`/`stock_code` 앞자리 0을 숫자로 변환해 날려버림 (`scripts/seed-companies.ts`).
- **NewsAPI는 복합어를 암묵적 AND로 처리해 결과가 쉽게 0건이 된다** — `lib/sections.ts`의 `newsQuery`는 항상 기업명만 쓰고, 복합 키워드는 SerpAPI(`webQuery`)에만 쓴다.
- **SerpAPI는 일반적인 검색어를 주면 옛날 기사가 상위에 잡힌다** — `lib/sources/serp.ts`의 `getWebResults`에 Google `tbs=qdr:` 최신성 필터 추가, 전 섹션 `webRecency: "m3"`(최근 3개월).
- **`lib/sources/cache.ts`의 `setCached`는 upsert 에러를 `console.error`로 남긴다** (조용히 무시되던 버그 수정).

---

## Context

산업 분석 → 기업 분석 → 투자·리스크 포인트 → 밸류에이션 리포트를 직접 써본 경험에서 출발. 실제 시간을 잡아먹는 건 글쓰기가 아니라 **정보를 찾고 확인하고 검증하는 일**이다.

- **작성자 지원(1단계, 지금 구현된 범위)**: DART 공시·재무 + 웹/뉴스를 끌어와 출처가 붙은 근거 카드로 만들고, 작성자가 컨펌한 것만 리포트에 반영.
- **소비자 지원(2단계, 미구현)**: 발행된 리포트를 공개 링크에서 섹션별 요약 → 드릴다운으로 읽음.

### 확정된 결정

| 항목 | 결정 |
| --- | --- |
| 스택 | Next.js 16 + Supabase + Gemini API + Vercel |
| 데이터 소스 | DART 오픈API(공시+재무) + NewsAPI(뉴스) + SerpAPI(웹 검색) |
| 인증 | Supabase Auth + RLS |
| 리포트 구조 | 5섹션 고정 (industry/company/thesis/risk/valuation), 좌측 고정 목차 + 연속 스크롤 |
| API 키 | DART / Gemini / NewsAPI / SerpAPI 전부 `.env.local` |

### 환각 방지 3원칙

1. **출처 없는 근거는 저장 불가** — `evidence_cards.source_url`이 `NOT NULL`. URL은 항상 소스 어댑터(코드)가 준 값만 쓰고, AI는 받은 근거의 **인덱스만** 지목한다.
2. **숫자는 AI가 쓰지 않는다** — 매출·영업이익 등은 `lib/metrics/finance.ts`가 코드로 계산해 `numbers` JSONB에 넣는다. AI가 쓰는 텍스트(카드 `claim`, 섹션 본문 초안) 속 숫자는 후처리 검증(`lib/ai/cards.ts`)에서 정규식으로 추출해 **원자료 텍스트에 없으면 폐기**한다.
3. **카드 단위 컨펌 토글** — 생성된 카드는 기본 `pending`. 작성자가 `accepted`로 바꾼 것만 "채택된 근거"로 노출.

---

## 아키텍처

**AI는 반드시 소스 어댑터 뒤에 온다.** AI가 외부에서 직접 정보를 가져오는 경로는 없다.

```
[소스 어댑터] → [원자료 + URL] → [Gemini] → [검증 필터] → [pending 카드] → [사용자 컨펌] → [리포트]
                                → [Gemini] → [검증 필터] → [report_sections.body] (본문 초안, 같은 근거 풀 재사용)
```

카드 검증: claim 속 숫자가 **그 근거 1개**의 원문에 있어야 함. 본문 초안 검증: 문단은 여러 근거를 종합하므로 **그 섹션 근거 풀 전체**(제목+스니펫+발행일) 텍스트와 대조.

### 파일 구조

```
proxy.ts                         Next 16 미들웨어 (middleware.ts 아님)
app/
  layout.tsx                     전역 레이아웃, SiteHeader 삽입
  site-header.tsx                전역 헤더 (async 서버 컴포넌트) — 로고 줄 우측에 AuthControls, 네비바(빨간 줄)에 서비스소개/리포트생성 + 로그인 시 내 리포트/스크랩 카운트
  auth-controls.tsx              헤더용 로그인/유저 메뉴 (클라이언트) — 비로그인 시 "로그인" 버튼→모달(LoginForm), 로그인 시 닉네임+마이페이지+로그아웃 인라인
  globals.css                    디자인 토큰 (아래 표 참고)
  page.tsx                       홈 랜딩 — HeroBanner + NewsBanner만 렌더(로그인 패널은 헤더로 이동)
  hero-banner.tsx                홈 상단 히어로 배너 (서버) — 가챠 컨셉 카피+CTA(/companies) + 근거카드 목업 비주얼, 배경은 흰색 placeholder
  news-banner.tsx                뉴스 섹션 (클라이언트) — CNBC 스타일: 메인기사1(이미지+오버레이)+보조기사2(썸네일)+최신뉴스 리스트, 스크랩 토글(메인/보조만)
  about/page.tsx                 서비스 소개 (로그인 불필요, 정적)
  mypage/page.tsx                서버 — 리포트/스크랩 패널 데이터 패칭 후 mypage-content.tsx에 슬롯으로 전달
  mypage/mypage-content.tsx      클라이언트 — 사이드바 탭(내 정보/내 리포트/스크랩) 상태만 관리
  mypage/profile-form.tsx        닉네임 수정 + 비밀번호 변경 폼
  mypage/scrap-list.tsx          스크랩 목록 + 삭제
  mypage/report-list.tsx         내 리포트 목록 + 삭제(클릭 시 인라인 확인 단계)
  login-form.tsx                 로그인/회원가입/비밀번호 찾기 탭 전환
  sign-out-button.tsx
  auth/callback/route.ts         Supabase Auth 콜백 (매직링크/이메일 인증/비밀번호 재설정 공용, `?next=`로 목적지 지정)
  auth/error/page.tsx
  auth/reset-password/page.tsx   "비밀번호를 잊으셨나요?" 흐름의 마지막 단계 — updateUser({ password })
  companies/page.tsx, company-search.tsx, actions.ts   기업 검색 → createReport(리포트+5섹션 동시 생성)
  reports/[id]/page.tsx          리포트 편집 페이지 (서버 컴포넌트, 헤더 배너: 기업명·종목코드·상태 칩 + OverviewButton)
  reports/[id]/report-editor.tsx 편집 UI (클라이언트) — 가장 복잡한 파일. 좌측 sticky 목차 + IntersectionObserver 스크롤스파이 + 우측 5섹션 항상 전체 펼침(접기 없음) + 근거별 스크랩 토글
  reports/[id]/overview-button.tsx  "한눈에 보기" 모달 — 열릴 때마다 저장된 body+채택 근거를 새로 조회
  api/collect/route.ts           POST { sectionId } → 근거 카드 + 본문 초안 동시 생성(Promise.allSettled로 서로 독립 실패)
  api/cards/[id]/route.ts        PATCH { state: "accepted" } → 승인 / DELETE → 실제 삭제(예전 "거절"은 삭제로 대체됨)
  api/reports/[id]/route.ts      DELETE → 리포트 삭제(섹션/근거는 FK cascade로 같이 삭제)
  api/scraps/route.ts            POST(추가)/DELETE(취소, url 기준)
lib/
  supabase/{client,server,admin}.ts
  sources/types.ts                SourceItem (title/url/sourceLabel/publishedAt/snippet/imageUrl?)
  sources/cache.ts                getCached(provider, key, maxAgeMs?)/setCached — maxAgeMs 없으면 무제한 캐시
  sources/dart.ts                 getFilings, getFinancials
  sources/news.ts                 getNews(기업별 q검색, 무제한 캐시)
  sources/serp.ts                 getWebResults (캐시+최신성 필터) + getHeadlines(홈배너용 Google 뉴스 tbm=nws, og:image 보강, KST 자정 기준 하루 1회 캐시)
  ai/gemini.ts                    Gemini 클라이언트
  ai/cards.ts                     buildEvidencePool, generateCardDrafts/validateDrafts(카드), generateBodyDraft/validateBodyDraft(본문 초안)
  metrics/finance.ts              buildValuationCards (AI 없이 코드 계산)
  sections.ts                     SECTION_COLLECTION_PLANS (섹션별 aiFocus + bodyFocus)
scripts/seed-companies.ts        DART 전체 기업 1회 적재
supabase/migrations/             0001_init.sql(테이블+RLS), 0002_...(보안 린터 경고 해결)
```

### 외부 API

- **DART** (`opendart.fss.or.kr`, 무료 일 20,000회): `/api/list.json`(공시 목록), `/api/fnlttSinglAcnt.json`(주요계정, 연결 우선 + 최신 분기부터 순서대로 시도), `/api/corpCode.xml`(시딩 전용).
- **NewsAPI** (`lib/sources/news.ts`): `/v2/everything?q=`(기업별, 캐시 무제한) / `?qInTitle=`(홈 배너, 캐시 24h — 본문 전체 검색은 관련 없는 기사가 섞여서 제목 검색으로 좁힘).
- **SerpAPI** (무료 월 100회): `?tbs=qdr:{recency}`. 캐시 키에 recency 포함.
- **Gemini** (`gemini-2.5-flash`): `responseMimeType: "application/json"` + `responseSchema`로 구조 강제. 스키마에 URL/자유 숫자 필드가 없어서 모델이 생성할 수 없음.

---

## 데이터 모델 (`supabase/migrations/0001_init.sql`)

```sql
companies (id, corp_code unique, corp_name, stock_code null, updated_at)
reports (id, user_id → auth.users, company_id → companies, title, status default 'draft', public_slug null, created_at, updated_at)
report_sections (id, report_id → reports, kind, position, body default '', summary null, unique(report_id, kind))
evidence_cards (id, section_id → report_sections, claim, source_type, source_title,
  source_url NOT NULL, source_published_at null, numbers jsonb null, state default 'pending', created_at)
search_cache (id, provider, cache_key, payload jsonb, fetched_at, unique(provider, cache_key))
scraps (id, user_id → auth.users, title, url, source_label null, created_at, unique(user_id, url))
```

**RLS**: `reports`는 `user_id = auth.uid()`. `report_sections`/`evidence_cards`는 부모 `reports`로 조인해 소유권 확인. `companies`는 인증 사용자 전체 읽기, 쓰기는 service role만. `search_cache`도 service role 전용. 계정 간 교차 접근 테스트로 검증됨(404).

**설계 이유**: 본문(`body`)과 근거(`evidence_cards`)를 분리 — 근거는 출처·상태·숫자를 가진 독립 레코드여야 컨펌 토글과 출처 추적이 가능하고, 본문은 (AI 초안이든 사람이 고친 것이든) 하나의 자유 텍스트로 남는다.

---

## 섹션별 수집 전략 (`lib/sections.ts`)

| 섹션 | DART 공시 | 웹 검색어 | AI 관점 (aiFocus/bodyFocus) |
| --- | --- | --- | --- |
| industry 산업 분석 | ✗ | `{기업명} 산업 전망` | 산업 동향·정책·전방 수요 |
| company 기업 분석 | ✓ | `{기업명} 사업 현황` | 사업 구조·최근 공시 이벤트 |
| thesis 투자 포인트 | ✓ | `{기업명} 수주 계약` | 성장 동인·신규 수주 |
| risk 리스크 | ✓ | `{기업명} 리스크` | 실적 하회·환율·원가·계약변경 |
| valuation 밸류에이션 | — | — | AI 미사용, 코드로 매출/영업이익/YoY/영업이익률 계산 |

`bodyFocus`(본문 초안용 지시문)는 4개 AI 섹션 전부 **플레이스홀더 상태** — 실제 형식이 정해지면 이 값만 교체.

---

## UI 디자인 시스템

시맨틱 토큰만 쓰고 컴포넌트에 `dark:` variant 없음 — 다크모드는 `globals.css`에서 토큰 값만 갈라짐(OS `prefers-color-scheme` 자동 감지).

| 토큰 | 역할 | 라이트 | 다크 |
| --- | --- | --- | --- |
| `paper` | 페이지 배경 | `#F7F8FA` | `#14100E` |
| `surface` | 카드/입력창 배경 | `#FFFFFF` | `#1E1815` |
| `surface-hover` | hover | `#EEF0F3` | `#271F1B` |
| `ink`/`ink-muted`/`ink-faint` | 텍스트 (기본/보조/3차) | `#191512`/`#6B5F5B`/`#9C908B` | `#F2EDEA`/`#B3A6A1`/`#7D716C` |
| `line`/`line-strong` | 테두리 | `#E7E1DE`/`#D3C9C5` | `#362D29`/`#493D38` |
| `brand`/`brand-strong` | 메인 컬러(워드마크·주요버튼·활성탭) | `#9C2E2E`/`#7A2422` | `#C24A47`/`#D66562` |
| `accepted`/`-bg`/`-border` | 채택된 근거 (초록) | `#1F8A5F`/`#EAF7F0`/`#BFE3D0` | `#4BBE8A`/`#12261C`/`#285C41` |
| `rejected`/`-bg`/`-border` | 거절된 근거 (회색조) | `#6B7280`/`#F1F1F3`/`#DADDE2` | `#94A3AE`/`#201C1A`/`#362E2A` |
| `danger` | 에러 (주황 — 브랜드 빨강과 안 겹치게) | `#C2410C` | `#F0883E` |
| `link`/`link-hover` | 출처 링크 | `#3B5BA6`/`#2D477F` | `#7DA3E0`/`#9CBBE8` |

**레이아웃 원칙**: 페이지 컨테이너는 `max-w` 캡 없이 `w-full` + 고정 패딩(화면 폭에 맞춰 꽉 채움, 검색 인풋 등 일부 내부 요소만 `max-w-md`로 좁게 유지). 주요 페이지(홈/마이페이지/기업검색/리포트편집)는 `overflow-hidden rounded-xl border bg-surface` 카드 + 상단 배너(제목/메타, `border-b`) 구조. 폰트는 Geist Sans/Mono + 한글 폴백(`"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR"`), Mono는 종목코드·숫자 배지 등 코드성 텍스트에만.

---

## 최근에 고친 실제 버그 (교훈만 — 재발 방지용)

- **투자 포인트(thesis) 섹션만 유독 본문 초안이 자주 폐기됨**: `lib/ai/cards.ts`의 `isSupportedByEvidence`가 숫자를 콤마 포함 문자열 그대로 대조하고 있었는데, Gemini가 가끔 원문의 "16만5,000원"을 "16만 5000원"처럼 천단위 콤마 없이 다시 씀 — 값은 같은데 문자열이 달라서 "근거에 없는 숫자"로 오인돼 문단 전체가 폐기됨. 근거 수집 자체가 아니라 사후 검증의 오탐이었고, 실제로 5번 중 1번꼴로 재현됨(결정론적 버그 아님). 투자 포인트 섹션이 유독 자주 걸린 이유는 수주잔고·목표주가처럼 콤마 들어간 큰 숫자가 다른 섹션보다 많아서. **대조 전에 양쪽 다 콤마를 제거**해서 해결(`replace(/,/g, "")`). 디버깅할 땐 `buildEvidencePool`/`generateBodyDraft`/`validateBodyDraft`를 직접 호출하는 임시 스크립트로 같은 근거 풀에 대해 여러 번 생성해보면 재현/확인이 빠름(캐시 덕분에 DART/뉴스/웹 API는 다시 안 불림, Gemini만 호출됨).
- **`report-editor.tsx` 스크롤 스파이/사이드바**: 좌측 목차를 `sticky top-0` + **`self-start`**로 둬야 한다 — `self-start` 없이 flex 기본 `align-items: stretch`를 쓰면 사이드바 박스가 콘텐츠 높이만큼 늘어나 버려서 sticky가 무의미해짐. 카드 자체의 `overflow-hidden`은 sticky를 깨지 않음(실제 스크롤은 문서 전체에서 일어나기 때문).
- **AI 본문 초안이 거의 무작위로 폐기됨**: 검증 로직(`validateBodyDraft`)의 대조 텍스트가 `title`+`snippet`만 쓰고 있었는데, 프롬프트(`formatEvidenceList`)는 모델에게 `publishedAt`(날짜)까지 보여주고 있었다. 모델이 정당하게 인용한 날짜가 대조 대상에 없어서 문단 전체가 폐기됨 — **대조 텍스트에 `publishedAt`도 포함**해서 해결. 추가로 모델이 임의로 붙이는 `(근거 0, 6)` 같은 인용 표시가 숫자로 오인돼 폐기를 유발해서, 프롬프트에 "인용 표시 달지 마라"를 명시.
- **뉴스 배너가 계속 같은 기사만 보임**: `search_cache`는 기본적으로 만료가 없다(의도적 — 근거 수집 캐시는 API 쿼터 보호용). 홈 배너용 `getHeadlines`만 `getCached`에 `maxAgeMs`(24시간)를 넘겨서 하루 단위로 새로고침되게 함.
- **뉴스 배너 이미지가 안 보임**: `SourceItem`에 애초에 이미지 필드가 없어서 NewsAPI의 `urlToImage`를 버리고 있었음 — `imageUrl` 필드 추가로 해결. (참고: 캐시에 이미지 필드 추가 전 데이터가 남아있으면 새 필드가 안 보이니, 스키마 바뀐 캐시는 수동으로 지워야 할 때가 있음.)

---

## 이후 로드맵 (구현 안 함, 참고용)

- **2단계** — 발행 + 공개 링크(`public_slug`), 소비자 뷰(같은 좌측 목차 컴포넌트를 펼침 기본값만 바꿔 재사용). RLS에 `status='published'` 공개 읽기 정책. 근거 수집 캐시(`search_cache`)에도 TTL 도입.
- **3단계** — DART 공시 원문(`document.xml`) 파싱, 기사 URL 본문 fetch로 SerpAPI 스니펫 보강.
- **4단계** — 밸류에이션: 주가 연동, PER/PBR 산출, 피어 비교.
