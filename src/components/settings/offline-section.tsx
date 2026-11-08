"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { CloudDownload, Loader2 } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useTrip } from "@/components/trip/trip-provider";
import { writeCache } from "@/hooks/use-live-query";
import { tripQueries } from "@/hooks/use-trip-data";
const TABS = ["map", "schedule", "expenses", "more", "more/flights", "more/checklist", "more/polls", "more/exchange", "more/report", "more/settings"];
export function OfflineSection() {
    const translateUI = useTranslation();
    const { trip, members, markers } = useTrip();
    const [busy, setBusy] = useState(false);
    const [savedAt, setSavedAt] = useState<string | null>(null);
    const storeKey = `rf:offline-at:${trip.id}`;
    useEffect(() => {
        try {
            setSavedAt(localStorage.getItem(storeKey));
        }
        catch {
            setSavedAt(null);
        }
    }, [storeKey]);
    const download = async () => {
        setBusy(true);
        try {
            writeCache(`trip:${trip.id}`, trip);
            writeCache(`members:${trip.id}`, members);
            writeCache(`markers:${trip.id}`, markers);
            await Promise.all(Object.values(tripQueries).map(async (make) => {
                const q = make(trip.id);
                writeCache(q.key, await q.fetch());
            }));
            // 화면과 환율·날씨 응답을 서비스 워커 캐시에 담아 둔다
            await Promise.allSettled([
                ...TABS.map((t) => fetch(`/trips/${trip.id}/${t}`, { credentials: "include" })),
                fetch("/api/exchange"),
                trip.dest_lat != null ? fetch(`/api/weather?lat=${trip.dest_lat}&lng=${trip.dest_lng}`) : Promise.resolve(),
            ]);
            const now = new Date().toISOString();
            localStorage.setItem(storeKey, now);
            setSavedAt(now);
            toast.success(translateUI("오프라인에서도 볼 수 있게 저장했어요."));
        }
        catch {
            toast.error(translateUI("저장하지 못했어요. 연결 상태를 확인해 주세요."));
        }
        finally {
            setBusy(false);
        }
    };
    return (<Card className="flex flex-col gap-3">
      <div>
        <p className="font-semibold">{translateUI("오프라인 데이터 저장")}</p>
        <p className="text-xs text-ink-muted">{translateUI("일정·장소·항공편·정산 내역을 기기에 저장해 데이터가 안 터지는 곳에서도 볼 수 있어요. 지도 이미지는 Google 정책상 저장되지 않아 오프라인에서는 장소 목록으로 보여요.")}</p>
      </div>
      <Button variant="soft" onClick={download} disabled={busy}>
        {translateUI(busy ? <Loader2 className="animate-spin"/> : <CloudDownload />)}
        {translateUI(busy ? "저장 중…" : "지금 저장하기")}
      </Button>
      {translateUI(savedAt && <p className="text-center text-xs text-ink-muted">{translateUI("마지막 저장: ")}{translateUI(format(new Date(savedAt), "M/d HH:mm"))}</p>)}
    </Card>);
}
