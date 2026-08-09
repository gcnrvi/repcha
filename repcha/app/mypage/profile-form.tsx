"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type SaveStatus = "idle" | "saving" | "saved" | "error";

export function ProfileForm({
  email,
  nickname,
}: {
  email: string;
  nickname: string | null;
}) {
  const router = useRouter();
  const [nicknameValue, setNicknameValue] = useState(nickname ?? "");
  const [nicknameStatus, setNicknameStatus] = useState<SaveStatus>("idle");

  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<SaveStatus>("idle");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function handleNicknameSave(e: React.FormEvent) {
    e.preventDefault();
    if (nicknameValue.trim() === "") return;

    setNicknameStatus("saving");
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      data: { nickname: nicknameValue.trim() },
    });

    if (error) {
      setNicknameStatus("error");
      return;
    }
    setNicknameStatus("saved");
    router.refresh();
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);

    if (password.length < 6) {
      setPasswordError("비밀번호는 6자 이상이어야 합니다.");
      return;
    }
    if (password !== passwordConfirm) {
      setPasswordError("비밀번호가 일치하지 않습니다.");
      return;
    }

    setPasswordStatus("saving");
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setPasswordStatus("error");
      setPasswordError("비밀번호 변경에 실패했습니다.");
      return;
    }
    setPasswordStatus("saved");
    setPassword("");
    setPasswordConfirm("");
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="border-b border-line px-6 py-5">
          <h2 className="text-lg font-semibold text-ink">내 정보</h2>
          <p className="mt-1 text-xs text-ink-faint">{email}</p>
        </div>
        <form onSubmit={handleNicknameSave} className="flex flex-col gap-2 p-6">
          <label htmlFor="nickname" className="text-sm font-medium text-ink">
            닉네임
          </label>
          <div className="flex gap-2">
            <input
              id="nickname"
              type="text"
              required
              value={nicknameValue}
              onChange={(e) => {
                setNicknameValue(e.target.value);
                setNicknameStatus("idle");
              }}
              className="flex-1 rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
            <button
              type="submit"
              disabled={nicknameStatus === "saving"}
              className="shrink-0 rounded bg-brand px-3 py-2 text-sm font-medium text-on-fill hover:bg-brand-strong disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {nicknameStatus === "saving" ? "저장 중..." : "저장"}
            </button>
          </div>
          <p className="h-4 text-xs">
            {nicknameStatus === "saved" && <span className="text-accepted">저장됨</span>}
            {nicknameStatus === "error" && (
              <span className="text-danger">저장에 실패했습니다.</span>
            )}
          </p>
        </form>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="border-b border-line px-6 py-5">
          <h2 className="text-lg font-semibold text-ink">비밀번호 변경</h2>
        </div>
        <form onSubmit={handlePasswordSave} className="flex flex-col gap-3 p-6">
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="새 비밀번호 (6자 이상)"
            className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <input
            type="password"
            required
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            placeholder="새 비밀번호 확인"
            className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <button
            type="submit"
            disabled={passwordStatus === "saving"}
            className="self-start rounded bg-brand px-3 py-2 text-sm font-medium text-on-fill hover:bg-brand-strong disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {passwordStatus === "saving" ? "변경 중..." : "비밀번호 변경"}
          </button>
          {passwordStatus === "saved" && (
            <p className="text-xs text-accepted">비밀번호가 변경되었습니다.</p>
          )}
          {passwordError && <p className="text-xs text-danger">{passwordError}</p>}
        </form>
      </div>
    </div>
  );
}
