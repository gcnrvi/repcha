"use client";

import { LoginForm } from "@/app/login-form";
import { SignOutButton } from "@/app/sign-out-button";
import Link from "next/link";
import { useEffect, useState } from "react";

export function AuthControls({
  isLoggedIn,
  nickname,
  email,
}: {
  isLoggedIn: boolean;
  nickname: string | null;
  email: string | null;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  if (isLoggedIn) {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-ink-muted sm:inline">
          {nickname ?? email}님
        </span>
        <Link
          href="/mypage"
          className="rounded bg-brand px-3 py-1.5 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          마이페이지
        </Link>
        <SignOutButton />
      </div>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded bg-brand px-3 py-1.5 text-sm font-medium text-on-fill hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        로그인
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">로그인</h2>
              <button
                onClick={() => setOpen(false)}
                aria-label="닫기"
                className="rounded p-1 text-ink-faint hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                ✕
              </button>
            </div>
            <LoginForm />
          </div>
        </div>
      )}
    </>
  );
}
