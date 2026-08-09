"use client";

import { SECTION_LABELS, SECTION_KINDS, type SectionKind } from "@/lib/sections";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";

type OverviewCard = {
  id: string;
  claim: string;
  source_type: string;
  source_title: string;
  source_url: string;
};

type OverviewSection = {
  kind: SectionKind;
  body: string;
  cards: OverviewCard[];
};

const SOURCE_TYPE_LABELS: Record<string, string> = {
  dart_filing: "DART 공시",
  dart_financial: "DART 재무",
  web: "웹",
};

export function OverviewButton({
  reportId,
  title,
  companyName,
}: {
  reportId: string;
  title: string;
  companyName?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sections, setSections] = useState<OverviewSection[] | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  async function handleOpen() {
    setOpen(true);
    setLoading(true);

    const supabase = createClient();
    const { data } = await supabase
      .from("report_sections")
      .select(
        "kind, position, body, evidence_cards(id, claim, source_type, source_title, source_url, state)",
      )
      .eq("report_id", reportId)
      .order("position");

    const rows = data ?? [];
    const ordered = SECTION_KINDS.filter((k) => rows.some((s) => s.kind === k)).map(
      (kind) => {
        const section = rows.find((s) => s.kind === kind)!;
        return {
          kind,
          body: section.body,
          cards: (section.evidence_cards ?? []).filter(
            (c) => c.state === "accepted",
          ) as OverviewCard[],
        };
      },
    );

    setSections(ordered);
    setLoading(false);
  }

  return (
    <>
      <button
        onClick={handleOpen}
        className="shrink-0 rounded border border-line-strong px-3 py-2 text-sm font-medium text-ink-muted hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        한눈에 보기
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
              <div>
                <p className="font-mono text-xs text-ink-faint">{companyName}</p>
                <h2 className="mt-1 text-lg font-semibold text-ink">{title}</h2>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="닫기"
                className="shrink-0 rounded p-1 text-ink-faint hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {loading || !sections ? (
                <p className="text-sm text-ink-faint">불러오는 중...</p>
              ) : (
                <div className="flex flex-col gap-8">
                  {sections.map((section) => (
                    <div key={section.kind}>
                      <h3 className="text-base font-semibold text-ink">
                        {SECTION_LABELS[section.kind]}
                      </h3>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                        {section.body.trim() === "" ? (
                          <span className="text-ink-faint">작성된 내용이 없습니다.</span>
                        ) : (
                          section.body
                        )}
                      </p>
                      {section.cards.length > 0 && (
                        <ul className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
                          {section.cards.map((card) => (
                            <li key={card.id} className="text-xs">
                              <span className="mr-1.5 rounded bg-surface-hover px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
                                {SOURCE_TYPE_LABELS[card.source_type] ?? card.source_type}
                              </span>
                              <a
                                href={card.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-link underline hover:text-link-hover"
                              >
                                {card.source_title}
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
