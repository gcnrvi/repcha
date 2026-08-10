import {
  buildEvidencePool,
  generateBodyDraft,
  generateCardDrafts,
  validateBodyDraft,
  validateDrafts,
} from "@/lib/ai/cards";
import { buildValuationCards } from "@/lib/metrics/finance";
import { SECTION_COLLECTION_PLANS, type SectionKind } from "@/lib/sections";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { sectionId } = await request.json();
  if (!sectionId) {
    return NextResponse.json({ error: "sectionId가 필요합니다." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  // RLS가 소유권을 검사하므로, 본인 리포트의 섹션이 아니면 결과가 비어 온다.
  const { data: section, error: sectionError } = await supabase
    .from("report_sections")
    .select("id, kind, reports(companies(corp_code, corp_name))")
    .eq("id", sectionId)
    .single();

  if (sectionError || !section) {
    return NextResponse.json({ error: "섹션을 찾을 수 없습니다." }, { status: 404 });
  }

  const company = (
    section.reports as unknown as { companies: { corp_code: string; corp_name: string } } | null
  )?.companies;

  if (!company) {
    return NextResponse.json({ error: "기업 정보를 찾을 수 없습니다." }, { status: 404 });
  }

  const kind = section.kind as SectionKind;
  const plan = SECTION_COLLECTION_PLANS[kind];

  try {
    if (!plan.needsAI) {
      // 밸류에이션: AI 없이 코드가 계산한 숫자만 카드로 만든다. 본문 초안도 그 숫자 문장을 코드로만 이어붙인다.
      const metricCards = await buildValuationCards(company.corp_code);
      const bodyDraft =
        metricCards.length > 0 ? metricCards.map((c) => `${c.claim}.`).join(" ") : null;

      if (metricCards.length === 0) {
        return NextResponse.json({ inserted: 0, bodyDraft: null });
      }

      const { error: insertError } = await supabase.from("evidence_cards").insert(
        metricCards.map((c) => ({
          section_id: sectionId,
          claim: c.claim,
          source_type: "dart_financial",
          source_title: "DART 주요계정",
          source_url: c.sourceUrl,
          numbers: c.numbers,
        })),
      );

      if (insertError) throw new Error(insertError.message);
      return NextResponse.json({ inserted: metricCards.length, bodyDraft });
    }

    const evidence = await buildEvidencePool(kind, company.corp_name, company.corp_code);

    // 근거 카드 생성과 본문 초안 생성은 서로 독립적으로 성공/실패해야 한다 —
    // 하나가 실패해도 다른 하나는 살려서 반환한다 (allSettled로 격리 + 동시 실행으로 지연시간도 줄임).
    const [cardsResult, bodyResult] = await Promise.allSettled([
      generateCardDrafts(company.corp_name, plan.aiFocus, evidence).then((drafts) =>
        validateDrafts(drafts, evidence),
      ),
      generateBodyDraft(company.corp_name, plan.bodyFocus, evidence).then((raw) =>
        validateBodyDraft(raw, evidence),
      ),
    ]);

    // allSettled는 실패를 조용히 삼키므로, 원인 없이 "카드 0개"만 보이는 걸 막기 위해 반드시 로그를 남긴다.
    if (cardsResult.status === "rejected") {
      console.error(`generateCardDrafts 실패 (section=${sectionId}, kind=${kind}):`, cardsResult.reason);
    }
    if (bodyResult.status === "rejected") {
      console.error(`generateBodyDraft 실패 (section=${sectionId}, kind=${kind}):`, bodyResult.reason);
    }

    const validated = cardsResult.status === "fulfilled" ? cardsResult.value : [];
    const bodyDraft = bodyResult.status === "fulfilled" ? bodyResult.value || null : null;

    if (validated.length === 0) {
      return NextResponse.json({ inserted: 0, bodyDraft });
    }

    const { error: insertError } = await supabase.from("evidence_cards").insert(
      validated.map((c) => ({
        section_id: sectionId,
        claim: c.claim,
        source_type: c.sourceType,
        source_title: c.sourceTitle,
        source_url: c.sourceUrl,
        source_published_at: c.sourcePublishedAt,
      })),
    );

    if (insertError) throw new Error(insertError.message);
    return NextResponse.json({ inserted: validated.length, bodyDraft });
  } catch (err) {
    const message = err instanceof Error ? err.message : "근거 수집에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
