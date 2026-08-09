import { getCached, normalizeCacheKey, setCached } from "./cache";
import type { SourceItem } from "./types";

const NEWSAPI_BASE = "https://newsapi.org/v2/everything";

type NewsApiArticle = {
  title: string;
  url: string;
  publishedAt: string;
  description: string | null;
  urlToImage: string | null;
  source: { name: string };
};

/** NewsAPI 뉴스 검색. search_cache에 먼저 저장된 결과가 있으면 그것을 반환한다. */
export async function getNews(query: string): Promise<SourceItem[]> {
  const cacheKey = normalizeCacheKey(query);
  const cached = await getCached<SourceItem[]>("newsapi", cacheKey);
  if (cached) return cached;

  const apiKey = process.env.NEWSAPI_KEY;
  if (!apiKey) throw new Error("NEWSAPI_KEY가 설정되지 않았습니다.");

  const params = new URLSearchParams({
    q: query,
    language: "ko",
    sortBy: "publishedAt",
    pageSize: "10",
    apiKey,
  });

  const res = await fetch(`${NEWSAPI_BASE}?${params}`);
  const data = await res.json();

  if (data.status !== "ok") {
    throw new Error(`NewsAPI 오류: ${data.code} ${data.message}`);
  }

  const items: SourceItem[] = ((data.articles ?? []) as NewsApiArticle[]).map((a) => ({
    title: a.title,
    url: a.url,
    sourceLabel: a.source?.name ?? "뉴스",
    publishedAt: a.publishedAt ? a.publishedAt.slice(0, 10) : null,
    snippet: a.description ?? "",
    imageUrl: a.urlToImage ?? null,
  }));

  await setCached("newsapi", cacheKey, items);
  return items;
}

const HEADLINES_QUERY = "코스피 OR 코스닥 OR 증시 OR 상장기업";
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * 지금(KST) 자정으로부터 지난 시간(ms). getCached의 maxAgeMs로 넘기면
 * "24시간 롤링"이 아니라 "한국시간 자정에 갱신"되는 효과를 낸다.
 */
function msSinceKstMidnight(): number {
  const kstNow = new Date(Date.now() + KST_OFFSET_MS);
  const kstMidnightUtcMs =
    Date.UTC(kstNow.getUTCFullYear(), kstNow.getUTCMonth(), kstNow.getUTCDate()) -
    KST_OFFSET_MS;
  return Date.now() - kstMidnightUtcMs;
}

/**
 * 홈 화면 뉴스 배너용 일반 국내 증시/기업 뉴스.
 * 본문 전체가 아니라 제목(qInTitle)에서만 매칭해, 본문에 "코스피"가 스쳐 지나가는
 * 정치·사회 기사가 섞여 들어오는 것을 막는다 (getNews의 q 검색보다 좁게).
 */
export async function getHeadlines(): Promise<SourceItem[]> {
  const cacheKey = normalizeCacheKey(`headlines:${HEADLINES_QUERY}`);
  const cached = await getCached<SourceItem[]>("newsapi", cacheKey, msSinceKstMidnight());
  if (cached) return cached;

  const apiKey = process.env.NEWSAPI_KEY;
  if (!apiKey) throw new Error("NEWSAPI_KEY가 설정되지 않았습니다.");

  const params = new URLSearchParams({
    qInTitle: HEADLINES_QUERY,
    language: "ko",
    sortBy: "publishedAt",
    pageSize: "10",
    apiKey,
  });

  const res = await fetch(`${NEWSAPI_BASE}?${params}`);
  const data = await res.json();

  if (data.status !== "ok") {
    throw new Error(`NewsAPI 오류: ${data.code} ${data.message}`);
  }

  const items: SourceItem[] = ((data.articles ?? []) as NewsApiArticle[]).map((a) => ({
    title: a.title,
    url: a.url,
    sourceLabel: a.source?.name ?? "뉴스",
    publishedAt: a.publishedAt ? a.publishedAt.slice(0, 10) : null,
    snippet: a.description ?? "",
    imageUrl: a.urlToImage ?? null,
  }));

  await setCached("newsapi", cacheKey, items);
  return items;
}
