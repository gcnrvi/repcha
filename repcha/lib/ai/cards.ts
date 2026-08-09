import { Type } from "@google/genai";
import { SECTION_COLLECTION_PLANS, type SectionKind } from "@/lib/sections";
import { getFilings } from "@/lib/sources/dart";
import { getNews } from "@/lib/sources/news";
import { getWebResults } from "@/lib/sources/serp";
import type { SourceItem } from "@/lib/sources/types";
import { getGeminiClient, GEMINI_MODEL } from "./gemini";

export type EvidenceItem = SourceItem & { sourceType: "dart_filing" | "web" };

function formatYYYYMMDD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

/** 섹션 종류에 맞는 소스들을 호출해 하나의 근거 배열로 합친다. AI는 아직 등장하지 않는다. */
export async function buildEvidencePool(
  kind: SectionKind,
  companyName: string,
  corpCode: string,
): Promise<EvidenceItem[]> {
  const plan = SECTION_COLLECTION_PLANS[kind];
  const items: EvidenceItem[] = [];

  if (plan.includeDartFilings) {
    const end = new Date();
    const begin = new Date(end);
    begin.setDate(begin.getDate() - 90);
    const filings = await getFilings(corpCode, {
      bgnDe: formatYYYYMMDD(begin),
      endDe: formatYYYYMMDD(end),
    });
    items.push(...filings.map((f) => ({ ...f, sourceType: "dart_filing" as const })));
  }

  const newsQuery = plan.newsQuery(companyName);
  if (newsQuery) {
    const news = await getNews(newsQuery);
    items.push(...news.map((n) => ({ ...n, sourceType: "web" as const })));
  }

  const webQuery = plan.webQuery(companyName);
  if (webQuery) {
    const web = await getWebResults(webQuery, plan.webRecency);
    items.push(...web.map((w) => ({ ...w, sourceType: "web" as const })));
  }

  return items;
}

const DRAFT_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      evidenceIndex: { type: Type.INTEGER },
      claim: { type: Type.STRING },
    },
    required: ["evidenceIndex", "claim"],
  },
};

/** 근거 목록을 프롬프트에 넣을 텍스트로 포맷팅한다. buildPrompt/buildBodyPrompt가 공유. */
function formatEvidenceList(evidence: EvidenceItem[]): string {
  return evidence
    .map(
      (e, i) =>
        `[${i}] ${e.title}\n${e.snippet}\n(출처: ${e.sourceLabel}${e.publishedAt ? ", " + e.publishedAt : ""})`,
    )
    .join("\n\n");
}

function buildPrompt(companyName: string, focus: string, evidence: EvidenceItem[]): string {
  return `당신은 ${companyName}에 대한 투자 리포트를 쓰는 애널리스트를 돕는 리서치 보조원입니다.

아래는 수집된 근거 자료 목록입니다 (번호는 0부터 시작).

${formatEvidenceList(evidence)}

${focus}

지시사항:
- 위 근거 중 실제로 이 관점에서 의미 있는 것만 골라 최대 5개의 claim을 작성하라. 관련 없는 근거는 버려라.
- 각 claim은 반드시 근거 목록 중 하나(evidenceIndex)에만 대응해야 한다. 여러 근거를 합쳐 하나의 claim을 만들지 마라.
- claim에 숫자를 쓸 경우, 그 숫자는 반드시 evidenceIndex가 가리키는 근거의 제목이나 스니펫에 이미 등장한 숫자여야 한다. 근거에 없는 숫자를 계산하거나 추정해서 쓰지 마라.
- claim은 한국어 한 문장으로, 사실만 담백하게 서술하라. 의견이나 전망을 새로 만들어내지 마라.
- 의미 있는 근거가 하나도 없으면 빈 배열을 반환하라.`;
}

export type CardDraft = { evidenceIndex: number; claim: string };

/** Gemini에게 근거 배열을 주고 claim 초안을 받는다. URL은 절대 모델에게 생성시키지 않는다. */
export async function generateCardDrafts(
  companyName: string,
  focus: string,
  evidence: EvidenceItem[],
): Promise<CardDraft[]> {
  if (evidence.length === 0) return [];

  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: buildPrompt(companyName, focus, evidence),
    config: {
      responseMimeType: "application/json",
      responseSchema: DRAFT_SCHEMA,
    },
  });

  const text = response.text;
  if (!text) return [];

  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d): d is CardDraft =>
        typeof d?.evidenceIndex === "number" && typeof d?.claim === "string",
    );
  } catch {
    return [];
  }
}

function extractNumberTokens(text: string): string[] {
  return text.match(/\d[\d,.]*%?/g) ?? [];
}

function isSupportedByEvidence(claim: string, evidenceText: string): boolean {
  // Gemini가 "16만5,000원"을 "16만 5000원"처럼 천단위 콤마 없이 다시 쓰는 경우가 있다.
  // 값 자체는 원문과 같으므로 콤마 유무 차이로 통째로 폐기하지 않도록 비교 전에 콤마를 없앤다.
  const normalizedEvidence = evidenceText.replace(/,/g, "");
  return extractNumberTokens(claim).every((n) =>
    normalizedEvidence.includes(n.replace(/,/g, "")),
  );
}

function parsePublishedAt(raw: string | null): string | null {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  // SerpAPI가 주는 "2026. 5. 28." 형식
  const match = raw.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\./);
  if (match) {
    const [, y, m, d] = match;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  return null; // "3 hours ago" 같은 상대 시간 표현은 굳이 파싱하지 않는다
}

export type ValidatedCard = {
  claim: string;
  sourceType: "dart_filing" | "web";
  sourceTitle: string;
  sourceUrl: string;
  sourcePublishedAt: string | null;
};

/**
 * 환각 방지 검증 필터.
 * 원칙 1: evidenceIndex가 실제 근거 배열 범위를 벗어나면 폐기.
 * 원칙 2: claim 안의 숫자가 그 근거의 원문에 없으면 폐기.
 */
export function validateDrafts(
  drafts: CardDraft[],
  evidence: EvidenceItem[],
): ValidatedCard[] {
  const results: ValidatedCard[] = [];

  for (const draft of drafts) {
    const source = evidence[draft.evidenceIndex];
    if (!source) continue;

    const sourceText = `${source.title} ${source.snippet}`;
    if (!isSupportedByEvidence(draft.claim, sourceText)) continue;

    results.push({
      claim: draft.claim,
      sourceType: source.sourceType,
      sourceTitle: source.title,
      sourceUrl: source.url,
      sourcePublishedAt: parsePublishedAt(source.publishedAt),
    });
  }

  return results;
}

const BODY_DRAFT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    body: { type: Type.STRING },
  },
  required: ["body"],
};

function buildBodyPrompt(companyName: string, bodyFocus: string, evidence: EvidenceItem[]): string {
  return `당신은 ${companyName}에 대한 투자 리포트를 쓰는 애널리스트를 돕는 리서치 보조원입니다.

아래는 수집된 근거 자료 목록입니다 (번호는 0부터 시작).

${formatEvidenceList(evidence)}

${bodyFocus}

지시사항:
- 위 근거들을 종합해 자연스러운 한국어 문단으로 서술하라. 근거에 없는 사실이나 숫자를 새로 만들어내지 마라.
- 숫자를 쓸 경우, 그 숫자는 위 근거 목록 어딘가에 이미 등장한 숫자여야 한다.
- 의견이나 전망을 새로 만들어내지 말고, 근거에 기반한 사실만 서술하라.
- 마크다운 문법(#, *, - 등)을 쓰지 말고 순수 텍스트로 작성하라.
- "(근거 0)"이나 "[1]" 같은 인용 표시·각주·괄호 번호를 절대 달지 마라. 그냥 자연스러운 문장으로만 써라.
- 관련 근거가 전혀 없으면 빈 문자열을 반환하라.`;
}

/** Gemini에게 근거 배열을 주고 섹션 본문 초안(문단)을 받는다. URL/숫자는 절대 모델에게 새로 만들게 하지 않는다. */
export async function generateBodyDraft(
  companyName: string,
  bodyFocus: string,
  evidence: EvidenceItem[],
): Promise<string> {
  if (evidence.length === 0) return "";

  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: buildBodyPrompt(companyName, bodyFocus, evidence),
    config: {
      responseMimeType: "application/json",
      responseSchema: BODY_DRAFT_SCHEMA,
    },
  });

  const text = response.text;
  if (!text) return "";

  try {
    const parsed = JSON.parse(text);
    return typeof parsed?.body === "string" ? parsed.body.trim() : "";
  } catch {
    return "";
  }
}

/**
 * 환각 방지 검증 필터 (본문 초안용).
 * 문단은 여러 근거를 종합하므로, 카드(근거 1개 대조)와 달리 근거 풀 전체 텍스트와 대조한다.
 * 원칙 2: 문단 속 숫자가 근거 풀 어디에도 없으면 초안 전체를 폐기.
 */
export function validateBodyDraft(draft: string, evidence: EvidenceItem[]): string {
  if (!draft.trim()) return "";
  // 프롬프트(formatEvidenceList)가 모델에게 publishedAt까지 보여주므로,
  // 검증 풀도 title/snippet만이 아니라 publishedAt까지 포함해야 날짜를 언급한 문단이 억울하게 폐기되지 않는다.
  const poolText = evidence
    .map((e) => `${e.title} ${e.snippet} ${e.publishedAt ?? ""}`)
    .join(" ");
  return isSupportedByEvidence(draft, poolText) ? draft : "";
}
