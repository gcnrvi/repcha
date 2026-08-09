import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { OverviewButton } from "./overview-button";
import { ReportEditor } from "./report-editor";

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/");

  const { data: report } = await supabase
    .from("reports")
    .select("id, title, status, companies(corp_name, stock_code)")
    .eq("id", id)
    .single();

  if (!report) notFound();

  const { data: sections } = await supabase
    .from("report_sections")
    .select(
      "id, kind, position, body, evidence_cards(id, claim, source_type, source_title, source_url, state, numbers)",
    )
    .eq("report_id", id)
    .order("position");

  const { data: scrapRows } = await supabase.from("scraps").select("url");
  const scrapedUrls = (scrapRows ?? []).map((s) => s.url);

  const company = report.companies as unknown as {
    corp_name: string;
    stock_code: string | null;
  } | null;
  const totalCards = (sections ?? []).reduce(
    (sum, s) => sum + (s.evidence_cards?.length ?? 0),
    0,
  );

  return (
    <main className="w-full px-6 py-6 sm:px-10 sm:py-8">
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <p className="font-mono text-xs text-ink-faint">
              {company?.corp_name}
              {company?.stock_code ? ` · KRX ${company.stock_code}` : ""}
            </p>
            <h1 className="mt-1 text-xl font-semibold text-ink">{report.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-line bg-surface-hover px-2.5 py-0.5 font-mono text-xs text-ink-muted">
                {report.status === "published" ? "발행됨" : "초안"}
              </span>
              <span className="rounded-full border border-line bg-surface-hover px-2.5 py-0.5 font-mono text-xs text-ink-muted">
                {(sections ?? []).length}개 섹션
              </span>
              <span className="rounded-full border border-line bg-surface-hover px-2.5 py-0.5 font-mono text-xs text-ink-muted">
                근거 {totalCards}건
              </span>
            </div>
          </div>
          <OverviewButton
            reportId={id}
            title={report.title}
            companyName={company?.corp_name}
          />
        </div>

        <ReportEditor sections={sections ?? []} scrapedUrls={scrapedUrls} />
      </div>
    </main>
  );
}
