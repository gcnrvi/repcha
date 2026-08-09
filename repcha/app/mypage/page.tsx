import { MyPageContent } from "@/app/mypage/mypage-content";
import { ScrapList } from "@/app/mypage/scrap-list";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

export default async function MyPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialTab = tab === "reports" || tab === "scraps" ? tab : "info";

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData?.user) redirect("/");

  const { data: reports } = await supabase
    .from("reports")
    .select("id, title, status, updated_at, companies(corp_name)")
    .order("updated_at", { ascending: false });

  const { data: scraps } = await supabase
    .from("scraps")
    .select("id, title, url, source_label, created_at")
    .order("created_at", { ascending: false });

  const nickname = (userData.user.user_metadata?.nickname as string | undefined) ?? null;

  const reportsPanel = (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
      <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-5">
        <div>
          <h1 className="text-lg font-semibold text-ink">내 리포트</h1>
          <p className="mt-1 text-xs text-ink-faint">{reports?.length ?? 0}개</p>
        </div>
        <Link
          href="/companies"
          className="shrink-0 rounded bg-brand px-3 py-2 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          + 새 리포트 만들기
        </Link>
      </div>

      <ul className="divide-y divide-line">
        {reports?.map((report) => (
          <li key={report.id}>
            <Link
              href={`/reports/${report.id}`}
              className="flex items-center justify-between px-6 py-4 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
            >
              <span>
                {report.title}{" "}
                <span className="text-sm text-ink-muted">
                  · {(report.companies as unknown as { corp_name: string } | null)?.corp_name}
                </span>
              </span>
              <span className="text-xs text-ink-faint">{report.status}</span>
            </Link>
          </li>
        ))}
      </ul>

      {reports?.length === 0 && (
        <p className="p-6 text-sm text-ink-muted">아직 만든 리포트가 없습니다.</p>
      )}
    </div>
  );

  const scrapsPanel = (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
      <div className="border-b border-line px-6 py-5">
        <h2 className="text-lg font-semibold text-ink">스크랩한 뉴스/기사</h2>
        <p className="mt-1 text-xs text-ink-faint">{scraps?.length ?? 0}개</p>
      </div>

      <ScrapList scraps={scraps ?? []} />
    </div>
  );

  return (
    <main className="w-full px-6 py-6 sm:px-10 sm:py-8">
      <Suspense fallback={null}>
        <MyPageContent
          email={userData.user.email ?? ""}
          nickname={nickname}
          reportsPanel={reportsPanel}
          scrapsPanel={scrapsPanel}
          initialTab={initialTab}
        />
      </Suspense>
    </main>
  );
}
