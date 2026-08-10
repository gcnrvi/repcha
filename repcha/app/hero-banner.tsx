import Image from "next/image";
import Link from "next/link";

export function HeroBanner() {
  return (
    <div className="relative -mx-6 h-72 overflow-hidden bg-paper sm:-mx-10 sm:h-96">
      <div className="absolute inset-y-0 right-0 w-full max-w-[1376px]">
        <Image
          src="/hero-gacha.png"
          alt="근거 카드를 뽑는 가챠 머신"
          fill
          priority
          sizes="(min-width: 1400px) 1376px, 100vw"
          className="object-cover object-right"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-paper from-65% via-paper/70 to-transparent sm:from-40%" />

      <div className="relative flex h-full max-w-lg flex-col justify-center gap-4 px-6 sm:px-10">
        <h1 className="text-2xl font-semibold leading-tight text-ink sm:text-4xl">
          레포트를 가챠 해보세요!
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-ink-muted sm:text-base">
          DART 공시·재무와 뉴스·웹 검색 결과를 출처가 붙은 근거 카드로 모아보세요!
          작성자는 그중 채택할 카드만 뽑아 리포트에 반영하면 됩니다.
        </p>
        <Link
          href="/companies"
          className="mt-2 w-fit rounded bg-brand px-5 py-2.5 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          리포트 생성하기
        </Link>
      </div>
    </div>
  );
}
