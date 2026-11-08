"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
function GoogleIcon() {
    return (<svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.7 2.3 2.4 6.6 2.4 12s4.3 9.7 9.6 9.7c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"/>
    </svg>);
}
export function GoogleLoginButton({ next = "/trips" }: {
    next?: string;
}) {
    const translateUI = useTranslation();
    const [loading, setLoading] = useState(false);
    const handleLogin = async () => {
        setLoading(true);
        const supabase = createClient();
        const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/trips";
        const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
                queryParams: { prompt: "select_account" },
            },
        });
        if (error) {
            toast.error(translateUI("로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요."));
            setLoading(false);
        }
    };
    return (<Button size="lg" variant="outline" className="w-full bg-white text-base" onClick={handleLogin} disabled={loading}>
      <GoogleIcon />
      {translateUI(loading ? "Google로 이동 중…" : "Google로 시작하기")}
    </Button>);
}
