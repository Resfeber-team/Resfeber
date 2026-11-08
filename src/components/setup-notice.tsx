"use client";
import { useTranslation } from "@/components/i18n/language-provider";
export function SetupNotice() {
    const translateUI = useTranslation();
    return (<div className="rounded-2xl bg-accent/10 p-4 text-left text-sm text-ink ring-1 ring-accent/40">
      <p className="font-semibold text-accent">{translateUI("환경 변수 설정이 필요해요")}</p>
      <p className="mt-1 text-ink-muted">
        <code>.env.local</code>{translateUI("에 ")}<code>NEXT_PUBLIC_SUPABASE_URL</code>{translateUI("과 ")}<code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{translateUI("를 입력한 뒤 다시 실행해 주세요.")}</p>
    </div>);
}
