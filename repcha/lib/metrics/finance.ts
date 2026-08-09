import { getFinancials, type FinancialFact } from "@/lib/sources/dart";

export type FinancialMetricCard = {
  claim: string;
  sourceUrl: string;
  numbers: Record<string, number>;
};

function filingUrl(rceptNo: string): string {
  return `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${rceptNo}`;
}

function parseAmount(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** 연결(CFS) 재무제표를 우선하고, 없으면 별도(OFS)로 대체한다. */
function pickAccount(facts: FinancialFact[], nameIncludes: string): FinancialFact | null {
  const matches = facts.filter((f) => f.accountName.includes(nameIncludes));
  return matches.find((f) => f.fsDiv === "CFS") ?? matches[0] ?? null;
}

function formatEok(amount: number): string {
  return (amount / 100_000_000).toLocaleString("ko-KR", { maximumFractionDigits: 0 });
}

function yoy(current: number | null, prior: number | null): number | null {
  if (current === null || prior === null || prior === 0) return null;
  return ((current - prior) / Math.abs(prior)) * 100;
}

/** 아직 공시되지 않은 최신 분기가 있을 수 있어 최근 기간부터 순서대로 조회를 시도한다. */
function candidatePeriods(): { bsnsYear: string; reprtCode: string }[] {
  const year = new Date().getFullYear();
  return [
    { bsnsYear: String(year), reprtCode: "11012" }, // 반기보고서
    { bsnsYear: String(year), reprtCode: "11013" }, // 1분기보고서
    { bsnsYear: String(year - 1), reprtCode: "11011" }, // 전년 사업보고서
    { bsnsYear: String(year - 1), reprtCode: "11014" }, // 전년 3분기보고서
  ];
}

/**
 * DART 주요계정에서 매출액/영업이익을 코드로 계산해 숫자 카드로 만든다.
 * AI를 거치지 않는다 (환각 방지 원칙 2).
 */
export async function buildValuationCards(corpCode: string): Promise<FinancialMetricCard[]> {
  let facts: FinancialFact[] = [];
  for (const period of candidatePeriods()) {
    facts = await getFinancials(corpCode, period.bsnsYear, period.reprtCode);
    if (facts.length > 0) break;
  }
  if (facts.length === 0) return [];

  const revenue = pickAccount(facts, "매출액");
  const operatingProfit = pickAccount(facts, "영업이익");

  const cards: FinancialMetricCard[] = [];

  if (revenue) {
    const current = parseAmount(revenue.thisTermAmount);
    const prior = parseAmount(revenue.priorTermAmount);
    const growth = yoy(current, prior);
    cards.push({
      claim:
        current !== null
          ? `매출액 ${formatEok(current)}억원${growth !== null ? ` (전년동기 대비 ${growth >= 0 ? "+" : ""}${growth.toFixed(1)}%)` : ""}`
          : "매출액 데이터 없음",
      sourceUrl: filingUrl(revenue.rceptNo),
      numbers: {
        thisTermAmount: current ?? 0,
        priorTermAmount: prior ?? 0,
        yoyPercent: growth ?? 0,
      },
    });
  }

  if (operatingProfit) {
    const current = parseAmount(operatingProfit.thisTermAmount);
    const prior = parseAmount(operatingProfit.priorTermAmount);
    const growth = yoy(current, prior);
    const revenueCurrent = revenue ? parseAmount(revenue.thisTermAmount) : null;
    const margin =
      current !== null && revenueCurrent ? (current / revenueCurrent) * 100 : null;
    cards.push({
      claim:
        current !== null
          ? `영업이익 ${formatEok(current)}억원${growth !== null ? ` (전년동기 대비 ${growth >= 0 ? "+" : ""}${growth.toFixed(1)}%)` : ""}${margin !== null ? `, 영업이익률 ${margin.toFixed(1)}%` : ""}`
          : "영업이익 데이터 없음",
      sourceUrl: filingUrl(operatingProfit.rceptNo),
      numbers: {
        thisTermAmount: current ?? 0,
        priorTermAmount: prior ?? 0,
        yoyPercent: growth ?? 0,
        operatingMarginPercent: margin ?? 0,
      },
    });
  }

  return cards;
}
