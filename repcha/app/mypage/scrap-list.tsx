"use client";

import { useState } from "react";

type Scrap = {
  id: string;
  title: string;
  url: string;
  source_label: string | null;
  created_at: string;
};

export function ScrapList({ scraps }: { scraps: Scrap[] }) {
  const [items, setItems] = useState(scraps);

  async function handleRemove(scrap: Scrap) {
    setItems((prev) => prev.filter((s) => s.id !== scrap.id));
    await fetch(`/api/scraps?url=${encodeURIComponent(scrap.url)}`, { method: "DELETE" });
  }

  if (items.length === 0) {
    return <p className="p-6 text-sm text-ink-muted">아직 스크랩한 뉴스/기사가 없습니다.</p>;
  }

  return (
    <ul className="divide-y divide-line">
      {items.map((scrap) => (
        <li key={scrap.id} className="flex items-center justify-between gap-4 px-6 py-4">
          <a
            href={scrap.url}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 flex-1 truncate text-sm text-ink hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {scrap.title}
            {scrap.source_label && (
              <span className="ml-2 text-xs text-ink-faint">· {scrap.source_label}</span>
            )}
          </a>
          <button
            onClick={() => handleRemove(scrap)}
            className="shrink-0 text-xs text-ink-faint hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            삭제
          </button>
        </li>
      ))}
    </ul>
  );
}
