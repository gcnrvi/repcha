import { getCached, msSinceKstMidnight, normalizeCacheKey, setCached } from "./cache";
import type { SourceItem } from "./types";

const SERPAPI_BASE = "https://serpapi.com/search.json";

type SerpOrganicResult = {
  title: string;
  link: string;
  date?: string;
  source?: string;
  snippet?: string;
};

type SerpNewsResult = {
  title: string;
  link: string;
  date?: string;
  source?: string;
  snippet?: string;
  thumbnail?: string;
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

/**
 * 기사 원문 페이지의 og:image를 가져온다. SerpAPI 뉴스 탭의 thumbnail은
 * 92x92 수준의 작은 아이콘이라 큰 박스에 채우면 흐려지는 문제가 있어,
 * 실제 대표 이미지로 교체하기 위해 씀. 실패해도(차단/타임아웃 등) null 반환 —
 * 호출부가 thumbnail로 폴백한다.
 */
async function fetchOgImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

const HEADLINES_QUERY = "코스피 OR 코스닥 OR 증시 OR 상장기업";

/**
 * 홈 화면 뉴스 배너용 국내 증시/기업 뉴스. NewsAPI 무료 플랜은 기사 인덱싱이
 * 며칠씩 지연돼 "최신 뉴스"라 하기 어려웠던 문제가 있어, Google 뉴스 탭(tbm=nws)을
 * 최신 정렬(sbd:1)로 긁어오는 쪽으로 교체함. SerpAPI 무료 쿼터(월 100회)를
 * 아끼기 위해 하루 한 번만 갱신(KST 자정 기준) — 그날 기준으로는 이미 충분히 최신.
 */
export async function getHeadlines(): Promise<SourceItem[]> {
  const cacheKey = normalizeCacheKey(`headlines:${HEADLINES_QUERY}`);
  const cached = await getCached<SourceItem[]>("serpapi", cacheKey, msSinceKstMidnight());
  if (cached) return cached;

  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) throw new Error("SERPAPI_KEY가 설정되지 않았습니다.");

  const params = new URLSearchParams({
    engine: "google",
    q: HEADLINES_QUERY,
    hl: "ko",
    gl: "kr",
    tbm: "nws",
    tbs: "qdr:d,sbd:1",
    api_key: apiKey,
  });

  const res = await fetch(`${SERPAPI_BASE}?${params}`);
  const data = await res.json();

  if (data.error) throw new Error(`SerpAPI 오류: ${data.error}`);

  const news = (data.news_results ?? []) as SerpNewsResult[];
  const items: SourceItem[] = await Promise.all(
    news.slice(0, 10).map(async (n) => ({
      title: n.title,
      url: n.link,
      sourceLabel: n.source ?? new URL(n.link).hostname,
      publishedAt: n.date ?? null,
      snippet: n.snippet ?? "",
      imageUrl: (await fetchOgImage(n.link)) ?? n.thumbnail ?? null,
    })),
  );

  await setCached("serpapi", cacheKey, items);
  return items;
}
