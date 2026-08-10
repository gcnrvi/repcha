import { AuthControls } from "@/app/auth-controls";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";

export async function SiteHeader() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const isLoggedIn = !!userData?.user;

  let reportCount = 0;
  let scrapCount = 0;

  if (userData?.user) {
    const [reportsRes, scrapsRes] = await Promise.all([
      supabase.from("reports").select("id", { count: "exact", head: true }),
      supabase.from("scraps").select("id", { count: "exact", head: true }),
    ]);
    reportCount = reportsRes.count ?? 0;
    scrapCount = scrapsRes.count ?? 0;
  }

  const nickname = (userData?.user?.user_metadata?.nickname as string | undefined) ?? null;
  const email = userData?.user?.email ?? null;

  return (
    <div>
      <div className="flex items-center justify-between px-6 py-4 sm:px-8">
        <Link
          href="/"
          className="text-3xl font-semibold tracking-tight text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          repcha
        </Link>
        <AuthControls isLoggedIn={isLoggedIn} nickname={nickname} email={email} />
      </div>
      <nav className="flex items-center justify-between gap-2 bg-brand px-6 py-3 sm:px-8">
        <div className="flex items-center gap-2">
          <Link
            href="/about"
            className="rounded px-3 py-1.5 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-fill"
          >
            서비스 소개
          </Link>
          <Link
            href="/companies"
            className="rounded px-3 py-1.5 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-fill"
          >
            리포트 생성
          </Link>
        </div>
        {isLoggedIn && (
          <div className="flex items-center gap-2">
            <Link
              href="/mypage?tab=reports"
              className="rounded px-3 py-1.5 text-sm font-medium text-on-fill/80 hover:bg-brand-strong hover:text-on-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-fill"
            >
              내 리포트 {reportCount}
            </Link>
            <Link
              href="/mypage?tab=scraps"
              className="rounded px-3 py-1.5 text-sm font-medium text-on-fill/80 hover:bg-brand-strong hover:text-on-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-fill"
            >
              스크랩 {scrapCount}
            </Link>
          </div>
        )}
      </nav>
    </div>
  );
}
