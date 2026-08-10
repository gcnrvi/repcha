import { createAdminClient } from "@/lib/supabase/admin";

export function normalizeCacheKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * maxAgeMs를 주면 그보다 오래된 캐시는 미스로 취급한다 (기존 호출부는 그대로 무제한 캐시 —
 * 근거 수집용 캐시는 API 쿼터가 아까워서 의도적으로 만료시키지 않는다).
 */
export async function getCached<T>(
  provider: string,
  cacheKey: string,
  maxAgeMs?: number,
): Promise<T | null> {
  const supabase = createAdminClient();
  let query = supabase
    .from("search_cache")
    .select("payload")
    .eq("provider", provider)
    .eq("cache_key", cacheKey);

  if (maxAgeMs !== undefined) {
    query = query.gte("fetched_at", new Date(Date.now() - maxAgeMs).toISOString());
  }

  const { data } = await query.maybeSingle();

  return data ? (data.payload as T) : null;
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * 지금(KST) 자정으로부터 지난 시간(ms). getCached의 maxAgeMs로 넘기면
 * "24시간 롤링"이 아니라 "한국시간 자정에 갱신"되는 효과를 낸다.
 */
export function msSinceKstMidnight(): number {
  const kstNow = new Date(Date.now() + KST_OFFSET_MS);
  const kstMidnightUtcMs =
    Date.UTC(kstNow.getUTCFullYear(), kstNow.getUTCMonth(), kstNow.getUTCDate()) -
    KST_OFFSET_MS;
  return Date.now() - kstMidnightUtcMs;
}

export async function setCached(
  provider: string,
  cacheKey: string,
  payload: unknown,
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("search_cache")
    .upsert(
      { provider, cache_key: cacheKey, payload, fetched_at: new Date().toISOString() },
      { onConflict: "provider,cache_key" },
    );

  if (error) {
    // 캐시 쓰기 실패는 호출부의 데이터 반환을 막지 않되, 조용히 묻히면 다음 호출이
    // 캐시 미스로 API 쿼터를 또 소모하므로 반드시 로그를 남긴다.
    console.error(`search_cache 쓰기 실패 (${provider}/${cacheKey}):`, error.message);
  }
}
