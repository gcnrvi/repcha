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

