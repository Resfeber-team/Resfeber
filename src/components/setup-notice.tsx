export function SetupNotice() {
  return (
    <div className="rounded-2xl bg-accent/10 p-4 text-left text-sm text-ink ring-1 ring-accent/40">
      <p className="font-semibold text-accent">환경 변수 설정이 필요해요</p>
      <p className="mt-1 text-ink-muted">
        <code>.env.local</code>에 <code>NEXT_PUBLIC_SUPABASE_URL</code>과 <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>를 입력한 뒤 다시 실행해 주세요.
      </p>
    </div>
  );
}
