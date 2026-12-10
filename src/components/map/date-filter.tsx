"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { formatDate, tripDays } from "@/lib/date";
import { dayColor } from "@/lib/geo";
import { cn } from "@/lib/utils";
const base = "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition-all duration-200 active:scale-95";
/** 사이드바와 같은 글래스 톤: 미선택은 반투명, 선택은 밝은 유리 + 테두리 색으로 구분 */
const idle = "solid-panel lg:glass-panel text-ink-muted hover:text-ink";
const on = "solid-panel lg:glass-active text-ink";
export function DateFilter() {
    const translateUI = useTranslation();
    const { trip, dateFilter, setDateFilter } = useTrip();
    const days = tripDays(trip.start_date, trip.end_date);
    return (<div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-0.5">
      <button type="button" onClick={() => setDateFilter(null)} className={cn(base, dateFilter === null ? on : idle)} style={dateFilter === null ? { boxShadow: "inset 0 0 0 1.5px #4F46E5, inset 0 1px 0 #fff, 0 1px 2px rgba(15,23,42,0.08)" } : undefined}>{translateUI("전체")}</button>
      {translateUI(days.map((d, i) => {
            const active = dateFilter === d;
            return (<button key={d} type="button" onClick={() => setDateFilter(active ? null : d)} className={cn(base, active ? on : idle)} style={active ? { boxShadow: `inset 0 0 0 1.5px ${dayColor(i)}, inset 0 1px 0 #fff, 0 1px 2px rgba(15,23,42,0.08)` } : undefined}>
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: dayColor(i) }}/>
            Day {translateUI(i + 1)}
            <span className={cn("font-semibold", active ? "text-ink-muted" : "text-ink-subtle")}>{translateUI(formatDate(d, "M.d"))}</span>
          </button>);
        }))}
      <button type="button" onClick={() => setDateFilter("none")} className={cn(base, dateFilter === "none" ? on : idle)} style={dateFilter === "none" ? { boxShadow: "inset 0 0 0 1.5px #64748B, inset 0 1px 0 #fff, 0 1px 2px rgba(15,23,42,0.08)" } : undefined}>{translateUI("날짜 미정")}</button>
    </div>);
}
