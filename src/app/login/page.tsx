import { translateServer as translateUI } from "@/lib/i18n/server";
import { LegalLinks } from "@/components/legal/legal-page";
import { redirect } from "next/navigation";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { BrandMark } from "@/components/brand";
import { SetupNotice } from "@/components/setup-notice";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { BRAND } from "@/lib/brand";
export const metadata = { title: "로그인" };
export default async function LoginPage({ searchParams }: {
    searchParams: {
        next?: string;
        error?: string;
    };
}) {
    const next = searchParams.next ?? "/trips";
    if (isSupabaseConfigured) {
        const supabase = createClient();
        const { data: claimData } = await supabase.auth.getClaims();
        const user = claimData?.claims?.sub ? { id: claimData.claims.sub } : null;
        if (user)
            redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/trips");
    }
    return (<main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-safe">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <BrandMark className="h-16 w-16"/>
        <div>
          <h1 className="text-3xl font-bold text-primary">{BRAND}</h1>
          <p className="mt-1 text-ink-muted">{translateUI("친구와 함께 만드는 여행 지도")}</p>
        </div>
      </div>
      <div className="flex flex-col gap-3 pb-10 pb-safe">
        {translateUI(searchParams.error && (<p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{translateUI("로그인에 실패했어요. 다시 시도해 주세요.")}</p>))}
        {translateUI(isSupabaseConfigured ? <GoogleLoginButton next={next}/> : <SetupNotice />)}
        <p className="text-center text-xs text-ink-muted">{translateUI("로그인하면 친구와 여행방을 만들고 함께 지도를 채울 수 있어요.")}</p>
        <LegalLinks />
      </div>
    </main>);
}
