"use client";

import { SECTION_LABELS, SECTION_KINDS, type SectionKind } from "@/lib/sections";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";

type EvidenceCard = {
  id: string;
  claim: string;
  source_type: string;
  source_title: string;
  source_url: string;
  state: string;
  numbers: Record<string, number> | null;
};

const SOURCE_TYPE_LABELS: Record<string, string> = {
  dart_filing: "DART 공시",
  dart_financial: "DART 재무",
  web: "웹",
};

function formatEok(amount: number): string {
  return (amount / 100_000_000).toLocaleString("ko-KR", { maximumFractionDigits: 0 });
}

function formatPercent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function NumbersTable({ numbers }: { numbers: Record<string, number> }) {
  const rows: [string, string][] = [];
  if ("thisTermAmount" in numbers) rows.push(["당기", `${formatEok(numbers.thisTermAmount)}억원`]);
  if ("priorTermAmount" in numbers) rows.push(["전기", `${formatEok(numbers.priorTermAmount)}억원`]);
  if ("yoyPercent" in numbers) rows.push(["전년동기 대비", formatPercent(numbers.yoyPercent)]);
  if ("operatingMarginPercent" in numbers)
    rows.push(["영업이익률", `${numbers.operatingMarginPercent.toFixed(1)}%`]);
  if (rows.length === 0) return null;

  return (
    <table className="mt-2 w-full border-collapse text-xs">
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="border-t border-line">
            <td className="py-1 pr-2 text-ink-faint">{label}</td>
            <td className="py-1 text-right font-mono tabular-nums text-ink">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SourceTag({ sourceType }: { sourceType: string }) {
  return (
    <span className="rounded bg-surface-hover px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
      {SOURCE_TYPE_LABELS[sourceType] ?? sourceType}
    </span>
  );
}

type Section = {
  id: string;
  kind: SectionKind;
  position: number;
  body: string;
  evidence_cards: EvidenceCard[];
};

export function ReportEditor({
  sections,
  scrapedUrls = [],
}: {
  sections: Section[];
  scrapedUrls?: string[];
}) {
  const [activeKind, setActiveKind] = useState<SectionKind | null>(
    sections[0]?.kind ?? null,
  );
  const [bodies, setBodies] = useState<Record<string, string>>(() =>
    Object.fromEntries(sections.map((s) => [s.kind, s.body])),
  );
  const [scraped, setScraped] = useState<Set<string>>(() => new Set(scrapedUrls));
  const sectionRefs = useRef<Partial<Record<SectionKind, HTMLDivElement>>>({});

  const orderedKinds = SECTION_KINDS.filter((k) =>
    sections.some((s) => s.kind === k),
  );

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const kind = (visible[0]?.target as HTMLElement | undefined)?.dataset.kind;
        if (kind) setActiveKind(kind as SectionKind);
      },
      { rootMargin: "-10% 0px -70% 0px" },
    );

    Object.values(sectionRefs.current).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [sections.length]);

  function scrollToSection(kind: SectionKind) {
    setActiveKind(kind);
    sectionRefs.current[kind]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function toggleScrap(card: EvidenceCard) {
    const wasScraped = scraped.has(card.source_url);
    setScraped((prev) => {
      const next = new Set(prev);
      if (wasScraped) next.delete(card.source_url);
      else next.add(card.source_url);
      return next;
    });
    if (wasScraped) {
      await fetch(`/api/scraps?url=${encodeURIComponent(card.source_url)}`, {
        method: "DELETE",
      });
    } else {
      await fetch("/api/scraps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: card.source_title,
          url: card.source_url,
          sourceLabel: SOURCE_TYPE_LABELS[card.source_type] ?? card.source_type,
        }),
      });
    }
  }

  return (
    <div className="flex">
      {/* 좌측 목차: 항상 같은 자리에서 5개 섹션으로 바로 이동, 스크롤에 따라 활성 항목 갱신 */}
      <nav className="sticky top-0 flex w-44 shrink-0 flex-col gap-1 self-start border-r border-line p-4">
        {orderedKinds.map((kind, i) => (
          <button
            key={kind}
            onClick={() => scrollToSection(kind)}
            className={`flex items-center gap-2 rounded px-2 py-2 text-left text-sm whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              activeKind === kind
                ? "bg-surface-hover font-medium text-brand"
                : "text-ink-faint hover:text-ink"
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] ${
                activeKind === kind
                  ? "bg-brand text-on-fill"
                  : "bg-surface-hover text-ink-faint"
              }`}
            >
              {i + 1}
            </span>
            {SECTION_LABELS[kind]}
          </button>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col divide-y divide-line">
        {sections.map((section) => (
          <SectionBlock
            key={section.id}
            ref={(el) => {
              if (el) sectionRefs.current[section.kind] = el;
            }}
            section={section}
            body={bodies[section.kind] ?? section.body}
            onBodyChange={(value) =>
              setBodies((prev) => ({ ...prev, [section.kind]: value }))
            }
            scraped={scraped}
            onToggleScrap={toggleScrap}
          />
        ))}
      </div>
    </div>
  );
}

function SectionBlock({
  section,
  body,
  onBodyChange,
  scraped,
  onToggleScrap,
  ref,
}: {
  section: Section;
  body: string;
  onBodyChange: (value: string) => void;
  scraped: Set<string>;
  onToggleScrap: (card: EvidenceCard) => void;
  ref: (el: HTMLDivElement | null) => void;
}) {
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [cards, setCards] = useState(section.evidence_cards);
  const [collecting, setCollecting] = useState(false);
  const [collectError, setCollectError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleChange(value: string) {
    onBodyChange(value);
    setSaveState("saving");
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const supabase = createClient();
      await supabase
        .from("report_sections")
        .update({ body: value })
        .eq("id", section.id);
      setSaveState("saved");
    }, 600);
  }

  async function handleCollect() {
    setCollecting(true);
    setCollectError(null);
    try {
      const res = await fetch("/api/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionId: section.id }),
      });
      if (!res.ok) throw new Error(await res.text());
      const { bodyDraft } = await res.json();

      const supabase = createClient();
      const { data } = await supabase
        .from("evidence_cards")
        .select("id, claim, source_type, source_title, source_url, state, numbers")
        .eq("section_id", section.id)
        .order("created_at", { ascending: false });
      setCards(data ?? []);

      if (bodyDraft) {
        const shouldApply =
          body.trim() === "" ||
          window.confirm("이미 작성된 내용이 있습니다. AI가 생성한 초안으로 덮어쓸까요?");
        if (shouldApply) {
          if (debounceRef.current) clearTimeout(debounceRef.current);
          onBodyChange(bodyDraft);
          setSaveState("saving");
          await supabase
            .from("report_sections")
            .update({ body: bodyDraft })
            .eq("id", section.id);
          setSaveState("saved");
        }
      }
    } catch (err) {
      setCollectError(err instanceof Error ? err.message : "수집에 실패했습니다.");
    } finally {
      setCollecting(false);
    }
  }

  async function handleAccept(cardId: string) {
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, state: "accepted" } : c)),
    );
    const res = await fetch(`/api/cards/${cardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: "accepted" }),
    });
    if (!res.ok) {
      // 실패하면 다시 목록을 읽어와 실제 상태로 되돌린다.
      const supabase = createClient();
      const { data } = await supabase
        .from("evidence_cards")
        .select("id, claim, source_type, source_title, source_url, state, numbers")
        .eq("section_id", section.id)
        .order("created_at", { ascending: false });
      setCards(data ?? []);
    }
  }

  async function handleDelete(cardId: string) {
    const prevCards = cards;
    setCards((prev) => prev.filter((c) => c.id !== cardId));
    const res = await fetch(`/api/cards/${cardId}`, { method: "DELETE" });
    if (!res.ok) {
      // 실패하면 되돌린다.
      setCards(prevCards);
    }
  }

  const acceptedCards = cards.filter((c) => c.state === "accepted");
  const reviewCards = cards.filter((c) => c.state !== "accepted");

  return (
    <div
      ref={ref}
      data-kind={section.kind}
      className="scroll-mt-4 p-6"
    >
      <h2 className="text-sm font-medium text-ink">{SECTION_LABELS[section.kind]}</h2>

      <textarea
        value={body}
        onChange={(e) => handleChange(e.target.value)}
        rows={6}
        placeholder="이 섹션의 내용을 작성하세요..."
        className="mt-3 w-full resize-y rounded border border-line-strong bg-surface p-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
      />
      <p className="mt-1 h-4 text-xs text-ink-faint">
        {saveState === "saving" ? "저장 중..." : saveState === "saved" ? (
          <span className="text-accepted">저장됨</span>
        ) : (
          ""
        )}
      </p>

      {acceptedCards.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-medium text-ink">
            채택된 근거 <span className="text-ink-faint">{acceptedCards.length}건</span>
          </h3>
          <ul className="mt-2 flex flex-col gap-2">
            {acceptedCards.map((card) => (
              <li
                key={card.id}
                className="rounded border border-accepted-border bg-accepted-bg p-3 text-sm text-ink"
              >
                <SourceTag sourceType={card.source_type} />
                <p className="mt-1">{card.claim}</p>
                {card.numbers && <NumbersTable numbers={card.numbers} />}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <a
                    href={card.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="min-w-0 truncate text-xs text-link underline hover:text-link-hover"
                  >
                    {card.source_title}
                  </a>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={() => onToggleScrap(card)}
                      className={`text-xs ${
                        scraped.has(card.source_url)
                          ? "font-medium text-brand"
                          : "text-ink-faint hover:text-ink"
                      }`}
                    >
                      {scraped.has(card.source_url) ? "스크랩됨" : "스크랩"}
                    </button>
                    <button
                      onClick={() => handleDelete(card.id)}
                      className="text-xs text-ink-faint hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between">
        <h3 className="text-sm font-medium text-ink">
          근거 검토 <span className="text-ink-faint">{reviewCards.length}건</span>
        </h3>
        <button
          onClick={handleCollect}
          disabled={collecting}
          className="rounded bg-brand px-3 py-1.5 text-xs font-medium text-on-fill hover:bg-brand-strong disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {collecting ? "수집 중..." : "근거 수집"}
        </button>
      </div>

      {collectError && (
        <p className="mt-2 text-xs text-danger">{collectError}</p>
      )}

      <ul className="mt-2 flex flex-col gap-2">
        {reviewCards.map((card) => (
          <li
            key={card.id}
            className="rounded border border-line bg-surface p-3 text-sm text-ink"
          >
            <SourceTag sourceType={card.source_type} />
            <p className="mt-1">{card.claim}</p>
            {card.numbers && <NumbersTable numbers={card.numbers} />}
            <div className="mt-2 flex items-center justify-between gap-2">
              <a
                href={card.source_url}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 truncate text-xs text-link underline hover:text-link-hover"
              >
                {card.source_title}
              </a>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() => onToggleScrap(card)}
                  className={`text-xs ${
                    scraped.has(card.source_url)
                      ? "font-medium text-brand"
                      : "text-ink-faint hover:text-ink"
                  }`}
                >
                  {scraped.has(card.source_url) ? "스크랩됨" : "스크랩"}
                </button>
                <button
                  onClick={() => handleDelete(card.id)}
                  className="text-xs text-ink-faint hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  삭제
                </button>
                <button
                  onClick={() => handleAccept(card.id)}
                  className="rounded bg-brand px-2 py-1 text-xs font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  승인
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {cards.length === 0 && (
        <p className="mt-2 text-xs text-ink-faint">
          아직 수집된 근거가 없습니다.
        </p>
      )}
    </div>
  );
}
