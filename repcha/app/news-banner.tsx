"use client";

import { useState } from "react";

type Headline = {
  title: string;
  url: string;
  sourceLabel: string;
  publishedAt: string | null;
  snippet?: string;
  imageUrl?: string | null;
};

function ScrapButton({
  active,
  disabled,
  onClick,
  className = "",
}: {
  active: boolean;
  disabled: boolean;
  onClick: (e: React.MouseEvent) => void;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
        active
          ? "border-brand bg-brand/10 text-brand"
          : "border-line-strong text-ink-faint hover:text-ink"
      } ${className}`}
    >
      {active ? "스크랩됨" : "스크랩"}
    </button>
  );
}

export function NewsBanner({
  items,
  isLoggedIn = false,
  scrapedUrls = [],
}: {
  items: Headline[];
  isLoggedIn?: boolean;
  scrapedUrls?: string[];
}) {
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [scraped, setScraped] = useState<Set<string>>(() => new Set(scrapedUrls));
  const [pendingUrls, setPendingUrls] = useState<Set<string>>(new Set());

  async function toggleScrap(item: Headline) {
    if (!isLoggedIn || pendingUrls.has(item.url)) return;
    setPendingUrls((prev) => new Set(prev).add(item.url));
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
      setPendingUrls((prev) => {
        const next = new Set(prev);
        next.delete(item.url);
        return next;
      });
    }
  }

  if (items.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-line bg-surface text-sm text-ink-faint shadow-sm">
        불러올 뉴스가 없습니다.
      </div>
    );
  }

  const main = items[0];
  const secondary = items.slice(1, 3);
  const listItems = items.slice(3, 9);
  const showMainImage = !!main.imageUrl && !failedImages.has(main.imageUrl);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <a
        href={main.url}
        target="_blank"
        rel="noreferrer"
        className="relative flex h-64 flex-col justify-end overflow-hidden rounded-xl border border-line shadow-sm sm:h-80 lg:col-span-6"
      >
        {showMainImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={main.imageUrl!}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setFailedImages((prev) => new Set(prev).add(main.imageUrl!))}
          />
        ) : (
          <div className="absolute inset-0 bg-ink" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

        {isLoggedIn && (
          <ScrapButton
            active={scraped.has(main.url)}
            disabled={pendingUrls.has(main.url)}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleScrap(main);
            }}
            className="absolute right-3 top-3 z-10 border-white/40 bg-black/30 text-white"
          />
        )}

        <div className="relative z-[1] p-5">
          <span className="font-mono text-xs text-white/70">
            {main.sourceLabel}
            {main.publishedAt ? ` · ${main.publishedAt}` : ""}
          </span>
          <p className="mt-1.5 line-clamp-2 text-lg font-semibold leading-snug text-white">
            {main.title}
          </p>
        </div>
      </a>

      <div className="flex flex-col gap-4 lg:col-span-3">
        {secondary.map((item) => {
          const showImage = !!item.imageUrl && !failedImages.has(item.imageUrl);
          return (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="flex flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm"
            >
              <div className="h-24 shrink-0 bg-surface-hover">
                {showImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl!}
                    alt=""
                    className="h-full w-full object-cover"
                    onError={() =>
                      setFailedImages((prev) => new Set(prev).add(item.imageUrl!))
                    }
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[10px] text-ink-faint">
                    이미지 없음
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-ink-faint">
                    {item.sourceLabel}
                  </span>
                  {isLoggedIn && (
                    <ScrapButton
                      active={scraped.has(item.url)}
                      disabled={pendingUrls.has(item.url)}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleScrap(item);
                      }}
                    />
                  )}
                </div>
                <p className="line-clamp-2 text-sm font-medium leading-snug text-ink">
                  {item.title}
                </p>
              </div>
            </a>
          );
        })}
      </div>

      <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm lg:col-span-3">
        <div className="h-1 shrink-0 bg-brand" />
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">최신 뉴스</h2>
        </div>
        <ul className="flex-1 divide-y divide-line overflow-y-auto">
          {listItems.map((item) => (
            <li key={item.url}>
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="block px-4 py-2.5 hover:bg-surface-hover"
              >
                <p className="line-clamp-2 text-sm text-ink">{item.title}</p>
                {item.publishedAt && (
                  <p className="mt-0.5 text-xs text-ink-faint">{item.publishedAt}</p>
                )}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
