import { LoginForm } from "@/app/login-form";
import { SignOutButton } from "@/app/sign-out-button";
import { NewsBanner } from "@/app/news-banner";
import { getHeadlines } from "@/lib/sources/news";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";

export default async function Home() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const headlines = await getHeadlines().catch(() => []);

  let reportCount = 0;
  let scrapCount = 0;
  let scrapedUrls: string[] = [];

  if (userData?.user) {
    const [reportsRes, scrapsRes] = await Promise.all([
      supabase.from("reports").select("id", { count: "exact", head: true }),
      supabase.from("scraps").select("url"),
    ]);
    reportCount = reportsRes.count ?? 0;
    scrapedUrls = (scrapsRes.data ?? []).map((s) => s.url);
    scrapCount = scrapedUrls.length;
  }

  const nickname = (userData?.user?.user_metadata?.nickname as string | undefined) ?? null;

  return (
    <main className="w-full px-6 py-6 sm:px-10 sm:py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <NewsBanner
            items={headlines}
            isLoggedIn={!!userData?.user}
            scrapedUrls={scrapedUrls}
          />
        </div>

        <div className="rounded-xl border border-line bg-surface p-6 shadow-sm">
          {userData?.user ? (
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-base font-semibold text-ink">
                  {nickname ?? userData.user.email}님 반갑습니다 👋
                </p>
                <p className="mt-1 text-xs text-ink-faint">{userData.user.email}</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/mypage?tab=reports"
                  className="rounded-lg border border-line bg-paper px-3 py-3 text-center hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <p className="text-lg leading-none">📄</p>
                  <p className="mt-1.5 text-lg font-semibold text-ink">{reportCount}</p>
                  <p className="text-xs text-ink-faint">내 리포트</p>
                </Link>
                <Link
                  href="/mypage?tab=scraps"
                  className="rounded-lg border border-line bg-paper px-3 py-3 text-center hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <p className="text-lg leading-none">🔖</p>
                  <p className="mt-1.5 text-lg font-semibold text-ink">{scrapCount}</p>
                  <p className="text-xs text-ink-faint">스크랩한 뉴스/기사</p>
                </Link>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/mypage"
                  className="flex-1 rounded bg-brand px-3 py-2 text-center text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  마이페이지
                </Link>
                <SignOutButton />
              </div>
            </div>
          ) : (
            <LoginForm />
          )}
        </div>
      </div>
    </main>
  );
}
