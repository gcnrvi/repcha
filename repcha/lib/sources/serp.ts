import { getCached, normalizeCacheKey, setCached } from "./cache";
import type { SourceItem } from "./types";

const SERPAPI_BASE = "https://serpapi.com/search.json";

type SerpOrganicResult = {
  title: string;
  link: string;
  date?: string;
  source?: string;
  snippet?: string;
};

/**
 * SerpAPI 웹 검색. search_cache에 먼저 저장된 결과가 있으면 그것을 반환한다.
 * recency: Google의 qdr 연산자 (예: "m"=최근 1개월, "m3"=최근 3개월, "y"=최근 1년).
 * 지정하지 않으면 기간 제한 없이 검색한다.
 */
export async function getWebResults(
  query: string,
  recency?: string,
): Promise<SourceItem[]> {
  const cacheKey = normalizeCacheKey(`${query}|${recency ?? ""}`);
  const cached = await getCached<SourceItem[]>("serpapi", cacheKey);
  if (cached) return cached;

  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) throw new Error("SERPAPI_KEY가 설정되지 않았습니다.");

  const params = new URLSearchParams({
    engine: "google",
    q: query,
    hl: "ko",
    gl: "kr",
    api_key: apiKey,
  });
  if (recency) params.set("tbs", `qdr:${recency}`);

  const res = await fetch(`${SERPAPI_BASE}?${params}`);
  const data = await res.json();

  if (data.error) throw new Error(`SerpAPI 오류: ${data.error}`);

  const organic = (data.organic_results ?? []) as SerpOrganicResult[];
  const items: SourceItem[] = organic.slice(0, 10).map((r) => ({
    title: r.title,
    url: r.link,
    sourceLabel: r.source ?? new URL(r.link).hostname,
    publishedAt: r.date ?? null,
    snippet: r.snippet ?? "",
  }));

  await setCached("serpapi", cacheKey, items);
  return items;
}
