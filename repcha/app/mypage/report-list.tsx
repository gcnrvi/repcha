"use client";

import Link from "next/link";
import { useState } from "react";

type Report = {
  id: string;
  title: string;
  status: string;
  companies: { corp_name: string } | null;
};

export function ReportList({ reports }: { reports: Report[] }) {
  const [items, setItems] = useState(reports);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function handleDelete(report: Report) {
    setPendingId(report.id);
    await fetch(`/api/reports/${report.id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((r) => r.id !== report.id));
    setPendingId(null);
    setConfirmId(null);
  }

  if (items.length === 0) {
    return <p className="p-6 text-sm text-ink-muted">아직 만든 리포트가 없습니다.</p>;
  }

  return (
    <ul className="divide-y divide-line">
      {items.map((report) => (
        <li key={report.id} className="flex items-center justify-between gap-4 px-6 py-4">
          <Link
            href={`/reports/${report.id}`}
            className="min-w-0 flex-1 truncate hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {report.title}{" "}
            <span className="text-sm text-ink-muted">· {report.companies?.corp_name}</span>
          </Link>

          <div className="flex shrink-0 items-center gap-3">
            <span className="text-xs text-ink-faint">{report.status}</span>
            {confirmId === report.id ? (
              <span className="flex items-center gap-2 text-xs">
                <span className="text-ink-muted">정말 삭제할까요?</span>
                <button
                  onClick={() => handleDelete(report)}
                  disabled={pendingId === report.id}
                  className="font-medium text-danger hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {pendingId === report.id ? "삭제 중..." : "삭제"}
                </button>
                <button
                  onClick={() => setConfirmId(null)}
                  className="text-ink-faint hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  취소
                </button>
              </span>
            ) : (
              <button
                onClick={() => setConfirmId(report.id)}
                className="text-xs text-ink-faint hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                삭제
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
