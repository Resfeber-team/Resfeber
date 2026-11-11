"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
async function alreadyJoined(supabase: ReturnType<typeof createClient>, code: string) {
    const { data: auth } = await supabase.auth.getUser();
    const { data: preview } = await supabase.rpc("preview_trip", { code });
    const id = (preview as { id: string }[] | null)?.[0]?.id;
    if (!auth.user || !id)
        return null;
    const { data: row } = await supabase.from("trip_members").select("trip_id").eq("trip_id", id).eq("user_id", auth.user.id).maybeSingle();
    return row ? id : null;
}
export function JoinTripButton({ code }: {
    code: string;
}) {
    const translateUI = useTranslation();
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const join = async () => {
        setLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase.rpc("join_trip", { code });
        let tripId = typeof data === "string" ? data : null;
        if (error || !tripId) {
            // 응답만 유실되고 합류는 된 경우가 있어 한 번 더 확인
            tripId = await alreadyJoined(supabase, code);
            if (!tripId) {
                setLoading(false);
                toast.error(translateUI("합류하지 못했어요. 코드를 다시 확인해 주세요."));
                return;
            }
        }
        toast.success(translateUI("여행방에 합류했어요!"));
        // 라우터 캐시에 남은 합류 전 화면(목록·리다이렉트)을 버리고 새로 불러온다
        router.refresh();
        window.location.replace(`/trips/${tripId}/map`);
    };
    return (<Button size="lg" className="w-full" onClick={join} disabled={loading}>
      {translateUI(loading ? "합류 중…" : "여행방 합류하기")}
    </Button>);
}
