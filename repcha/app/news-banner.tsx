"use client";

import { useEffect, useState } from "react";

type Headline = {
  title: string;
  url: string;
  sourceLabel: string;
  publishedAt: string | null;
  snippet?: string;
  imageUrl?: string | null;
};

export function NewsBanner({
  items,
  isLoggedIn = false,
  scrapedUrls = [],
}: {
  items: Headline[];
  isLoggedIn?: boolean;
  scrapedUrls?: string[];
}) {
  const [index, setIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [scraped, setScraped] = useState<Set<string>>(() => new Set(scrapedUrls));
  const [pending, setPending] = useState(false);

  async function toggleScrap(item: Headline) {
    if (!isLoggedIn || pending) return;
    setPending(true);
    const wasScraped = scraped.has(item.url);
    setScraped((prev) => {
      const next = new Set(prev);
      if (wasScraped) next.delete(item.url);
      else next.add(item.url);
      return next;
    });
    try {
      if (wasScraped) {
        await fetch(`/api/scraps?url=${encodeURIComponent(item.url)}`, { method: "DELETE" });
      } else {
        await fetch("/api/scraps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: item.title,
            url: item.url,
            sourceLabel: item.sourceLabel,
          }),
        });
      }
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % items.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [items.length]);

  if (items.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-line bg-surface text-sm text-ink-faint shadow-sm">
        불러올 뉴스가 없습니다.
      </div>
    );
  }

  const current = items[index];
  const showImage = !!current.imageUrl && !failedImages.has(current.imageUrl);

  return (
    <div className="relative flex h-64 overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
      <div className="hidden w-64 shrink-0 items-center justify-center bg-surface-hover sm:flex">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={current.imageUrl!}
            alt=""
            className="h-full w-full object-cover"
            onError={() =>
              setFailedImages((prev) => new Set(prev).add(current.imageUrl!))
            }
          />
        ) : (
          <span className="text-xs text-ink-faint">이미지 없음</span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-ink-faint">
            {current.sourceLabel}
            {current.publishedAt ? ` · ${current.publishedAt}` : ""}
          </span>
          {isLoggedIn && (
            <button
              onClick={() => toggleScrap(current)}
              disabled={pending}
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                scraped.has(current.url)
                  ? "border-brand bg-brand/10 text-brand"
                  : "border-line-strong text-ink-faint hover:text-ink"
              }`}
            >
              {scraped.has(current.url) ? "스크랩됨" : "스크랩"}
            </button>
          )}
        </div>
        <a
          href={current.url}
          target="_blank"
          rel="noreferrer"
          className="mt-2 line-clamp-2 text-lg font-semibold leading-snug text-ink hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {current.title}
        </a>

        {current.snippet && (
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted">
            {current.snippet}
          </p>
        )}

        <div className="mt-auto flex gap-1.5 pt-4">
          {items.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              aria-label={`${i + 1}번째 뉴스 보기`}
              className={`h-1.5 w-1.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                i === index ? "bg-brand" : "bg-surface-hover"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
