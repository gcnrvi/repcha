"use client";

import { ProfileForm } from "@/app/mypage/profile-form";
import { SignOutButton } from "@/app/sign-out-button";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";

type Tab = "info" | "reports" | "scraps";

const TABS: { key: Tab; label: string }[] = [
  { key: "info", label: "내 정보" },
  { key: "reports", label: "내 리포트" },
  { key: "scraps", label: "스크랩" },
];

type Props = {
  email: string;
  nickname: string | null;
  reportsPanel: ReactNode;
  scrapsPanel: ReactNode;
  initialTab?: Tab;
};

export function MyPageContent({ initialTab = "info", ...rest }: Props) {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tabFromUrl: Tab =
    tabParam === "reports" || tabParam === "scraps" ? tabParam : initialTab;

  // 홈 화면 통계 타일에서 클라이언트 사이드 이동으로 들어올 때는 아래 탭 컴포넌트가
  // 리마운트되지 않아 useState 초깃값이 갱신되지 않는다 — key로 강제 리마운트시켜 동기화한다.
  return <MyPageTabs key={tabFromUrl} initialTab={tabFromUrl} {...rest} />;
}

function MyPageTabs({
  email,
  nickname,
  reportsPanel,
  scrapsPanel,
  initialTab,
}: Required<Props>) {
  const [tab, setTab] = useState<Tab>(initialTab);

  return (
    <div className="flex gap-6">
      <nav className="flex w-44 shrink-0 flex-col gap-1 self-start">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded px-3 py-2 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              tab === key
                ? "bg-surface-hover text-brand"
                : "text-ink-faint hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
        <div className="mt-4 border-t border-line pt-4">
          <SignOutButton />
        </div>
      </nav>

      <div className="min-w-0 flex-1">
        {tab === "info" && <ProfileForm email={email} nickname={nickname} />}
        {tab === "reports" && reportsPanel}
        {tab === "scraps" && scrapsPanel}
      </div>
    </div>
  );
}
