"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Mode = "login" | "signup" | "forgot";
type Status = "idle" | "submitting" | "error";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [nickname, setNickname] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [signupMessage, setSignupMessage] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setStatus("idle");
    setPassword("");
    setPasswordConfirm("");
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
    });

    if (error) {
      setStatus("error");
      setError("재설정 링크 전송에 실패했습니다. 다시 시도해주세요.");
      return;
    }

    setStatus("idle");
    setResetMessage(`${email} 로 비밀번호 재설정 링크를 보냈습니다. 메일함을 확인해주세요.`);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setStatus("error");
      setError(
        error.message.toLowerCase().includes("email not confirmed")
          ? "이메일 인증이 아직 완료되지 않았습니다. 메일함을 확인해주세요."
          : "이메일 또는 비밀번호가 올바르지 않습니다.",
      );
      return;
    }

    router.refresh();
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (nickname.trim() === "") {
      setError("닉네임을 입력해주세요.");
      return;
    }
    if (password.length < 6) {
      setError("비밀번호는 6자 이상이어야 합니다.");
      return;
    }
    if (password !== passwordConfirm) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }

    setStatus("submitting");

    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { nickname: nickname.trim() },
      },
    });

    if (error) {
      setStatus("error");
      setError("회원가입에 실패했습니다. 다시 시도해주세요.");
      return;
    }

    if (data.user && data.user.identities?.length === 0) {
      setStatus("error");
      setError("이미 가입된 이메일입니다. 로그인해주세요.");
      return;
    }

    const confirmEmail = email;
    switchMode("login");
    setStatus("idle");
    setSignupMessage(`${confirmEmail} 로 인증 메일을 보냈습니다. 메일함에서 인증 후 로그인해주세요.`);
  }

  return (
    <div>
      {mode !== "forgot" && (
        <div className="mb-4 flex gap-1 rounded-lg bg-surface-hover p-1 text-sm">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`flex-1 rounded px-3 py-1.5 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              mode === "login" ? "bg-surface text-ink shadow-sm" : "text-ink-faint hover:text-ink"
            }`}
          >
            로그인
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`flex-1 rounded px-3 py-1.5 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              mode === "signup" ? "bg-surface text-ink shadow-sm" : "text-ink-faint hover:text-ink"
            }`}
          >
            회원가입
          </button>
        </div>
      )}

      {signupMessage && (
        <p className="mb-3 text-sm text-accepted">{signupMessage}</p>
      )}

      {mode === "forgot" ? (
        <form onSubmit={handleForgotPassword} className="flex flex-col gap-3">
          <p className="text-sm text-ink-muted">
            가입한 이메일로 비밀번호 재설정 링크를 보내드립니다.
          </p>
          {resetMessage ? (
            <p className="text-sm text-accepted">{resetMessage}</p>
          ) : (
            <>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="이메일"
                className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
              />
              <button
                type="submit"
                disabled={status === "submitting"}
                className="rounded bg-brand px-3 py-2 text-sm font-medium text-on-fill hover:bg-brand-strong disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {status === "submitting" ? "전송 중..." : "재설정 링크 보내기"}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              switchMode("login");
              setResetMessage(null);
            }}
            className="text-sm text-ink-faint underline hover:text-ink"
          >
            로그인으로 돌아가기
          </button>
        </form>
      ) : mode === "login" ? (
        <form onSubmit={handleLogin} className="flex flex-col gap-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="이메일"
            className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호"
            className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <button
            type="submit"
            disabled={status === "submitting"}
            className="rounded bg-brand px-3 py-2 text-sm font-medium text-on-fill hover:bg-brand-strong disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {status === "submitting" ? "로그인 중..." : "로그인"}
          </button>
          <button
            type="button"
            onClick={() => switchMode("forgot")}
            className="text-sm text-ink-faint underline hover:text-ink"
          >
            비밀번호를 잊으셨나요?
          </button>
        </form>
      ) : (
        <form onSubmit={handleSignup} className="flex flex-col gap-3">
          <input
            type="text"
            required
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="닉네임"
            className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="이메일"
            className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호 (6자 이상)"
            className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <input
            type="password"
            required
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            placeholder="비밀번호 확인"
            className="rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <button
            type="submit"
            disabled={status === "submitting"}
            className="rounded bg-brand px-3 py-2 text-sm font-medium text-on-fill hover:bg-brand-strong disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {status === "submitting" ? "가입 중..." : "회원가입"}
          </button>
        </form>
      )}

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </div>
  );
}
