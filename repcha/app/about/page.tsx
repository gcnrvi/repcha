import Link from "next/link";

export default function AboutPage() {
  return (
    <main className="w-full px-6 py-6 sm:px-10 sm:py-8">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="border-b border-line px-6 py-5">
          <h1 className="text-lg font-semibold text-ink">REPCHA는 이런 서비스입니다</h1>
          <p className="mt-1 text-sm text-ink-muted">
            기업분석 리포트를 쓰는 사람이 근거를 모으고 확인하는 데 걸리는 시간을 줄여줍니다.
          </p>
        </div>

        <div className="flex flex-col gap-6 p-6">
          <section>
            <h2 className="text-sm font-medium text-ink">무엇을 하나요</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              기업을 검색해서 리포트를 만들면 DART 공시·재무와 뉴스·웹 검색 결과를 근거 카드로
              자동으로 모아줍니다. 작성자는 그중 채택할 근거만 승인하면 되고, 출처가 없거나
              원문에 없는 숫자를 쓴 근거는 자동으로 걸러집니다.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-medium text-ink">이런 순서로 씁니다</h2>
            <ol className="mt-2 flex flex-col gap-1.5 text-sm text-ink-muted">
              <li>1. 기업을 검색해서 리포트 생성</li>
              <li>2. 섹션마다 “근거 수집”을 눌러 근거 카드·본문 초안 받기</li>
              <li>3. 근거 카드를 승인하거나 삭제하며 컨펌</li>
              <li>4. “한눈에 보기”로 완성된 리포트 확인</li>
            </ol>
          </section>

          <section>
            <h2 className="text-sm font-medium text-ink">주요 기능</h2>
            <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink-muted">
              <li>· 근거 카드 자동 수집 + 승인/삭제로 컨펌</li>
              <li>· 좌측 목차로 편집하고 “한눈에 보기”로 완성본 확인</li>
              <li>· 내 리포트·스크랩한 뉴스/기사를 마이페이지에서 관리</li>
            </ul>
          </section>

          <Link
            href="/"
            className="self-start rounded bg-brand px-4 py-2 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            시작하기
          </Link>
        </div>
      </div>
    </main>
  );
}
