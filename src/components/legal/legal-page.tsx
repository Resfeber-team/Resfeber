import Link from "next/link";

export const CONTACT_EMAIL = "beenjeong02@gmail.com";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-lg px-5 py-10 pt-safe">
      <Link href="/" className="text-sm font-semibold text-secondary">
        Resfeber
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-primary">{title}</h1>
      <p className="mt-1 text-xs text-ink-muted">시행일 {updated}</p>
      <div className="mt-8 space-y-7 text-sm leading-relaxed text-ink [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-bold [&_li]:ml-4 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
    </main>
  );
}

export function LegalLinks({ className }: { className?: string }) {
  return (
    <p className={className ?? "text-center text-xs text-ink-muted"}>
      <Link href="/terms" className="underline underline-offset-2">
        이용약관
      </Link>
      <span className="mx-2">·</span>
      <Link href="/privacy" className="underline underline-offset-2">
        개인정보처리방침
      </Link>
    </p>
  );
}
