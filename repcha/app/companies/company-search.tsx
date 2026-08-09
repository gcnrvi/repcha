"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState, useTransition } from "react";
import { createReport } from "./actions";

type Company = {
  id: string;
  corp_name: string;
  stock_code: string | null;
};

export function CompanySearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Company[]>([]);
  const [searching, setSearching] = useState(false);
  const [isPending, startTransition] = useTransition();
  const firedRef = useRef(false);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("companies")
        .select("id, corp_name, stock_code")
        .ilike("corp_name", `%${query.trim()}%`)
        .order("corp_name")
        .limit(20);

      setResults(data ?? []);
      setSearching(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  function handleSelect(company: Company) {
    if (firedRef.current) return;
    firedRef.current = true;
    startTransition(() => {
      createReport(company.id, company.corp_name);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="기업명으로 검색 (예: 한국항공우주)"
        className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
      />

      {searching && <p className="text-sm text-ink-faint">검색 중...</p>}

      <ul className="flex flex-col gap-1">
        {results.map((company) => (
          <li key={company.id}>
            <button
              onClick={() => handleSelect(company)}
              disabled={isPending}
              className="flex w-full items-center justify-between rounded border border-line bg-surface px-4 py-3 text-left text-sm text-ink hover:bg-surface-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span>{company.corp_name}</span>
              {company.stock_code && (
                <span className="font-mono text-xs tabular-nums text-ink-faint">
                  {company.stock_code}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {!searching && query.trim().length >= 2 && results.length === 0 && (
        <p className="text-sm text-ink-faint">검색 결과가 없습니다.</p>
      )}
    </div>
  );
}
