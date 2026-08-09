export const SECTION_KINDS = [
  "industry",
  "company",
  "thesis",
  "risk",
  "valuation",
] as const;

export type SectionKind = (typeof SECTION_KINDS)[number];

export const SECTION_LABELS: Record<SectionKind, string> = {
  industry: "산업 분석",
  company: "기업 분석",
  thesis: "투자 포인트",
  risk: "리스크",
  valuation: "밸류에이션",
};

export type CollectionPlan = {
  /** false면 AI 요약 없이 코드 계산 숫자만 카드로 만든다 (밸류에이션 전용). */
  needsAI: boolean;
  /** 최근 DART 공시 목록을 근거에 포함할지. */
  includeDartFilings: boolean;
  /** NewsAPI 쿼리. 복합어를 쓰면 암묵적 AND로 결과가 0건이 되기 쉬워 기업명만 쓴다. */
  newsQuery: (companyName: string) => string;
  /** SerpAPI 쿼리. 복합어를 써도 결과가 잘 나온다. */
  webQuery: (companyName: string) => string;
  /** Google qdr 연산자. 옛날 기사가 최신 이슈보다 검색 상위에 잡히는 걸 막는다. */
  webRecency: string;
  /** Gemini에게 전달할, 이 섹션이 어떤 관점으로 요약해야 하는지에 대한 지시문. */
  aiFocus: string;
  /** 본문 초안(문단) 생성용 지시문. 지금은 플레이스홀더 — 추후 실제 프롬프트 형식으로 교체 예정. */
  bodyFocus: string;
};

export const SECTION_COLLECTION_PLANS: Record<SectionKind, CollectionPlan> = {
  industry: {
    needsAI: true,
    includeDartFilings: false,
    newsQuery: (name) => name,
    webQuery: (name) => `${name} 산업 전망`,
    webRecency: "m3",
    aiFocus: "최근 3개월 산업 동향, 정책 변화, 전방 수요 변화 중심으로 요약하라.",
    bodyFocus:
      "위 근거를 바탕으로 산업 동향·정책·전방 수요 변화를 2~3문단으로 종합해 서술하라. (플레이스홀더 — 추후 형식 지정)",
  },
  company: {
    needsAI: true,
    includeDartFilings: true,
    newsQuery: (name) => name,
    webQuery: (name) => `${name} 사업 현황`,
    webRecency: "m3",
    aiFocus: "사업 구조와 최근 공시 이벤트 중심으로 요약하라.",
    bodyFocus:
      "위 근거를 바탕으로 사업 구조와 최근 공시 이벤트를 2~3문단으로 종합해 서술하라. (플레이스홀더 — 추후 형식 지정)",
  },
  thesis: {
    needsAI: true,
    includeDartFilings: true,
    newsQuery: (name) => name,
    webQuery: (name) => `${name} 수주 계약`,
    webRecency: "m3",
    aiFocus: "성장 동인과 신규 수주·계약 등 투자 포인트 중심으로 요약하라.",
    bodyFocus:
      "위 근거를 바탕으로 성장 동인과 신규 수주·계약 등 투자 포인트를 2~3문단으로 종합해 서술하라. (플레이스홀더 — 추후 형식 지정)",
  },
  risk: {
    needsAI: true,
    includeDartFilings: true,
    newsQuery: (name) => name,
    webQuery: (name) => `${name} 리스크`,
    webRecency: "m3",
    aiFocus: "실적 하회, 환율·원가 부담, 계약 변경 등 위험 요인 중심으로 요약하라.",
    bodyFocus:
      "위 근거를 바탕으로 실적 하회, 환율·원가 부담, 계약 변경 등 위험 요인을 2~3문단으로 종합해 서술하라. (플레이스홀더 — 추후 형식 지정)",
  },
  valuation: {
    needsAI: false,
    includeDartFilings: false,
    newsQuery: () => "",
    webQuery: () => "",
    webRecency: "m3",
    aiFocus: "",
    bodyFocus: "",
  },
};
