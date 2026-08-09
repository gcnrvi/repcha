export default function AuthErrorPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-line bg-surface p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold text-ink">로그인 링크가 만료되었거나 잘못됐습니다</h1>
        <p className="text-sm text-ink-muted">
          다시 로그인 페이지로 돌아가 이메일을 새로 받아주세요.
        </p>
        <a href="/" className="text-sm text-link underline hover:text-link-hover">
          로그인 페이지로
        </a>
      </div>
    </main>
  );
}
