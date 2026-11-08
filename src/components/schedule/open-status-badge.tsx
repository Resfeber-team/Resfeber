"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { usePlaceDetails } from "@/hooks/use-place-details";
import { stateNow, stateOn } from "@/lib/opening-hours";
import { todayISO } from "@/lib/date";
import { hhmm } from "@/lib/datetime";
import type { Marker, ScheduleItem } from "@/types/db";
/** 일정 항목의 영업 여부 경고: 오늘이면 현재 기준, 다른 날이면 예정 시간 기준 */
export function OpenStatusBadge({ item, marker, date }: {
    item: ScheduleItem;
    marker: Marker | null;
    date: string;
}) {
    const translateUI = useTranslation();
    const details = usePlaceDetails(marker?.place_id, { photos: false });
    if (!marker?.place_id || !details?.periods)
        return null;
    const today = date === todayISO();
    const time = hhmm(item.time);
    const result = today ? stateNow(details.periods, details.utcOffsetMinutes) : time ? stateOn(details.periods, date, time) : null;
    if (!result)
        return null;
    if (result.state === "closed") {
        return <span className="rounded-full bg-danger/15 px-2 py-0.5 text-[11px] font-bold text-danger">{translateUI(today ? "지금 닫혀 있음" : "이 시간엔 영업 안 함")}</span>;
    }
    if (result.state === "closing_soon" && today) {
        return <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent">{translateUI("곧 마감")}</span>;
    }
    return null;
}
