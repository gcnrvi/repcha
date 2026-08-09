import Link from "next/link";

export function SiteHeader() {
  return (
    <div>
      <div className="px-6 py-4 sm:px-8">
        <Link
          href="/"
          className="text-3xl font-semibold tracking-tight text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          repcha
        </Link>
      </div>
      <nav className="flex items-center gap-2 bg-brand px-6 py-3 sm:px-8">
        <Link
          href="/companies"
          className="rounded px-3 py-1.5 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-fill"
        >
          리포트 생성
        </Link>
        <Link
          href="/about"
          className="rounded px-3 py-1.5 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-fill"
        >
          서비스 소개
        </Link>
      </nav>
    </div>
  );
}
